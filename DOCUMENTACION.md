# Documentación – Transportes Tarrés (Sitio y Sistema de Asistencia)

> Documento de referencia del funcionamiento del sitio web y del sistema de control de asistencia.  
> Última actualización: 30 de noviembre de 2026.

---

## 1. Resumen del proyecto

Sitio web de **Transportes Tarrés** (cargas generales y completas, Mar del Plata ↔ Buenos Aires) con un sistema integrado de **control de asistencia de empleados** ("Portal de empresa"). Todo corre sobre **Cloudflare Pages + Pages Functions + D1** (SQLite en el borde), sin servidor tradicional.

URL de producción: `https://transportetarres.pages.dev/`  
Repositorio: `https://github.com/FedericoFantacone/transportetarres` (rama `main`)

---

## 2. Sitio público (`/`)

Página de marketing con:

- **Hero** con video de camión (loop, sin flash al cargar) y tarjeta de ruta Mar del Plata ↔ Buenos Aires.
- Secciones: Nosotros, Servicios, Flota, Cobertura, Cómo trabajamos, Cotización, Contacto.
- **Formulario de cotización** que envía un mail a `federicofantacone1@gmail.com` (FormSubmit). Campos: nombre, teléfono, **email (obligatorio)**, mensaje. El cliente recibe confirmación "Tu consulta fue enviada".
- **Botón flotante de WhatsApp** (se mantiene) para contacto directo.
- **Botón "Portal de empresa"** en el header (destacado, estilo pill); en mobile queda como ícono compacto siempre visible.
- **Modo oscuro** (toggle único, persistente, sigue al sistema si no se eligió). Fondo negro/gris neutro.
- **Responsive** mobile-first.
- Menú móvil con acceso rápido al portal.

---

## 3. Portal de empresa (`/portal/`) – Empleado

### 3.1 Login
- URL: `/portal/`.
- Credenciales: **legajo + PIN de 6 números** (por defecto `123456` para empleados de prueba).
- Un solo login para todo el sistema; los empleados aterrizan aquí automáticamente.
- No se muestran mensajes de bloqueo por intentos fallidos.

### 3.2 Fichaje (entrada / salida)
- Botón grande **"Fichar entrada"** / **"Fichar salida"**.
- Al fichar se valida la **geocerca** (GPS del empleado vs. geocerca de su ubicación). Si está fuera, se rechaza con mensaje claro.
- La ubicación GPS enviada al fichar **queda guardada** en la base de datos (coordenadas, precisión y distancia a la empresa), junto con la hora y el tipo de fichaje.
- Mensaje inferior: "Registrá tu llegada" / "Registrá tu salida".
- Muestra entrada, salida, horas trabajadas y estado del día.
- Si la jornada ya está completa, el botón queda deshabilitado y se puede registrar otra entrada ("Jornada completa").

### 3.3 Historial
- Calendario mensual con días trabajados, ausencias, tardanzas y francos.
- Totales del mes: días trabajados y horas totales.

### 3.4 Geocerca (lado empleado)
- El empleado no configura nada; solo se valida su ubicación al fichar.
- Si el empleado está de licencia, ve el badge **"Licencia"** y "Estás de licencia. Regresás el …".

### 3.5 Horario
- Cada empleado ve su horario fijo (por defecto 07:00 a 15:00, lunes a viernes, tolerancia 10 min).
- Si no tiene horario cargado, se usa el horario de la empresa por defecto.

---

## 4. Panel de administración (`/admin/`) – Jefe

### 4.1 Login
- URL: `/admin/`.
- Credenciales: **usuario `jefe` / contraseña `123456`**.
- Al ingresar con una cuenta admin, se redirige automáticamente a `/admin/`.

### 4.2 Pestaña "Hoy"
Tabla agrupada por ubicación (Buenos Aires / Mar del Plata) con columnas:
- Empleado (nombre + legajo + puesto)
- Horario
- Entrada (con badge de tardanza si corresponde)
- Salida
- Horas trabajadas
- Estado: **En curso** (verde), **Salida pendiente**, **Completa** (verde, amarillo si llegó tarde), **Sin fichar**, **Fuera de horario**, **Ausente** (rojo), **Licencia** (violeta), **Franco**.
- Acción "Ver mes".

Tarjetas de resumen: presentes, jornadas abiertas, llegadas tarde, ausentes.

Estados se adaptan al horario de cada empleado y a la hora actual:
- Dentro del horario y sin fichar → "Sin fichar".
- Fuera del horario → "Fuera de horario".
- Día terminado sin fichar → "Ausente" (rojo).
- Se actualiza automáticamente cada 60 segundos.

### 4.3 Pestaña "Empleados"
Tabla agrupada por ubicación con: nombre, puesto, ubicación, usuario, PIN, último ingreso, estado (Activo / Baja / Licencia con fecha de regreso). Acción "Editar".

Modal de edición:
- Datos personales (legajo, PIN, nombre, apellido, puesto, ubicación, teléfono).
- Horario fijo (días, entrada, salida, tolerancia).
- Estado: empleado activo (checkbox).
- **Licencia**: checkbox "De licencia" + fecha de regreso (opcional). Al destildar, se limpia la fecha.
- Dar de baja (desactiva al empleado y cierra sus sesiones).

Creación de empleados: legajo único, PIN de 6 números obligatorio, horario por defecto 07:00–15:00.

### 4.4 Pestaña "Asistencia"
- Selector de empleado y mes.
- Calendario mensual con días trabajados, ausencias, tardanzas, francos y licencias.
- Totales: días trabajados, horas, llegadas tarde, ausencias.
- Anulación de fichajes individuales.
- Cada fichaje muestra la **ubicación registrada**: enlace "Ver ubicación" en la tabla "Hoy" y detalle con mapa, precisión y distancia en el modal del día.
- La exportación CSV incluye columnas "Mapa entrada" y "Mapa salida" con el enlace a Google Maps.
- Fichaje manual (agregar entrada/salida a un empleado en una fecha/hora).
- Exportación a CSV.

### 4.5 Pestaña "Configuración"
- Geocerca por ubicación (Buenos Aires / Mar del Plata):
  - Dirección (geocodificación automática con Nominatim/OpenStreetMap).
  - Botón "Buscar" y "Usar mi ubicación actual".
  - Latitud, longitud, radio (metros), activar/desactivar.
  - Tabla resumen de ambas geocercas.
- El jefe configura la ubicación de la **empresa**, no la del empleado.

### 4.6 Licencias
- Marcar empleado "De licencia" con fecha de regreso opcional.
- Durante la licencia: no cuenta como ausencia, los días se marcan "Licencia" (violeta) en el calendario y en "Hoy".
- El día de regreso el empleado vuelve a figurar normal.
- Si la fecha de regreso ya pasó, la licencia se considera vencida automáticamente.

---

## 5. Funcionalidades transversales

### 5.1 Geocerca
- Una por ubicación (Buenos Aires + Mar del Plata), configurable por dirección (auto-geocode) o ubicación actual.
- Cada empleado se valida contra la geocerca de **su** ubicación.
- Al fichar fuera de la geocerca, se rechaza el fichaje (HTTP 403).
- Sin GPS o fuera de rango → error claro.

### 5.2 Modo oscuro
- Un solo toggle, persistente (localStorage), sigue al sistema si no se eligió.
- Fondo negro/gris neutro (`#121212` / `#1e1e1e`).
- Aplicado en todo el sitio y en el portal/admin.

### 5.3 Responsive
- Mobile-first. Tablas se convierten en tarjetas en pantallas ≤640 px.
- Menú móvil con acceso al portal.
- Botón de portal siempre visible en mobile (ícono compacto).

### 5.4 Caché
- Cache-busting por versión en CSS/JS (`?v=...`).
- `_headers` con no-store para portal/admin/api y must-revalidate para assets.

---

## 6. Tecnología y despliegue

- **Frontend**: HTML + CSS + JS vanilla (sin framework).
- **Backend**: Cloudflare Pages Functions (Workers) en `/functions`.
- **Base de datos**: Cloudflare D1 (SQLite) vinculada como `DB` → `tarres-asistencia`.
- **Geocodificación**: Nominatim (OpenStreetMap), sin API key.
- **Email**: FormSubmit (AJAX) a `federicofantacone1@gmail.com`.
- **Despliegue**: push a `main` → Cloudflare Pages despliega automáticamente (~90 s).
- **Comandos locales**: `npx wrangler pages dev . --port 8788` (no se ejecutan comandos de wrangler remotos; las migraciones SQL se aplican desde el SQL editor de Cloudflare).

---

## 7. Base de datos (tablas principales)

| Tabla | Descripción |
|-------|-------------|
| `employees` | Empleados (legajo, nombre, apellido, puesto, área, teléfono, ubicación, activo, on_leave, leave_until, created_at). |
| `users` | Usuarios de login (username, password, role admin/employee, employee_id, last_login_at). |
| `schedules` | Horarios por empleado y día de la semana (weekday, start_time, end_time, tolerance_minutes). |
| `time_entries` | Fichajes (in/out, fecha, hora, GPS, distancia, dentro de geocerca, anulado). |
| `sessions` | Sesiones activas. |
| `settings` | Configuración clave-valor (geocerca, licencias por empleado, etc.). |
| `audit_log` | Auditoría de acciones. |

---

## 8. Credenciales de prueba

| Rol | Usuario | Contraseña |
|-----|---------|------------|
| Jefe (admin) | `jefe` | `123456` |
| Empleado (ej.) | `001` … `010` | `123456` |

Empleados de prueba: 001–005 Buenos Aires, 006–010 Mar del Plata. Horario por defecto 07:00–15:00.

---

## 9. Migraciones SQL (aplicar desde el SQL editor de Cloudflare)

### Licencias (ya aplicada si se corrió)
```sql
ALTER TABLE employees ADD COLUMN on_leave INTEGER NOT NULL DEFAULT 0;
ALTER TABLE employees ADD COLUMN leave_until TEXT;
```
> Nota: la versión actual guarda las licencias en la tabla `settings`, por lo que estas columnas son opcionales.

### Borrar todos los fichajes
```sql
DELETE FROM time_entries;
DELETE FROM sessions;
DELETE FROM audit_log;
```

### Resetear contadores de IDs
```sql
DELETE FROM sqlite_sequence WHERE name IN ('time_entries', 'audit_log');
```

---

## 10. Archivos clave

| Archivo | Función |
|---------|---------|
| `index.html` | Sitio público. |
| `portal/index.html` + `assets/js/portal.js` | Portal del empleado. |
| `admin/index.html` + `assets/js/admin.js` | Panel de administración. |
| `assets/css/app.css` | Estilos del portal y admin. |
| `assets/css/style.css` | Estilos del sitio público. |
| `assets/js/theme.js` | Modo oscuro compartido. |
| `assets/js/main.js` | Formulario de cotización (mail) y hero. |
| `functions/api/auth.js` | Login/logout. |
| `functions/api/time.js` | Fichaje del empleado + historial. |
| `functions/api/admin/overview.js` | Vista "Hoy". |
| `functions/api/admin/employees.js` | Listado y creación de empleados. |
| `functions/api/admin/employees/[id].js` | Edición/baja de empleado. |
| `functions/api/admin/attendance.js` | Detalle mensual de asistencia. |
| `functions/api/admin/settings.js` | Configuración de geocercas. |
| `functions/_lib/geo.js` | Geocercas y geocodificación. |
| `functions/_lib/attendance.js` | Cálculo de jornadas y resúmenes. |
| `functions/_lib/employees.js` | Validación y vistas de empleados. |
| `functions/_lib/leave.js` | Licencias (settings). |
| `schema.sql` | Esquema de base de datos. |
| `_headers` | Reglas de caché. |
| `wrangler.toml` | Binding de D1. |
