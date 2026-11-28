# Transportes Tarrés — Sitio de presentación

Sitio web estático, sin dependencias ni build, para **Transportes Tarrés** (Mar del Plata).
Estética editorial limpia sobre papel cálido: tipografía serif, mucho aire y el rojo de
la marca como único acento. El camión y la operación real son los protagonistas.

---

## Cómo verlo

Desde la carpeta del proyecto, con cualquier servidor estático:

```bash
npx serve .
```

También se puede abrir `index.html` directamente, aunque un servidor local reproduce
el video y las fuentes con más fidelidad.

### Deploy

Es un sitio 100 % estático, sin build. Preparado para **Cloudflare Pages desde Git**.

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
hosting tradicional con soporte HTML/CSS/JS. No requiere variables de entorno
ni backend.

---

## Estructura

```
.
├── index.html
├── 404.html
├── _headers            # headers y caché de Cloudflare Pages
├── wrangler.toml       # config de Cloudflare Pages
├── robots.txt
├── sitemap.xml
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── main.js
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
├── fixmap.py
├── fixmap2.py
└── README.md
```

---

## Secciones

1. **Hero** — video Full HD, claim, corredor BSAS-TND-MDQ y datos de la empresa.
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
- **Corredor:** Buenos Aires · Tandil · Mar del Plata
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
