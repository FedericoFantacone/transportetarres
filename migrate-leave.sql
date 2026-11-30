-- ============================================================
-- Transportes Tarrés · Estado "De licencia"
--
-- Agrega a los empleados la marca de licencia y la fecha de regreso.
-- Ejecutar una sola vez en el SQL editor de Cloudflare (D1 → tarres-asistencia).
-- Si alguna columna ya existe, ignorar el error de "duplicate column name".
-- ============================================================

ALTER TABLE employees ADD COLUMN on_leave INTEGER NOT NULL DEFAULT 0;
ALTER TABLE employees ADD COLUMN leave_until TEXT;
