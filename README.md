# Transportes Tarrés — Sitio de presentación

Sitio web sin frameworks ni build para **Transportes Tarrés** (Mar del Plata).
Estética editorial limpia sobre papel cálido: tipografía serif, mucho aire y el rojo de
la marca como único acento. El camión y la operación real son los protagonistas.

Además del sitio público, el proyecto incluye un **portal de empleado** para fichar
entrada y salida y un **panel de gestión** para el administrador, con persistencia en
Cloudflare D1 (ver [Control de asistencia](#control-de-asistencia-portal-de-empleado)).

---

## Cómo verlo

Desde la carpeta del proyecto, con cualquier servidor estático:

```bash
npx serve .
```

También se puede abrir `index.html` directamente, aunque un servidor local reproduce
el video y las fuentes con más fidelidad.

### Deploy

Es un sitio sin build. Preparado para **Cloudflare Pages desde Git**.

#### Cloudflare Pages (recomendado)

1. En Cloudflare → **Workers & Pages → Create → Pages → Connect to Git**.
2. Elegí el repositorio `FedericoFantacone/transportetarres`.
3. Configuración del build:
   - **Framework preset:** None
   - **Build command:** *(vacío)*
   - **Build output directory:** `/`
4. Deploy. Cada `git push` a `main` publica una versión nueva.

También se puede publicar desde la terminal con `npx wrangler pages deploy .`
(la configuración está en `wrangler.toml`).

> **Límite de Cloudflare Pages:** 25 MiB por archivo. El video del hero está
> comprimido a ~21 MB (1920×1080, H.264) para quedar dentro del límite. Si se
> reemplaza por uno más pesado, hay que comprimirlo o alojarlo en R2/Stream.

El sitio también funciona en Netlify, Vercel (framework: Other) o cualquier
hosting tradicional con soporte HTML/CSS/JS. Para el portal de empleado sí hacen
falta Cloudflare Pages Functions y D1; sin ese binding `/portal` y `/admin` muestran
un aviso de configuración pendiente.

---

## Estructura

```
.
├── index.html
├── 404.html
├── _headers            # headers y caché de Cloudflare Pages
├── _routes.json        # Pages Functions solo en /api/*
├── wrangler.toml       # config de Cloudflare Pages (+ binding D1)
├── schema.sql          # esquema de la base de asistencia
├── robots.txt
├── sitemap.xml
├── portal/
│   └── index.html      # portal del empleado (fichaje)
├── admin/
│   └── index.html      # panel de gestión
├── functions/
│   ├── _lib/           # http, auth, fechas, asistencia, geocerca
│   └── api/            # auth, time y endpoints de administración
├── scripts/
│   └── crear-admin.mjs # genera el SQL del usuario administrador
├── assets/
│   ├── css/
│   │   ├── style.css
│   │   └── app.css     # estilos del portal y del panel
│   ├── js/
│   │   ├── main.js
│   │   ├── portal.js
│   │   └── admin.js
│   ├── fonts/
│   │   ├── fraunces-var.woff2
│   │   ├── fraunces-italic.woff2
│   │   └── manrope-var.woff2
│   ├── img/
│   │   ├── logo-mark.svg
│   │   ├── favicon.svg
│   │   ├── hero-poster.jpg
│   │   ├── road-poster.jpg
│   │   ├── flota-*.jpg
│   │   └── operacion-*.jpg
│   └── video/
│       ├── hero-wide.mp4      (1920×1080 · hero)
│       └── road-wide.mp4      (1920×1080 · quiebre)
└── README.md
```

---

## Secciones

1. **Hero** — video Full HD, claim, corredor BSAS-MDQ y datos de la empresa.
2. **Ticker** — servicios en movimiento continuo.
3. **Nosotros** — historia, foto de flota y datos verificados.
4. **Servicios** — cargas generales, completas, distribución y logística.
5. **Flota** — grilla editorial con las cuatro unidades, sin scroll fijado
   ni bloqueo del desplazamiento de la página.
6. **Cómo trabajamos** — proceso en cuatro pasos y fotos de la operación.
7. **Quiebre visual** — frase de marca sobre video del corredor al atardecer.
8. **Cobertura** — corredor atlántico con mapa esquemático animado.
9. **Contacto** — teléfono, dirección, horario y formulario de cotización.
10. **Footer** — navegación, datos y canales.

---

## Datos de la empresa usados en el sitio

- **Razón social:** Transportes Tarrés S.R.L. / Tarrés – Extrasa S.A.
- **Inicio de actividad:** 1979
- **Dirección:** Belgrano 4766, B7600GMR, Mar del Plata, Buenos Aires
- **Teléfono:** +54 223 346-6022
- **Horario:** lunes a viernes de 7:00 a 14:00
- **Corredor:** Buenos Aires · Mar del Plata
- **Facebook:** https://www.facebook.com/transportes.tarres
- **Google:** 4,1 ★ con 48 opiniones (dato al momento del desarrollo)

> No se inventaron email ni WhatsApp oficiales. Los canales que faltan quedan
> presentados como “próximamente”.

---

## Videos

Los dos clips entregados por el cliente fueron procesados localmente:

- Se removió la marca de agua de origen con una reconstrucción suave del fondo,
  fotograma por fotograma.
- Se escalaron a **1920×1080 Full HD** con Lanczos, reducción de ruido, ajuste de
  contraste y saturación, viñeta y grano fino.
- Se exportaron en H.264 de alta calidad con `faststart` para reproducción inmediata.

| Archivo | Uso | Duración |
|---|---|---|
| `hero-wide.mp4` | fondo del hero | 13,8 s |
| `road-wide.mp4` | fondo del quiebre visual | 30 s |

El video del hero se reproduce automáticamente, en silencio y en loop. El del quiebre
solo se reproduce cuando entra en pantalla. Con `prefers-reduced-motion` activo no se
reproduce video y queda el poster.

---

## Fotografías

Las seis fotos originales del cliente fueron tratadas localmente con ffmpeg:
upscale Lanczos, reducción suave de ruido, ajuste de contraste/saturación y enfoque.
Se conservaron los logos y textos originales de cada unidad.

---

## Formulario y WhatsApp

Ambos son **presentacionales** en esta etapa:

- El formulario valida campos y muestra un mensaje de confirmación, pero no envía datos.
- El botón de WhatsApp abre un panel que explica que el canal está en preparación
  y deriva al teléfono o al formulario.

### Para activarlos más adelante

1. **Formulario por mail:** conectar el `<form data-quote-form>` a Formspree, Netlify Forms,
   Resend o un endpoint propio. El bloque a intervenir está en `assets/js/main.js`
   (sección “Formulario presentacional”).
2. **WhatsApp:** reemplazar el panel por un enlace `https://wa.me/<número>` con mensaje
   predefinido. El contenedor está al final de `index.html` (`div.wa`).

---

## Control de asistencia (portal de empleado)

Cada empleado ficha **desde su celular**: entra a `/portal` con su legajo y un PIN de
6 números, y toca "Fichar entrada" o "Fichar salida". El administrador entra a `/admin`
con usuario y contraseña propios y ve el día en curso, la asistencia mensual de cada
persona y puede exportar el mes a CSV.

**Cómo se llega:**

- Botón "Portal de empleado" en el header del sitio (desktop).
- Ítem "07 · Portal de empleado" en el menú móvil.
- Link en la columna Navegación del footer.
- Directo: `https://transportetarres.com.ar/portal/` (para el QR de la puerta).
- Administración: `https://transportetarres.com.ar/admin/`.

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
4. Entrar a `/admin`, cargar los empleados con su legajo, PIN y horario.
5. Ir a **Configuración**, tocar "Usar mi ubicación actual" desde la puerta de
   Belgrano 4766 y activar la geocerca. Probarlo con un celular antes de avisar.

Para **cambiar la contraseña del administrador**, se vuelve a correr
`scripts/crear-admin.mjs` con la nueva clave y se aplica el `admin.sql` generado:
el `ON CONFLICT` actualiza el hash sin tocar el resto del sistema.

El mismo binding se puede declarar en `wrangler.toml` (bloque comentado) para
desarrollo local:

```bash
npx wrangler pages dev . --d1=DB=tarres-asistencia
```

### Modelo de datos

La tabla central es `time_entries`: **cada fichaje es una fila nueva y nunca se
sobrescribe**. Las correcciones agregan filas `source = 'manual'` y las anulaciones
marcan `voided_at`. Los resúmenes diarios y mensuales se calculan desde los eventos,
así que siempre se pueden reconstruir. Las fechas se guardan en UTC y se muestran en
hora de Argentina (UTC-3, sin horario de verano).

```
employees ─┬─ users            (rol admin | employee, PIN hasheado)
           ├─ schedules        (horario fijo por día de la semana)
           └─ time_entries     (append-only: in | out + ubicación + IP hasheada)

sessions      (cookie HttpOnly, 30 días empleado / 2 días admin)
audit_log     (quién hizo qué y cuándo)
settings      (geocerca y datos de la empresa)
```

### API

| Método y ruta | Quién | Para qué |
|---|---|---|
| `GET/POST/DELETE /api/auth` | todos | Sesión actual, login y logout. |
| `GET /api/time?month=YYYY-MM` | empleado | Su día y su mes. |
| `POST /api/time` | empleado | Fichar (`{ action: "in" \| "out", latitude, longitude }`). |
| `GET /api/admin/overview` | admin | Estado del día. |
| `GET/POST /api/admin/employees` | admin | Listado y alta. |
| `GET/PATCH/DELETE /api/admin/employees/:id` | admin | Editar, resetear PIN o dar de baja. |
| `GET/POST /api/admin/attendance` | admin | Mes de un empleado, alta y anulación de fichajes. |
| `GET /api/admin/export?month=YYYY-MM` | admin | CSV del mes. |
| `GET/PUT /api/admin/settings` | admin | Geocerca. |

### Criterios y límites

- Un admin puede cargar fichajes pasados, pero no futuros.
- Si alguien olvida la salida, el día queda "Salida pendiente" y se corrige desde el panel.
- La geocerca se apoya en el GPS del celular: es una validación razonable, no una prueba
  biométrica. Quien quiera falsearla puede hacerlo con apps de ubicación simulada.
- Este registro **complementa** el libro de sueldos; el formato final de liquidación
  conviene validarlo con el contador (Ley 20.744, Ley 11.544, Ley 25.326).
- Respaldo: exportar el CSV del mes y, para una copia completa, usar
  `npx wrangler d1 export tarres-asistencia --remote --output=respaldo.sql`.

---

## Notas técnicas

- Sin frameworks, sin dependencias, sin build.
- Tipografías locales: **Fraunces** (títulos) y **Manrope** (texto).
- Animaciones con `IntersectionObserver` y `requestAnimationFrame`.
- Soporte de `prefers-reduced-motion`.
- Metadatos Open Graph, favicon SVG y datos estructurados `MovingCompany`.
- Responsive verificado en 390, 768, 1024 y 1440 px sin scroll horizontal.
- Sin `scroll-jacking`: la página nunca se desplaza de forma artificial.
- El formulario y el panel de WhatsApp funcionan con JavaScript; sin JS, el sitio
  sigue siendo legible y muestra los posters de video.

---

## Ideas para una próxima etapa

- Email corporativo y envío real del formulario.
- Número de WhatsApp verificado y enlace directo.
- Integración con Google Maps embebido en la sección de cobertura.
- Fotos nuevas de flota y operación en alta resolución.
- Analítica (Plausible, Umami o Google Analytics).
- Dominio definitivo y certificado HTTPS.
