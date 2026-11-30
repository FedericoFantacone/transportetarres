import { isValidTime, todayLocal } from "./time.js";

export const DEFAULT_SCHEDULE = {
  days: [1, 2, 3, 4, 5],
  start: "07:00",
  end: "15:00",
  tolerance: 10,
};

export function normalizeSchedule(input) {
  const source = input || {};
  const rawDays = Array.isArray(source.days) ? source.days : DEFAULT_SCHEDULE.days;
  const days = [...new Set(rawDays.map(Number).filter((d) => d >= 0 && d <= 6))].sort(
    (a, b) => a - b
  );
  const start = isValidTime(source.start) ? source.start : DEFAULT_SCHEDULE.start;
  const end = isValidTime(source.end) ? source.end : DEFAULT_SCHEDULE.end;
  const tolerance = Math.min(120, Math.max(0, Number(source.tolerance) || 0));
  return { days: days.length ? days : DEFAULT_SCHEDULE.days, start, end, tolerance };
}

export function defaultSchedule() {
  return { ...DEFAULT_SCHEDULE, days: [...DEFAULT_SCHEDULE.days] };
}

export function scheduleFromRows(rows) {
  if (!rows || !rows.length) return defaultSchedule();
  const days = rows.map((r) => r.weekday).sort((a, b) => a - b);
  const first = rows.find((r) => r.weekday === days[0]) || rows[0];
  return {
    days,
    start: first.start_time,
    end: first.end_time,
    tolerance: first.tolerance_minutes,
  };
}

export function isOnLeave(employee, today = todayLocal()) {
  if (!employee || employee.on_leave !== 1) return false;
  const until = employee.leave_until;
  if (!until) return true;
  // El día de regreso el empleado ya vuelve a trabajar.
  return today < String(until);
}

export function employeeView(employee, schedule, extra = {}) {
  return {
    id: employee.id,
    legajo: employee.legajo,
    firstName: employee.first_name,
    lastName: employee.last_name,
    name: `${employee.last_name}, ${employee.first_name}`,
    position: employee.position,
    area: employee.area,
    location: employee.location || "",
    phone: employee.phone,
    active: employee.active === 1,
    onLeave: isOnLeave(employee),
    leaveUntil: employee.leave_until || null,
    username: employee.legajo,
    schedule,
    ...extra,
  };
}

export function validateEmployeeInput(body, { requirePin = false } = {}) {
  const legajo = String(body?.legajo || "").trim();
  const firstName = String(body?.firstName || "").trim();
  const lastName = String(body?.lastName || "").trim();
  const position = String(body?.position || "").trim();
  const area = String(body?.area || "").trim();
  const phone = String(body?.phone || "").trim();
  const pin = String(body?.pin || "").trim();
  const location = String(body?.location || "").trim();

  if (!legajo || legajo.length > 20 || !/^[A-Za-z0-9._-]+$/.test(legajo)) {
    return { error: "El legajo debe tener entre 1 y 20 caracteres (letras, números, punto, guion o guion bajo)." };
  }
  if (!firstName || !lastName) return { error: "Ingresá nombre y apellido." };
  if (requirePin && !/^\d{6}$/.test(pin)) {
    return { error: "El PIN tiene que ser de 6 números." };
  }
  return {
    value: { legajo, firstName, lastName, position, area, phone, pin, location },
  };
}

export async function employeesHaveLeaveColumns(db) {
  const { results } = await db.prepare("PRAGMA table_info(employees)").all();
  return (results || []).some((row) => row.name === "on_leave");
}

export async function insertSchedules(db, employeeId, schedule) {
  const statements = schedule.days.map((weekday) =>
    db
      .prepare(
        `INSERT INTO schedules (employee_id, weekday, start_time, end_time, tolerance_minutes)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(employeeId, weekday, schedule.start, schedule.end, schedule.tolerance)
  );
  if (statements.length) await db.batch(statements);
}
