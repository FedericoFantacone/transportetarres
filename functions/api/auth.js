import { apiError, json, readJson, requireDb, sameOrigin } from "../_lib/http.js";
import {
  clearSessionCookie,
  createSession,
  currentSession,
  destroySession,
  publicUser,
  sessionCookie,
  verifyPassword,
} from "../_lib/auth.js";

function loginUser(row) {
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    employeeId: row.employee_id,
    legajo: row.legajo ?? null,
    name: [row.first_name, row.last_name].filter(Boolean).join(" ").trim() || row.username,
    position: row.position || "",
  };
}

export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await currentSession(context);
  if (!session) return apiError(401, "Sin sesión activa.");
  return json({ user: publicUser(session) });
}

export async function onRequestPost(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  if (!sameOrigin(context.request)) return apiError(403, "Origen inválido.");

  const body = await readJson(context.request);
  const username = String(body?.username || "").trim();
  const password = String(body?.password || "");
  if (!username || !password) {
    return apiError(400, "Ingresá tu usuario y contraseña.");
  }

  const user = await context.env.DB.prepare(
    `SELECT u.*, e.legajo, e.first_name, e.last_name, e.position, e.active AS employee_active
       FROM users u
       LEFT JOIN employees e ON e.id = u.employee_id
      WHERE u.username = ? COLLATE NOCASE`
  )
    .bind(username)
    .first();

  const generic = "Usuario o contraseña incorrectos.";
  if (!user) return apiError(401, generic);

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    return apiError(429, "Demasiados intentos. Probá de nuevo en 15 minutos.");
  }
  if (user.role === "employee" && user.employee_active === 0) {
    return apiError(403, "Tu usuario está desactivado. Hablá con el administrador.");
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    const attempts = Number(user.failed_attempts || 0) + 1;
    const lock = attempts >= 5 ? new Date(Date.now() + 15 * 60000).toISOString() : null;
    await context.env.DB.prepare(
      "UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?"
    )
      .bind(lock ? 0 : attempts, lock, user.id)
      .run();
    return apiError(401, generic);
  }

  await context.env.DB.prepare(
    "UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?"
  )
    .bind(new Date().toISOString(), user.id)
    .run();

  const days = user.role === "admin" ? 2 : 30;
  const session = await createSession(context.env, context.request, user, days);
  const secure = new URL(context.request.url).protocol === "https:";

  return json(
    {
      user: loginUser(user),
      redirect: user.role === "admin" ? "/admin/" : "/portal/",
    },
    200,
    { "Set-Cookie": sessionCookie(session.token, session.maxAge, secure) }
  );
}

export async function onRequestDelete(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  if (!sameOrigin(context.request)) return apiError(403, "Origen inválido.");
  await destroySession(context);
  const secure = new URL(context.request.url).protocol === "https:";
  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie(secure) });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "POST") return onRequestPost(context);
  if (context.request.method === "DELETE") return onRequestDelete(context);
  return apiError(405, "Método no permitido.");
}
