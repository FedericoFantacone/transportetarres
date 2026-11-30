import { apiError, json, readJson, requireDb, sameOrigin } from "../../_lib/http.js";
import { audit, requireUser } from "../../_lib/auth.js";
import { todayLocal } from "../../_lib/time.js";
import {
  DEFAULT_SCHEDULE,
  employeeView,
  insertSchedules,
  normalizeSchedule,
  scheduleFromRows,
  validateEmployeeInput,
} from "../../_lib/employees.js";
import { loadLeaveMap, withLeave } from "../../_lib/leave.js";

export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;

  const { results: employees } = await context.env.DB.prepare(
    `SELECT * FROM employees ORDER BY active DESC, last_name, first_name`
  ).all();
  const { results: schedules } = await context.env.DB.prepare(
    "SELECT * FROM schedules ORDER BY weekday"
  ).all();
  const { results: logins } = await context.env.DB.prepare(
    "SELECT employee_id, last_login_at, username, password FROM users WHERE role = 'employee'"
  ).all();

  const byEmployee = {};
  for (const row of schedules || []) {
    byEmployee[row.employee_id] ||= [];
    byEmployee[row.employee_id].push(row);
  }
  const loginByEmployee = {};
  for (const row of logins || []) loginByEmployee[row.employee_id] = row;

  const leaveMap = await loadLeaveMap(context.env.DB);

  return json({
    today: todayLocal(),
    employees: (employees || []).map((employee) =>
      employeeView(withLeave(employee, leaveMap.get(employee.id)), scheduleFromRows(byEmployee[employee.id]), {
        lastLoginAt: loginByEmployee[employee.id]?.last_login_at || null,
        password: loginByEmployee[employee.id]?.password || null,
      })
    ),
  });
}

export async function onRequestPost(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  if (!sameOrigin(context.request)) return apiError(403, "Origen inválido.");
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;

  const body = await readJson(context.request);
  const parsed = validateEmployeeInput(body, { requirePin: true });
  if (parsed.error) return apiError(400, parsed.error);
  const { legajo, firstName, lastName, position, area, phone, pin, location } = parsed.value;

  const exists = await context.env.DB.prepare(
    "SELECT id FROM users WHERE username = ? COLLATE NOCASE"
  )
    .bind(legajo)
    .first();
  if (exists) return apiError(409, "Ya existe un usuario con ese legajo.");

  const schedule = normalizeSchedule(body?.schedule || DEFAULT_SCHEDULE);
  const now = new Date().toISOString();

  const inserted = await context.env.DB.prepare(
    `INSERT INTO employees
       (legajo, first_name, last_name, position, area, phone, location, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  )
    .bind(legajo, firstName, lastName, position, area, phone, location, now, now)
    .run();

  const employeeId = inserted.meta?.last_row_id;
  if (!employeeId) return apiError(500, "No se pudo crear el empleado.");

  await context.env.DB.prepare(
    `INSERT INTO users (employee_id, username, password, role, created_at)
     VALUES (?, ?, ?, 'employee', ?)`
  )
    .bind(employeeId, legajo, pin, now)
    .run();

  await insertSchedules(context.env.DB, employeeId, schedule);
  await audit(context.env, session, "employee.create", "employee", employeeId, {
    legajo,
  });

  const employee = await context.env.DB.prepare("SELECT * FROM employees WHERE id = ?")
    .bind(employeeId)
    .first();

  return json({ employee: employeeView(employee, schedule) }, 201);
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "POST") return onRequestPost(context);
  return apiError(405, "Método no permitido.");
}
