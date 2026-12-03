import {
  clientIp,
  apiError,
  json,
  readJson,
  requireDb,
  sameOrigin,
  sha256,
} from "../_lib/http.js";
import { requireUser } from "../_lib/auth.js";
import { geofenceFromSettings, getSettings, haversineMeters } from "../_lib/geo.js";
import {
  isValidMonth,
  currentMonth,
  toLocalDate,
  toLocalTime,
  todayLocal,
} from "../_lib/time.js";
import {
  applyLeave,
  monthTotals,
  scheduleMap,
  summarizeDay,
  summarizeMonth,
} from "../_lib/attendance.js";
import { isOnLeave } from "../_lib/employees.js";
import { loadLeave, withLeave } from "../_lib/leave.js";

async function employeeContext(env, session) {
  const employee = await env.DB.prepare("SELECT * FROM employees WHERE id = ?")
    .bind(session.employee_id)
    .first();
  if (!employee) return null;
  const leave = await loadLeave(env.DB, employee.id);
  const employeeWithLeave = withLeave(employee, leave);
  const { results: scheduleRows } = await env.DB.prepare(
    "SELECT * FROM schedules WHERE employee_id = ?"
  )
    .bind(employee.id)
    .all();
  return { employee: employeeWithLeave, schedules: scheduleMap(scheduleRows) };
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
    onLeave: isOnLeave(employee),
    leaveUntil: employee.leave_until || null,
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

  const settings = await getSettings(context.env);
  const geofence = geofenceFromSettings(settings, data.employee.location || "Mar del Plata");
  const entries = await monthEntries(context.env, data.employee.id, month);
  const startDate = toLocalDate(data.employee.created_at);
  const onLeave = isOnLeave(data.employee);
  const leaveUntil = data.employee.leave_until || null;
  const summary = summarizeMonth(month, entries, data.schedules, startDate);
  const days = applyLeave(summary.days, onLeave, leaveUntil);
  const today = summarizeDay(
    todayLocal(),
    entries,
    data.schedules[weekdayToday()],
    startDate
  );
  if (onLeave && !today.firstIn) today.status = "leave";

  return json({
    employee: employeeView(data.employee),
    month,
    today,
    days,
    totals: monthTotals(days),
    schedule: scheduleView(data.schedules),
    geofence,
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

  const settings = await getSettings(context.env);
  const geofence = geofenceFromSettings(settings, data.employee.location || "Mar del Plata");

  const lat = Number(body?.latitude);
  const lng = Number(body?.longitude);
  const rawAccuracy = Number(body?.accuracy);
  const hasCoords =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0);
  const accuracy = hasCoords && Number.isFinite(rawAccuracy) ? Math.round(rawAccuracy) : null;

  let distance = null;
  let inside = null;

  if (geofence.enabled) {
    if (!hasCoords) {
      return apiError(
        400,
        "Necesitamos tu ubicación para fichar. Activá el GPS del celular y volvé a intentar."
      );
    }
    distance = haversineMeters(lat, lng, geofence.lat, geofence.lng);
    inside = distance <= geofence.radius;
    if (!inside) {
      return apiError(
        403,
        `Estás a ${Math.round(distance)} m de la empresa y el límite es de ${geofence.radius} m. Acercate y volvé a intentar.`,
        { distance: Math.round(distance), radius: geofence.radius }
      );
    }
  } else if (hasCoords && geofence.lat != null && geofence.lng != null) {
    // Sin geocerca activa igual guardamos la ubicación como dato informativo.
    distance = haversineMeters(lat, lng, geofence.lat, geofence.lng);
    inside = distance <= geofence.radius;
  }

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
       (employee_id, type, occurred_at, local_date, source, latitude, longitude,
        accuracy_m, distance_m, inside_geofence, ip_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      data.employee.id,
      action,
      now,
      today,
      "web",
      hasCoords ? lat : null,
      hasCoords ? lng : null,
      accuracy,
      distance != null ? Math.round(distance) : null,
      inside == null ? null : inside ? 1 : 0,
      await sha256(clientIp(context.request) + "|tarres-asistencia"),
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
      distance: distance != null ? Math.round(distance) : null,
    },
    today: todaySummary,
  });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "POST") return onRequestPost(context);
  return apiError(405, "Método no permitido.");
}
