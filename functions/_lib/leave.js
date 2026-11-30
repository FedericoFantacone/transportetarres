/* Licencias por empleado, guardadas en la tabla settings (sin migraciones). */

import { todayLocal } from "./time.js";

const PREFIX = "leave_";

function parseLeave(raw) {
  if (!raw) return null;
  const text = String(raw).trim();
  if (!text || text === "0") return null;
  if (text.startsWith("{")) {
    try {
      const data = JSON.parse(text);
      if (data.onLeave === false) return null;
      const until =
        typeof data.until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.until)
          ? data.until
          : null;
      return { until };
    } catch {
      return null;
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return { until: text };
  if (text === "1" || text === "true") return { until: null };
  return null;
}

/** Devuelve { until } o null si el empleado no está de licencia. */
export async function loadLeave(db, employeeId) {
  const row = await db
    .prepare("SELECT value FROM settings WHERE key = ?")
    .bind(PREFIX + employeeId)
    .first();
  return parseLeave(row?.value);
}

/** Mapa employeeId -> { until } para listados. */
export async function loadLeaveMap(db) {
  const { results } = await db
    .prepare("SELECT key, value FROM settings WHERE key GLOB 'leave_[0-9]*'")
    .all();
  const map = new Map();
  for (const row of results || []) {
    const id = Number(String(row.key).slice(PREFIX.length));
    const leave = parseLeave(row.value);
    if (Number.isInteger(id) && leave) map.set(id, leave);
  }
  return map;
}

export async function saveLeave(db, employeeId, leave) {
  const key = PREFIX + employeeId;
  if (!leave) {
    await db.prepare("DELETE FROM settings WHERE key = ?").bind(key).run();
    return;
  }
  const value = JSON.stringify({ until: leave.until || null });
  await db
    .prepare(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
    .bind(key, value)
    .run();
}

/** Copia la licencia sobre la fila del empleado para que el resto la lea igual. */
export function withLeave(employee, leave) {
  return {
    ...employee,
    on_leave: leave ? 1 : 0,
    leave_until: leave?.until || null,
  };
}

export function leaveIsActive(leave, today = todayLocal()) {
  if (!leave) return false;
  return !leave.until || today < leave.until;
}
