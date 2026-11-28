#!/usr/bin/env node
/**
 * Genera el SQL para crear (o resetear) la cuenta del administrador.
 *
 * Uso:
 *   node scripts/crear-admin.mjs <usuario> <contraseña>
 *
 * Ejemplo:
 *   node scripts/crear-admin.mjs jefe "UnaClaveLargaSegura2026"
 *
 * El resultado se escribe en admin.sql. Luego se aplica en Cloudflare con:
 *   npx wrangler d1 execute tarres-asistencia --remote --file=admin.sql
 *
 * La contraseña no se guarda en el repositorio: solo su hash PBKDF2-SHA256.
 */

import { pbkdf2Sync, randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ITERATIONS = 120000;
const KEY_LENGTH = 32;

function b64url(buffer) {
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, "sha256");
  return `pbkdf2$${ITERATIONS}$${b64url(salt)}$${b64url(hash)}`;
}

const [username, password] = process.argv.slice(2);

if (!username || !password) {
  console.error('Uso: node scripts/crear-admin.mjs <usuario> "<contraseña>"');
  process.exit(1);
}

if (password.length < 12) {
  console.error("La contraseña del administrador debe tener al menos 12 caracteres.");
  process.exit(1);
}

const safeUser = username.trim().replace(/'/g, "''");
const hash = hashPassword(password);
const now = new Date().toISOString();

const sql = `-- Generado por scripts/crear-admin.mjs
-- Aplicar con: npx wrangler d1 execute tarres-asistencia --remote --file=admin.sql
INSERT INTO users (employee_id, username, password_hash, role, failed_attempts, created_at)
VALUES (NULL, '${safeUser}', '${hash}', 'admin', 0, '${now}')
ON CONFLICT(username) DO UPDATE SET
  password_hash = excluded.password_hash,
  role = 'admin',
  failed_attempts = 0,
  locked_until = NULL;
`;

const target = resolve(process.cwd(), "admin.sql");
writeFileSync(target, sql, "utf8");
console.log(`Listo: ${target}`);
console.log(`Usuario administrador: ${safeUser}`);
console.log("Aplicalo en Cloudflare con:");
console.log("  npx wrangler d1 execute tarres-asistencia --remote --file=admin.sql");
console.log("Después borrá admin.sql (contiene el hash de la contraseña).");
