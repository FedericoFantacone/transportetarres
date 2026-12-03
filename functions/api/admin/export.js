import { apiError, requireDb } from "../../_lib/http.js";
import { requireUser } from "../../_lib/auth.js";
import { isValidMonth, currentMonth, WEEKDAY_NAMES, todayLocal, toLocalDate } from "../../_lib/time.js";
import { scheduleMap, summarizeMonth } from "../../_lib/attendance.js";
import { scheduleFromRows } from "../../_lib/employees.js";

function csvCell(value) {
  const text = value == null ? "" : String(value);
  if (/[";\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function hhmm(minutes) {
  const value = Math.max(0, Math.round(Number(minutes) || 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;

  const url = new URL(context.request.url);
  const month = url.searchParams.get("month") || currentMonth();
  if (!isValidMonth(month)) return apiError(400, "Mes inválido.");

  const [year, m] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, m, 1));
  const nextKey = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01`;

  const { results: employees } = await context.env.DB.prepare(
    "SELECT * FROM employees WHERE active = 1 ORDER BY last_name, first_name"
  ).all();
  const { results: scheduleRows } = await context.env.DB.prepare(
    "SELECT * FROM schedules"
  ).all();
  const { results: entries } = await context.env.DB.prepare(
    `SELECT * FROM time_entries
      WHERE local_date >= ? AND local_date < ? AND voided_at IS NULL
      ORDER BY employee_id, occurred_at`
  )
    .bind(`${month}-01`, nextKey)
    .all();

  const schedulesByEmployee = {};
  for (const row of scheduleRows || []) {
    schedulesByEmployee[row.employee_id] ||= [];
    schedulesByEmployee[row.employee_id].push(row);
  }
  const entriesByEmployee = {};
  for (const row of entries || []) {
    entriesByEmployee[row.employee_id] ||= [];
    entriesByEmployee[row.employee_id].push(row);
  }

  const today = todayLocal();
  const rows = [];
  for (const employee of employees || []) {
    const schedule = scheduleMap(schedulesByEmployee[employee.id]);
    const { days } = summarizeMonth(
      month,
      entriesByEmployee[employee.id] || [],
      schedule,
      toLocalDate(employee.created_at)
    );
    for (const day of days) {
      if (day.status === "future" || day.status === "before") continue;
      if (!day.firstIn && day.status === "rest") continue;
      const notes = day.entries
        .map((e) => e.note)
        .filter(Boolean)
        .join(" | ");
      const inEntry = day.entries.find((e) => e.type === "in");
      const outEntry = [...day.entries].reverse().find((e) => e.type === "out");
      rows.push([
        employee.legajo,
        employee.last_name,
        employee.first_name,
        day.date,
        WEEKDAY_NAMES[day.weekday],
        day.firstIn || "",
        day.lastOut || "",
        hhmm(day.workedMinutes),
        Math.round(day.workedMinutes),
        day.lateMinutes > 0 ? day.lateMinutes : "",
        day.status === "absent"
          ? "Ausente"
          : day.status === "incomplete"
            ? "Salida pendiente"
            : day.status === "in"
              ? "En curso"
              : "Presente",
        inEntry?.mapsUrl || "",
        outEntry?.mapsUrl || "",
        notes,
      ].map(csvCell).join(";"));
    }
  }

  const header = [
    "Legajo",
    "Apellido",
    "Nombre",
    "Fecha",
    "Día",
    "Entrada",
    "Salida",
    "Horas (h:mm)",
    "Minutos",
    "Tardanza (min)",
    "Estado",
    "Mapa entrada",
    "Mapa salida",
    "Observaciones",
  ].join(";");

  const csv = "\uFEFF" + [header, ...rows].join("\r\n") + "\r\n";

  return new Response(csv, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="asistencia-${month}.csv"`,
      "cache-control": "no-store",
    },
  });
}

export async function onRequest(context) {
  if (context.request.method !== "GET") return apiError(405, "Método no permitido.");
  return onRequestGet(context);
}
