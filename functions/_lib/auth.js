/* Autenticación: hash de contraseñas, sesiones y cookies. */

import {
  apiError,
  b64url,
  fromB64url,
  hashIp,
  isoNow,
  randomToken,
  sha256,
} from "./http.js";

const COOKIE = "tarres_session";
const PBKDF2_ITERATIONS = 120000;

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64url(salt)}$${b64url(hash)}`;
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function verifyPassword(password, stored) {
  try {
    const [alg, iter, salt, hash] = String(stored).split("$");
    if (alg !== "pbkdf2") return false;
    const rounds = Number(iter);
    if (!rounds || rounds < 10000) return false;
    const derived = await pbkdf2(password, fromB64url(salt), rounds);
    return timingSafeEqual(derived, fromB64url(hash));
  } catch {
    return false;
  }
}

function parseCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return null;
}

export function sessionCookie(token, maxAge, secure) {
  const bits = [
    `${COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

export function clearSessionCookie(secure) {
  const bits = [`${COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

export async function createSession(env, request, user, days) {
  const token = randomToken(32);
  const id = await sha256(token);
  const now = isoNow();
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now).run();
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, expires_at, created_at, ip_hash, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      user.id,
      new Date(Date.now() + days * 86400000).toISOString(),
      now,
      await hashIp(request),
      (request.headers.get("User-Agent") || "").slice(0, 220)
    )
    .run();
  return { token, maxAge: days * 86400 };
}

export async function currentSession(context) {
  const { request, env } = context;
  if (!env || !env.DB) return null;
  const token = parseCookie(request, COOKIE);
  if (!token) return null;
  const id = await sha256(token);
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.expires_at,
            u.id AS user_id, u.username, u.role, u.employee_id,
            e.legajo, e.first_name, e.last_name, e.position, e.active AS employee_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN employees e ON e.id = u.employee_id
      WHERE s.id = ? AND s.expires_at > ?`
  )
    .bind(id, isoNow())
    .first();
  if (!row) return null;
  if (row.role === "employee" && row.employee_active === 0) {
    await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(row.session_id).run();
    return null;
  }
  return row;
}

export async function requireUser(context, roles = null) {
  const session = await currentSession(context);
  if (!session) return apiError(401, "Tu sesión venció. Volvé a iniciar sesión.");
  if (roles && !roles.includes(session.role)) {
    return apiError(403, "No tenés permiso para hacer esto.");
  }
  return session;
}

export function publicUser(row) {
  const name = [row.first_name, row.last_name].filter(Boolean).join(" ").trim();
  return {
    id: row.user_id ?? row.id,
    username: row.username,
    role: row.role,
    employeeId: row.employee_id ?? null,
    legajo: row.legajo ?? null,
    name: name || row.username,
    position: row.position || "",
  };
}

export async function destroySession(context) {
  const token = parseCookie(context.request, COOKIE);
  if (!token || !context.env?.DB) return;
  const id = await sha256(token);
  await context.env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
}

export async function audit(env, actor, action, entity, entityId, details) {
  try {
    await env.DB.prepare(
      `INSERT INTO audit_log (actor_user_id, actor_name, action, entity, entity_id, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        actor?.user_id ?? null,
        actor?.username ?? null,
        action,
        entity ?? null,
        entityId != null ? String(entityId) : null,
        details ? JSON.stringify(details) : null,
        isoNow()
      )
      .run();
  } catch {
    // La auditoría nunca debe romper la operación principal.
  }
}
