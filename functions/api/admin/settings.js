import { apiError, json, readJson, requireDb, sameOrigin } from "../../_lib/http.js";
import { audit, requireUser } from "../../_lib/auth.js";
import { geofenceFromSettings, getSettings, isFiniteNumber } from "../../_lib/geo.js";

export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;
  const settings = await getSettings(context.env);
  return json({
    geofence: geofenceFromSettings(settings),
    companyName: settings.company_name || "Transportes Tarrés",
  });
}

export async function onRequestPut(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  if (!sameOrigin(context.request)) return apiError(403, "Origen inválido.");
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;

  const body = await readJson(context.request);
  const lat = body?.lat === "" || body?.lat == null ? null : Number(body.lat);
  const lng = body?.lng === "" || body?.lng == null ? null : Number(body.lng);
  const radius = Number(body?.radius);
  const enabled = body?.enabled ? "1" : "0";

  if (enabled === "1" && (!isFiniteNumber(lat) || !isFiniteNumber(lng))) {
    return apiError(400, "Configurá la ubicación de la empresa antes de activar la geocerca.");
  }
  if (lat != null && (!isFiniteNumber(lat) || lat < -90 || lat > 90)) {
    return apiError(400, "Coordenadas inválidas.");
  }
  if (lng != null && (!isFiniteNumber(lng) || lng < -180 || lng > 180)) {
    return apiError(400, "Coordenadas inválidas.");
  }
  if (!Number.isFinite(radius) || radius < 30 || radius > 5000) {
    return apiError(400, "El radio debe estar entre 30 y 5000 metros.");
  }

  const upsert = (key, value) =>
    context.env.DB.prepare(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
      .bind(key, String(value));

  await context.env.DB.batch([
    upsert("geo_enabled", enabled),
    upsert("geo_lat", isFiniteNumber(lat) ? lat.toFixed(7) : ""),
    upsert("geo_lng", isFiniteNumber(lng) ? lng.toFixed(7) : ""),    upsert("geo_radius_m", Math.round(radius)),
  ]);

  await audit(context.env, session, "settings.update", "settings", "geofence", {
    enabled,
    lat,
    lng,
    radius,
  });

  return json({ ok: true });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "PUT") return onRequestPut(context);
  return apiError(405, "Método no permitido.");
}
