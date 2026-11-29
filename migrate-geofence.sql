-- ============================================================
-- Migración: reactivar geocerca en una base ya existente
--
-- Ejecutar en el SQL editor de Cloudflare (D1 → tarres-asistencia).
-- Si alguna columna ya existe, ese ALTER puntual va a fallar:
-- en ese caso ignoralo y seguí con el siguiente.
-- ============================================================

ALTER TABLE time_entries ADD COLUMN latitude REAL;
ALTER TABLE time_entries ADD COLUMN longitude REAL;
ALTER TABLE time_entries ADD COLUMN accuracy_m REAL;
ALTER TABLE time_entries ADD COLUMN distance_m REAL;
ALTER TABLE time_entries ADD COLUMN inside_geofence INTEGER;
ALTER TABLE time_entries ADD COLUMN ip_hash TEXT;

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('company_name', 'Transportes Tarrés'),
  ('geo_enabled', '0'),
  ('geo_lat', ''),
  ('geo_lng', ''),
  ('geo_radius_m', '250');
