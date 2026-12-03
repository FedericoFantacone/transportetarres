import { apiError, json, requireDb } from "../../_lib/http.js";
import { requireUser } from "../../_lib/auth.js";
import { geofenceFromSettings, getSettings } from "../../_lib/geo.js";
import { todayLocal, weekdayOf, toLocalDate, toLocalTime } from "../../_lib/time.js";
import { scheduleMap, summarizeDay } from "../../_lib/attendance.js";
import { loadLeaveMap, withLeave } from "../../_lib/leave.js";
import { isOnLeave } from "../../_lib/employees.js";
export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;

  const today = todayLocal();
  const weekday = weekdayOf(today);
  const currentTime = toLocalTime(new Date().toISOString());
  const currentMinutes =
    Number(currentTime.slice(0, 2)) * 60 + Number(currentTime.slice(3, 5));

  const { results: employees } = await context.env.DB.prepare(
    "SELECT * FROM employees WHERE active = 1 ORDER BY last_name, first_name"
  ).all();
  const leaveMap = await loadLeaveMap(context.env.DB);
  const { results: schedules } = await context.env.DB.prepare(
    "SELECT * FROM schedules"
  ).all();
  const { results: entries } = await context.env.DB.prepare(
    "SELECT * FROM time_entries WHERE local_date = ? AND voided_at IS NULL ORDER BY occurred_at ASC"
  )
    .bind(today)
    .all();

  const schedulesByEmployee = {};
  for (const row of schedules || []) {
    schedulesByEmployee[row.employee_id] ||= [];
    schedulesByEmployee[row.employee_id].push(row);
  }
  const entriesByEmployee = {};
  for (const row of entries || []) {
    entriesByEmployee[row.employee_id] ||= [];
    entriesByEmployee[row.employee_id].push(row);
  }

  const list = (employees || []).map((employee) => {
    const leave = leaveMap.get(employee.id) || null;
    const employeeWithLeave = withLeave(employee, leave);
    const map = scheduleMap(schedulesByEmployee[employee.id]);
    const day = summarizeDay(
      today,
      entriesByEmployee[employee.id] || [],
      map[weekday] || null,
      toLocalDate(employee.created_at)
    );

    // Antes de la hora de entrada + tolerancia todavía no es una ausencia.
    let status = day.status;
    const schedule = map[weekday];
    if (status === "absent" && schedule) {
      const toMinutes = (value) => {
        const [h, m] = String(value).split(":").map(Number);
        return h * 60 + (m || 0);
      };
      const startMin = toMinutes(schedule.start_time);
      const endMin = toMinutes(schedule.end_time);
      if (currentMinutes < startMin) status = "fuera";
      else if (currentMinutes <= endMin) status = "pending";
      else status = "absent";
    }
    const onLeave = isOnLeave(employeeWithLeave);
    if (onLeave && !day.firstIn) status = "leave";

    return {
      id: employee.id,
      legajo: employee.legajo,
      name: `${employee.last_name}, ${employee.first_name}`,
      firstName: employee.first_name,
      lastName: employee.last_name,
      position: employee.position,
      area: employee.area,
      location: employee.location || "",
      firstIn: day.firstIn,
      lastOut: day.lastOut,
      workedMinutes: day.workedMinutes,
      lateMinutes: day.lateMinutes,
      status,
      open: day.open,
      schedule: day.schedule,
      entries: day.entries,
      onLeave,
      leaveUntil: employeeWithLeave.leave_until || null,
    };
  });

  const counts = {
    total: list.length,
    present: list.filter((e) => e.firstIn).length,
    open: list.filter((e) => e.open).length,
    late: list.filter((e) => e.lateMinutes > 0).length,
    absent: list.filter((e) => e.status === "absent").length,
  };

  const settings = await getSettings(context.env);
  const geofences = {
    "Buenos Aires": geofenceFromSettings(settings, "Buenos Aires"),
    "Mar del Plata": geofenceFromSettings(settings, "Mar del Plata"),
  };

  return json({
    date: today,
    counts,
    employees: list,
    geofences,
  });
}

export async function onRequest(context) {
  if (context.request.method !== "GET") return apiError(405, "Método no permitido.");
  return onRequestGet(context);
}
