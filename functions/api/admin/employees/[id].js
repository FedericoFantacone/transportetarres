import { apiError, json, readJson, requireDb, sameOrigin } from "../../../_lib/http.js";
import { audit, requireUser } from "../../../_lib/auth.js";
import {
  employeeView,
  employeesHaveLeaveColumns,
  insertSchedules,
  normalizeSchedule,
  scheduleFromRows,
  validateEmployeeInput,
} from "../../../_lib/employees.js";
import { isValidDate } from "../../../_lib/time.js";

function employeeId(context) {
  const id = Number(context.params?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function loadEmployee(db, id) {
  const employee = await db.prepare("SELECT * FROM employees WHERE id = ?").bind(id).first();
  if (!employee) return null;
  const { results: scheduleRows } = await db
    .prepare("SELECT * FROM schedules WHERE employee_id = ? ORDER BY weekday")
    .bind(id)
    .all();
  const user = await db
    .prepare("SELECT username, last_login_at, password FROM users WHERE employee_id = ?")
    .bind(id)
    .first();
  return {
    employee,
    schedule: scheduleFromRows(scheduleRows),
    lastLoginAt: user?.last_login_at || null,
    password: user?.password || null,
  };
}

export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;
  const id = employeeId(context);
  if (!id) return apiError(400, "Empleado inválido.");
  const data = await loadEmployee(context.env.DB, id);
  if (!data) return apiError(404, "Empleado no encontrado.");
  return json({
    employee: employeeView(data.employee, data.schedule, {
      lastLoginAt: data.lastLoginAt,
      password: data.password,
    }),
  });
}

export async function onRequestPatch(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  if (!sameOrigin(context.request)) return apiError(403, "Origen inválido.");
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;
  const id = employeeId(context);
  if (!id) return apiError(400, "Empleado inválido.");

  const current = await loadEmployee(context.env.DB, id);
  if (!current) return apiError(404, "Empleado no encontrado.");

  const body = await readJson(context.request);
  const parsed = validateEmployeeInput(body);
  if (parsed.error) return apiError(400, parsed.error);
  const { firstName, lastName, position, area, phone, pin, location } = parsed.value;

  if (pin && !/^\d{6}$/.test(pin)) {
    return apiError(400, "El PIN tiene que ser de 6 números.");
  }

  const active = body?.active === undefined ? current.employee.active : body.active ? 1 : 0;
  const leavesColumns = await employeesHaveLeaveColumns(context.env.DB);
  const wantsLeave = Boolean(body?.onLeave) || Boolean(String(body?.leaveUntil || "").trim());
  if (wantsLeave && !leavesColumns) {
    return apiError(
      409,
      "La base de datos todavía no tiene las columnas de licencia. Aplicá migrate-leave.sql en el SQL editor de Cloudflare."
    );
  }
  const onLeave =
    body?.onLeave === undefined
      ? current.employee.on_leave === 1
        ? 1
        : 0
      : body.onLeave
        ? 1
        : 0;
  let leaveUntil =
    body?.leaveUntil === undefined
      ? current.employee.leave_until || null
      : String(body.leaveUntil || "").trim() || null;
  if (leaveUntil && !isValidDate(leaveUntil)) {
    return apiError(400, "La fecha de regreso no es válida.");
  }
  if (!onLeave) leaveUntil = null;
  const now = new Date().toISOString();

  if (leavesColumns) {
    await context.env.DB.prepare(
      `UPDATE employees
          SET first_name = ?, last_name = ?, position = ?, area = ?, phone = ?, location = ?,
              active = ?, on_leave = ?, leave_until = ?, updated_at = ?
        WHERE id = ?`
    )
      .bind(
        firstName,
        lastName,
        position,
        area,
        phone,
        location,
        active,
        onLeave,
        leaveUntil,
        now,
        id
      )
      .run();
  } else {
    await context.env.DB.prepare(
      `UPDATE employees
          SET first_name = ?, last_name = ?, position = ?, area = ?, phone = ?, location = ?,
              active = ?, updated_at = ?
        WHERE id = ?`
    )
      .bind(firstName, lastName, position, area, phone, location, active, now, id)
      .run();
  }

  if (pin) {
    await context.env.DB.prepare(
      "UPDATE users SET password = ? WHERE employee_id = ?"
    )
      .bind(pin, id)
      .run();
    await context.env.DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE employee_id = ?)")
      .bind(id)
      .run();
  }

  if (active === 0) {
    await context.env.DB.prepare(
      "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE employee_id = ?)"
    )
      .bind(id)
      .run();
  }

  let schedule = current.schedule;
  if (body?.schedule) {
    schedule = normalizeSchedule(body.schedule);
    await context.env.DB.prepare("DELETE FROM schedules WHERE employee_id = ?").bind(id).run();
    await insertSchedules(context.env.DB, id, schedule);
  }

  await audit(context.env, session, "employee.update", "employee", id, {
    active,
    onLeave,
    leaveUntil,
    pinReset: Boolean(pin),
    scheduleChanged: Boolean(body?.schedule),
  });

  const data = await loadEmployee(context.env.DB, id);
  return json({
    employee: employeeView(data.employee, data.schedule, {
      lastLoginAt: data.lastLoginAt,
      password: data.password,
    }),
  });
}

export async function onRequestDelete(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  if (!sameOrigin(context.request)) return apiError(403, "Origen inválido.");
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;
  const id = employeeId(context);
  if (!id) return apiError(400, "Empleado inválido.");

  const employee = await context.env.DB.prepare("SELECT * FROM employees WHERE id = ?")
    .bind(id)
    .first();
  if (!employee) return apiError(404, "Empleado no encontrado.");

  const leavesColumns = await employeesHaveLeaveColumns(context.env.DB);
  if (leavesColumns) {
    await context.env.DB.prepare(
      "UPDATE employees SET active = 0, on_leave = 0, leave_until = NULL, updated_at = ? WHERE id = ?"
    )
      .bind(new Date().toISOString(), id)
      .run();
  } else {
    await context.env.DB.prepare(
      "UPDATE employees SET active = 0, updated_at = ? WHERE id = ?"
    )
      .bind(new Date().toISOString(), id)
      .run();
  }
  await context.env.DB.prepare(
    "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE employee_id = ?)"
  )
    .bind(id)
    .run();
  await audit(context.env, session, "employee.deactivate", "employee", id, {
    legajo: employee.legajo,
  });

  return json({ ok: true });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "PATCH") return onRequestPatch(context);
  if (context.request.method === "DELETE") return onRequestDelete(context);
  return apiError(405, "Método no permitido.");
}
