import { apiError, json, readJson, requireDb, sameOrigin } from "../../_lib/http.js";
import { audit, requireUser } from "../../_lib/auth.js";
import {
  isValidDate,
  isValidMonth,
  isValidTime,
  currentMonth,
  localToUtc,
  toLocalDate,
  todayLocal,
} from "../../_lib/time.js";
import { applyLeave, monthTotals, scheduleMap, summarizeMonth } from "../../_lib/attendance.js";
import { employeeView, isOnLeave, scheduleFromRows } from "../../_lib/employees.js";
import { loadLeave, withLeave } from "../../_lib/leave.js";

async function loadEmployee(db, id) {
  const employee = await db.prepare("SELECT * FROM employees WHERE id = ?").bind(id).first();
  if (!employee) return null;
  const leave = await loadLeave(db, id);
  const employeeWithLeave = withLeave(employee, leave);
  const { results: scheduleRows } = await db
    .prepare("SELECT * FROM schedules WHERE employee_id = ? ORDER BY weekday")
    .bind(id)
    .all();
  return {
    employee: employeeWithLeave,
    schedule: scheduleFromRows(scheduleRows),
    schedules: scheduleMap(scheduleRows),
  };
}

async function monthData(env, employeeId, month) {
  const [year, m] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, m, 1));
  const nextKey = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const { results } = await env.DB.prepare(
    `SELECT * FROM time_entries
      WHERE employee_id = ? AND local_date >= ? AND local_date < ?
      ORDER BY occurred_at ASC`
  )
    .bind(employeeId, `${month}-01`, nextKey)
    .all();
  return results || [];
}

export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;

  const url = new URL(context.request.url);
  const employeeId = Number(url.searchParams.get("employee_id"));
  const month = url.searchParams.get("month") || currentMonth();
  if (!Number.isInteger(employeeId) || employeeId <= 0) {
    return apiError(400, "Elegí un empleado.");
  }
  if (!isValidMonth(month)) return apiError(400, "Mes inválido.");

  const data = await loadEmployee(context.env.DB, employeeId);
  if (!data) return apiError(404, "Empleado no encontrado.");

  const entries = await monthData(context.env, employeeId, month);
  const summary = summarizeMonth(
    month,
    entries,
    data.schedules,
    toLocalDate(data.employee.created_at)
  );
  const days = applyLeave(
    summary.days,
    isOnLeave(data.employee),
    data.employee.leave_until || null
  );

  return json({
    employee: employeeView(data.employee, data.schedule),
    month,
    days,
    totals: monthTotals(days),
  });
}

export async function onRequestPost(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  if (!sameOrigin(context.request)) return apiError(403, "Origen inválido.");
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;

  const body = await readJson(context.request);
  const now = new Date().toISOString();

  if (body?.voidEntryId) {
    const entry = await context.env.DB.prepare(
      "SELECT * FROM time_entries WHERE id = ?"
    )
      .bind(Number(body.voidEntryId))
      .first();
    if (!entry) return apiError(404, "Fichaje no encontrado.");
    if (entry.voided_at) return apiError(409, "Ese fichaje ya estaba anulado.");
    await context.env.DB.prepare("UPDATE time_entries SET voided_at = ? WHERE id = ?")
      .bind(now, entry.id)
      .run();
    await audit(context.env, session, "entry.void", "time_entry", entry.id, {
      employeeId: entry.employee_id,
      date: entry.local_date,
      type: entry.type,
    });
    return json({ ok: true });
  }

  const employeeId = Number(body?.employee_id);
  const date = String(body?.date || "");
  const time = String(body?.time || "");
  const type = body?.type;
  const note = String(body?.note || "").trim().slice(0, 300);

  if (!Number.isInteger(employeeId) || employeeId <= 0) {
    return apiError(400, "Empleado inválido.");
  }
  if (!isValidDate(date)) return apiError(400, "Fecha inválida.");
  if (date > todayLocal()) return apiError(400, "No se pueden cargar fichajes futuros.");
  if (!isValidTime(time)) return apiError(400, "Hora inválida.");
  if (type !== "in" && type !== "out") return apiError(400, "Tipo inválido.");

  const employee = await context.env.DB.prepare("SELECT * FROM employees WHERE id = ?")
    .bind(employeeId)
    .first();
  if (!employee) return apiError(404, "Empleado no encontrado.");

  const occurredAt = localToUtc(date, time);
  const inserted = await context.env.DB.prepare(
    `INSERT INTO time_entries
       (employee_id, type, occurred_at, local_date, source, note, created_by, created_at)
     VALUES (?, ?, ?, ?, 'manual', ?, ?, ?)`
  )
    .bind(employeeId, type, occurredAt, date, note || null, session.user_id, now)
    .run();

  await audit(context.env, session, "entry.create", "time_entry", inserted.meta?.last_row_id, {
    employeeId,
    date,
    time,
    type,
    note,
  });

  return json({ ok: true });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "POST") return onRequestPost(context);
  return apiError(405, "Método no permitido.");
}
