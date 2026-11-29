/* Geocerca: distancia entre coordenadas y configuración por ubicación. */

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

const LOCATION_PREFIX = {
  "Buenos Aires": "ba",
  "Mar del Plata": "mdq",
};

function keysFor(location) {
  const prefix = LOCATION_PREFIX[location] || "mdq";
  return {
    enabled: `geo_${prefix}_enabled`,
    lat: `geo_${prefix}_lat`,
    lng: `geo_${prefix}_lng`,
    radius: `geo_${prefix}_radius_m`,
    address: `geo_${prefix}_address`,
  };
}

// Compatibilidad con la configuración vieja (una sola ubicación, asumida Mar del Plata).
function fallbackMarDelPlata(settings) {
  return {
    enabled: settings.geo_enabled === "1",
    lat: coordinate(settings.geo_lat, -90, 90),
    lng: coordinate(settings.geo_lng, -180, 180),
    radius: (() => {
      const n = Number(settings.geo_radius_m);
      return Number.isFinite(n) && n >= 30 ? n : 250;
    })(),
  };
}

export function geofenceFromSettings(settings, location = "Mar del Plata") {
  const keys = keysFor(location);
  let lat = coordinate(settings[keys.lat], -90, 90);
  let lng = coordinate(settings[keys.lng], -180, 180);
  const parsedRadius = Number(settings[keys.radius]);
  let radius = Number.isFinite(parsedRadius) && parsedRadius >= 30 ? parsedRadius : 250;
  let enabled = settings[keys.enabled] === "1" && lat != null && lng != null;

  // Si no hay configuración nueva para Mar del Plata, usar la vieja.
  if (
    location === "Mar del Plata" &&
    settings[keys.lat] == null &&
    settings[keys.lng] == null &&
    settings.geo_lat != null
  ) {
    const fallback = fallbackMarDelPlata(settings);
    lat = fallback.lat;
    lng = fallback.lng;
    radius = fallback.radius;
    enabled = fallback.enabled && lat != null && lng != null;
  }

  return { enabled, lat, lng, radius };
}

export function addressFromSettings(settings, location = "Mar del Plata") {
  const keys = keysFor(location);
  if (settings[keys.address] != null) return settings[keys.address];
  if (location === "Mar del Plata") return settings.geo_address || "";
  return "";
}
