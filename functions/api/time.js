import {
  apiError,
  json,
  readJson,
  requireDb,
  sameOrigin,
} from "../_lib/http.js";
import { requireUser } from "../_lib/auth.js";
import {
  isValidMonth,
  currentMonth,
  toLocalDate,
  toLocalTime,
  todayLocal,
} from "../_lib/time.js";
import { scheduleMap, summarizeDay, summarizeMonth } from "../_lib/attendance.js";

async function employeeContext(env, session) {
  const employee = await env.DB.prepare("SELECT * FROM employees WHERE id = ?")
    .bind(session.employee_id)
    .first();
  if (!employee) return null;
  const { results: scheduleRows } = await env.DB.prepare(
    "SELECT * FROM schedules WHERE employee_id = ?"
  )
    .bind(employee.id)
    .all();
  return { employee, schedules: scheduleMap(scheduleRows) };
}

async function monthEntries(env, employeeId, month) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM time_entries
      WHERE employee_id = ? AND local_date >= ? AND local_date < ?
      ORDER BY occurred_at ASC`
  )
    .bind(employeeId, `${month}-01`, nextMonth(month))
    .all();
  return results || [];
}

function nextMonth(month) {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function employeeView(employee) {
  return {
    id: employee.id,
    legajo: employee.legajo,
    firstName: employee.first_name,
    lastName: employee.last_name,
    name: `${employee.first_name} ${employee.last_name}`.trim(),
    position: employee.position,
    area: employee.area,
  };
}

function scheduleView(schedules) {
  const days = Object.keys(schedules)
    .map(Number)
    .sort((a, b) => a - b);
  if (!days.length) return null;
  const first = schedules[days[0]];
  return {
    days,
    start: first.start_time,
    end: first.end_time,
    tolerance: first.tolerance_minutes,
  };
}

function weekdayToday() {
  const date = todayLocal();
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await requireUser(context);
  if (session instanceof Response) return session;
  if (!session.employee_id) {
    return apiError(400, "Este usuario no está asociado a un empleado.");
  }

  const url = new URL(context.request.url);
  const month = url.searchParams.get("month") || currentMonth();
  if (!isValidMonth(month)) return apiError(400, "Mes inválido.");

  const data = await employeeContext(context.env, session);
  if (!data) return apiError(404, "Empleado no encontrado.");

  const entries = await monthEntries(context.env, data.employee.id, month);
  const startDate = toLocalDate(data.employee.created_at);
  const { days, totals } = summarizeMonth(month, entries, data.schedules, startDate);
  const today = summarizeDay(
    todayLocal(),
    entries,
    data.schedules[weekdayToday()],
    startDate
  );

  return json({
    employee: employeeView(data.employee),
    month,
    today,
    days,
    totals,
    schedule: scheduleView(data.schedules),
  });
}

export async function onRequestPost(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  if (!sameOrigin(context.request)) return apiError(403, "Origen inválido.");

  const session = await requireUser(context, ["employee", "admin"]);
  if (session instanceof Response) return session;
  if (!session.employee_id) {
    return apiError(400, "Este usuario no está asociado a un empleado.");
  }

  const body = await readJson(context.request);
  const action = body?.action;
  if (action !== "in" && action !== "out") {
    return apiError(400, "Acción inválida.");
  }

  const data = await employeeContext(context.env, session);
  if (!data) return apiError(404, "Empleado no encontrado.");

  const today = todayLocal();
  const last = await context.env.DB.prepare(
    `SELECT * FROM time_entries
      WHERE employee_id = ? AND local_date = ? AND voided_at IS NULL
      ORDER BY occurred_at DESC LIMIT 1`
  )
    .bind(data.employee.id, today)
    .first();

  if (action === "in" && last && last.type === "in") {
    return apiError(
      409,
      `Ya registraste tu entrada a las ${toLocalTime(last.occurred_at)}.`,
      { lastEntry: toLocalTime(last.occurred_at) }
    );
  }
  if (action === "out" && (!last || last.type === "out")) {
    return apiError(409, "No tenés una entrada abierta para fichar la salida.");
  }

  const now = new Date().toISOString();
  await context.env.DB.prepare(
    `INSERT INTO time_entries
       (employee_id, type, occurred_at, local_date, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      data.employee.id,
      action,
      now,
      today,
      "web",
      now
    )
    .run();

  const entries = await monthEntries(context.env, data.employee.id, currentMonth());
  const todaySummary = summarizeDay(
    today,
    entries,
    data.schedules[weekdayToday()] || null,
    toLocalDate(data.employee.created_at)
  );

  return json({
    ok: true,
    action,
    entry: {
      type: action,
      time: toLocalTime(now),
    },
    today: todaySummary,
  });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "POST") return onRequestPost(context);
  return apiError(405, "Método no permitido.");
}
