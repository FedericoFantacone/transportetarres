/* Geocerca: distancia entre coordenadas y configuración. */

export function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function coordinate(value, min, max) {
  if (value == null) return null;
  const text = String(value).trim();
  if (text === "") return null;
  const number = Number(text);
  if (!Number.isFinite(number) || number < min || number > max) return null;
  return number;
}

export async function getSettings(env) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const settings = {};
  for (const row of results || []) settings[row.key] = row.value;
  return settings;
}

export function geofenceFromSettings(settings) {
  const lat = coordinate(settings.geo_lat, -90, 90);
  const lng = coordinate(settings.geo_lng, -180, 180);
  const parsedRadius = Number(settings.geo_radius_m);
  const radius = Number.isFinite(parsedRadius) && parsedRadius >= 30 ? parsedRadius : 250;
  return {
    enabled: settings.geo_enabled === "1" && lat != null && lng != null,
    lat,
    lng,
    radius,
  };
}
