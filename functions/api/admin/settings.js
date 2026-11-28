import { apiError, json, requireDb } from "../../_lib/http.js";
import { requireUser } from "../../_lib/auth.js";

export async function onRequestGet(context) {
  const missing = requireDb(context.env);
  if (missing) return missing;
  const session = await requireUser(context, ["admin"]);
  if (session instanceof Response) return session;
  return json({ companyName: "Transportes Tarrés" });
}

export async function onRequestPut(context) {
  return apiError(404, "Configuración no disponible.");
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "PUT") return onRequestPut(context);
  return apiError(405, "Método no permitido.");
}
