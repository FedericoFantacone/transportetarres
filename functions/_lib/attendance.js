/* Cálculo de jornadas y resúmenes a partir de los fichajes. */

import {
  isValidTime,
  localToUtc,
  minutesBetween,
  monthDates,
  toLocalDate,
  toLocalTime,
  todayLocal,
  weekdayOf,
} from "./time.js";
import { DEFAULT_SCHEDULE } from "./employees.js";

export function scheduleMap(rows) {
  const map = {};
  for (const row of rows || []) map[row.weekday] = row;
  // Sin horario cargado se usa el horario por defecto de la empresa (07:00 a 15:00).
  if (!Object.keys(map).length) {
    for (const weekday of DEFAULT_SCHEDULE.days) {
      map[weekday] = {
        weekday,
        start_time: DEFAULT_SCHEDULE.start,
        end_time: DEFAULT_SCHEDULE.end,
        tolerance_minutes: DEFAULT_SCHEDULE.tolerance,
      };
    }
  }
  return map;
}

export function entryView(entry) {
  const latitude = entry.latitude == null ? null : Number(entry.latitude);
  const longitude = entry.longitude == null ? null : Number(entry.longitude);
  const hasCoords =
    latitude != null &&
    longitude != null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    !(latitude === 0 && longitude === 0);

  return {
    id: entry.id,
    type: entry.type,
    time: toLocalTime(entry.occurred_at),
    date: entry.local_date,
    source: entry.source,
    note: entry.note || "",
    distance: entry.distance_m != null ? Math.round(entry.distance_m) : null,
    insideGeofence:
      entry.inside_geofence == null ? null : entry.inside_geofence === 1,
    latitude: hasCoords ? latitude : null,
    longitude: hasCoords ? longitude : null,
    accuracy: entry.accuracy_m != null ? Math.round(entry.accuracy_m) : null,
    mapsUrl: hasCoords
      ? `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`
      : null,
    voided: Boolean(entry.voided_at),
    createdAt: entry.occurred_at,
  };
}

/**
 * Resume un día concreto.
 * @param {string} date  YYYY-MM-DD (hora Argentina)
 * @param {Array} entries fichajes del mes o del día
 * @param {object|null} schedule horario del día de la semana
 * @param {string|null} startDate fecha de alta del empleado (YYYY-MM-DD)
 */
export function summarizeDay(date, entries, schedule, startDate = null) {
  const dayEntries = (entries || [])
    .filter((e) => e.local_date === date && !e.voided_at)
    .sort((a, b) => new Date(a.occurred_at) - new Date(b.occurred_at));

  const sessions = [];
  let open = null;
  for (const entry of dayEntries) {
    if (entry.type === "in") {
      if (!open) open = entry;
    } else if (entry.type === "out" && open) {
      sessions.push({ in: open, out: entry });
      open = null;
    }
  }
  if (open) sessions.push({ in: open, out: null });

  const today = todayLocal();
  let workedMinutes = 0;
  for (const session of sessions) {
    if (session.out) {
      workedMinutes += minutesBetween(session.in.occurred_at, session.out.occurred_at);
    } else if (date === today) {
      workedMinutes += minutesBetween(session.in.occurred_at, new Date().toISOString());
    }
  }

  const firstIn = dayEntries.find((e) => e.type === "in") || null;
  const lastOut = [...dayEntries].reverse().find((e) => e.type === "out") || null;

  let lateMinutes = 0;
  if (firstIn && schedule && isValidTime(schedule.start_time)) {
    const scheduled = localToUtc(date, schedule.start_time);
    const diff = Math.round(
      (new Date(firstIn.occurred_at).getTime() - new Date(scheduled).getTime()) / 60000
    );
    if (diff > Number(schedule.tolerance_minutes || 0)) lateMinutes = diff;
  }

  let status;
  if (dayEntries.length === 0) {
    if (date > today) status = "future";
    else if (startDate && date < startDate) status = "before";
    else if (!schedule) status = "rest";
    else status = "absent";
  } else if (open) {
    status = date === today ? "in" : "incomplete";
  } else {
    status = "out";
  }

  return {
    date,
    weekday: weekdayOf(date),
    schedule: schedule
      ? {
          start: schedule.start_time,
          end: schedule.end_time,
          tolerance: schedule.tolerance_minutes,
        }
      : null,
    firstIn: firstIn ? toLocalTime(firstIn.occurred_at) : null,
    lastOut: lastOut ? toLocalTime(lastOut.occurred_at) : null,
    workedMinutes,
    lateMinutes,
    status,
    open: Boolean(open),
    entries: dayEntries.map(entryView),
  };
}

export function summarizeMonth(month, entries, schedules, startDate = null, dates = monthDates(month)) {
  const days = dates.map((date) =>
    summarizeDay(date, entries, schedules[weekdayOf(date)], startDate)
  );
  return { days, totals: monthTotals(days) };
}

/** Recalcula los totales del mes a partir de los días ya armados. */
export function monthTotals(days) {
  const totals = {
    workedMinutes: 0,
    daysWorked: 0,
    lateCount: 0,
    lateMinutes: 0,
    absences: 0,
    incomplete: 0,
  };
  for (const day of days) {
    if (day.status === "future" || day.status === "rest" || day.status === "before" || day.status === "leave") continue;
    if (day.firstIn) totals.daysWorked += 1;
    else totals.absences += 1;
    totals.workedMinutes += day.workedMinutes;
    if (day.lateMinutes > 0) {
      totals.lateCount += 1;
      totals.lateMinutes += day.lateMinutes;
    }
    if (day.status === "incomplete") totals.incomplete += 1;
  }
  return totals;
}

/**
 * Marca como "licencia" los días sin fichajes desde hoy hasta la fecha de regreso.
 * Los días con fichajes y el historial anterior se dejan intactos.
 */
export function applyLeave(days, onLeave, leaveUntil, today = todayLocal()) {
  if (!onLeave) return days;
  return days.map((day) => {
    if (day.firstIn) return day;
    if (day.status === "future" || day.status === "before") return day;
    if (day.date < today) return day;
    if (leaveUntil && day.date >= leaveUntil) return day;
    return { ...day, status: "leave" };
  });
}

export function entriesForRange(entries) {
  return (entries || []).filter((e) => !e.voided_at);
}

export function monthDayKey(iso) {
  return toLocalDate(iso);
}
