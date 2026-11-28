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

export async function getSettings(env) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const settings = {};
  for (const row of results || []) settings[row.key] = row.value;
  return settings;
}

export function geofenceFromSettings(settings) {
  const lat = Number(settings.geo_lat);
  const lng = Number(settings.geo_lng);
  const radius = Number(settings.geo_radius_m) || 250;
  return {
    enabled: settings.geo_enabled === "1" && Number.isFinite(lat) && Number.isFinite(lng),
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    radius,
  };
}
