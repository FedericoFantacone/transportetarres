/* Fechas y horas. Se guarda en UTC y se muestra en hora de Argentina (UTC-3). */

const OFFSET_MS = 180 * 60 * 1000; // Argentina no aplica horario de verano.

export function toLocalDate(iso) {
  return new Date(new Date(iso).getTime() - OFFSET_MS).toISOString().slice(0, 10);
}

export function toLocalTime(iso) {
  return new Date(new Date(iso).getTime() - OFFSET_MS).toISOString().slice(11, 16);
}

export function toLocalDateTime(iso) {
  const shifted = new Date(new Date(iso).getTime() - OFFSET_MS).toISOString();
  return `${shifted.slice(0, 10)} ${shifted.slice(11, 16)}`;
}

export function todayLocal() {
  return toLocalDate(new Date().toISOString());
}

export function localToUtc(date, time) {
  return new Date(`${date}T${time}:00-03:00`).toISOString();
}

export function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

export function isValidMonth(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || ""));
}

export function weekdayOf(date) {
  return new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 domingo … 6 sábado
}

export function monthDates(month) {
  const [year, m] = month.split("-").map(Number);
  const total = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return Array.from(
    { length: total },
    (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`
  );
}

export function currentMonth() {
  return todayLocal().slice(0, 7);
}

export function minutesBetween(startIso, endIso) {
  const diff = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000;
  return Math.max(0, Math.round(diff));
}

export function formatMinutes(mins) {
  const value = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(value / 60);
  const m = value % 60;
  return `${h} h ${String(m).padStart(2, "0")} m`;
}

export const WEEKDAY_NAMES = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
