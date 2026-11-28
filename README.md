## Control de asistencia (portal de empleado)

**Cambio importante:** todos los usuarios ahora entran por `/portal`. Cuando se detecta que la cuenta es de administración, el sistema redirige automáticamente al panel de gestión. Así no hace falta gestionar dos URLs diferentes.

### ¿Cómo funciona el acceso?

| Tipo de cuenta | Ingresa con | Redirige a |
|---|---|---|
| **Empleado** | Legajo + PIN de 6 números | Portal completo (/portal) |
| **Administrador** | Usuario y contraseña propios | Panel de gestión (/admin) — apertura automática tras login |

### ¿Cómo se llega?

- Botón "Portal de empleado" en el header del sitio (desktop) y en el menú móvil.
- Ítem "07 · Portal de empleado" en la navegación.
- Link en el footer.
- Directo: `https://transportetarres.com.ar/portal/` (para el QR de la puerta).
- Administración: `/admin` se abre solo si la cuenta es de admin; si no, queda en `/portal`.

### Qué hace el sistema

| Área | Detalle |
|---|---|
| Fichaje | Entrada y salida con hora del servidor (no del celular). |
| Geocerca | Opcional. Valida que el celular esté dentro del radio configurado. |
| Tardanzas | Compara la entrada con el horario fijo del empleado + tolerancia. |
| Resumen diario | Empareja entradas y salidas, calcula minutos trabajados. |
| Resumen mensual | Días trabajados, horas, tardanzas y ausencias por empleado. |
| Correcciones | El admin agrega fichajes manuales o anula los existentes. |
| Auditoría | Cada alta, baja, corrección o cambio de configuración queda registrado. |
| Exportación | CSV del mes, separado por `;` y con BOM para abrir en Excel. |
| Seguridad | Contraseñas con PBKDF2-SHA256, cookie HttpOnly, bloqueo tras 5 intentos. |

### Puesta en marcha (una sola vez)

Requisitos: cuenta de Cloudflare y Node 18 o superior.

```bash
# 1. Crear la base D1
npx wrangler d1 create tarres-asistencia

# 2. Crear las tablas
npx wrangler d1 execute tarres-asistencia --remote --file=schema.sql

# 3. Generar el usuario administrador (mínimo 12 caracteres de contraseña)
node scripts/crear-admin.mjs jefe "UnaClaveLargaSegura2026"
npx wrangler d1 execute tarres-asistencia --remote --file=admin.sql
rm admin.sql          # contiene el hash: no se versiona
```

Después, en el panel de Cloudflare:

1. **Pages → transportetarres → Settings → Functions → D1 database bindings**.
2. Agregar el binding: variable `DB`, base `tarres-asistencia`.
3. Volver a desplegar (`git push` o *Retry deployment*).
4. Entrar a `/portal/` e iniciar sesión.

### Flujo de login

1. Entrás a `/portal/` (o al QR de la puerta).
2. Si la cuenta es de empleado: ingresás legajo + PIN → entra al portal.
3. Si la cuenta es de administración: ingresás usuario y contraseña → **se abre automáticamente el panel de gestión**.
4. Si no tenés perfil definido, te avisa y pedís al admin que te asocie.

### Modelo de datos (resumen)

```
employees ─┬─ users            (rol admin | employee, PIN hasheado)
           └─ time_entries   (append-only: in | out + ubicación + IP hasheada)
```

### API (misma que antes)

| Método y ruta | Quién | Para qué |
|---|---|---|
| `POST /api/auth` | todos | Login. Devuelve `{ role: 'admin' | 'employee' }`. |
| `GET /api/time?month=YYYY-MM` | empleado | Su día y su mes. |
| `POST /api/time` | empleado | Fichar (`{ action: "in" | "out", ... }`). |
| `GET /api/admin/overview` | admin | Estado del día. |
| `GET/POST /api/admin/employees` | admin | Listado y alta. |
| `GET/PATCH/DELETE /api/admin/employees/:id` | admin | Editar, PIN o dar de baja. |
| `GET/POST /api/admin/attendance` | admin | Mes de un empleado, alta y anulación. |
| `GET /api/admin/export?month=YYYY-MM` | admin | CSV del mes. |
| `GET/PUT /api/admin/settings` | admin | Geocerca. |

### Para cambiar la contraseña del administrador

Se vuelve a correr `scripts/crear-admin.mjs` con la nueva clave y se aplica el `admin.sql` generado: el `ON CONFLICT` actualiza el hash sin tocar el resto del sistema.