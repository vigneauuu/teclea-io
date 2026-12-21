# Continúa Teclea.io desde aquí

## Dirección vigente

Teclea.io es un tutor interactivo de mecanografía en español con curso de 18 clases, manos vectoriales sobre el teclado, test de velocidad, duelos 1v1 en tiempo real y calibración visual de teclados.

El servicio web está publicado en **Vercel** (`https://teclea-io.vercel.app`) con base de datos **Turso Cloud**; el repositorio en GitHub es **`vigneauuu/teclea-io`** bajo licencia MIT (`LICENSE`). No comprar dominio ni contratar planes de pago sin precio y autorización concretos.

## Arquitectura y ejecución

Despliegue único **Vercel + Turso** sin frameworks pesados en runtime:

- `web/`: UI modular ligera (ES modules + CSS en `web/styles/`: `tokens`, `base`, `components`, `pages` compartido y una hoja por pantalla cargada desde `index.html` sin `@import`; 3 breakpoints; fuentes `woff2` con `OFL.txt` en `web/fonts/` + `hands.svg`), tema claro/oscuro y modo de menos movimiento. Cambios de color van en `tokens.css` y deben mantener la tabla AA de `docs/PRUEBAS.md`.
- `api/teclea.mjs` y `cloud/vercel-entry.mjs`: entrypoint serverless y servidor de assets estáticos con CSP estricta (`font-src 'self'`).
- `cloud/api.mjs`, `cloud/security.mjs`, `cloud/race.mjs`, `cloud/db-adapter.mjs`: API, seguridad (`scrypt` + sesiones + CSRF + recuperación), duelos 1v1 y adaptador Turso / `node:sqlite`.
- `drizzle/`: migraciones SQL aplicadas automáticamente al iniciar la base de datos.
- `web/mobile-notice.js` muestra la guía táctil sin frase ni cursor. Mantener el código de sala arriba y el acceso a la práctica para quienes conectan un teclado. La guía tiene sus propias manos en línea. Reservar `hands.svg` para la práctica y usar `openInitialView` al pasar al teclado físico para respetar las invitaciones pendientes.
- `tests/e2e.spec.mjs`: pruebas end-to-end con Playwright contra el servidor local.

Requiere Node.js 22.13+:

```sh
npm ci
npm run lint
npm test
npm run build
npm run test:e2e
npm run dev
```

En local usa `data/teclea-local.sqlite` (ignorado por Git). En producción (Vercel) usa `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`.

En las pruebas de contraste, revisar también los estados de foco, espera, tecla activa y puntero sobre botones. Evitar opacidad en contenedores que incluyan texto.

## Seguridad y límites

- `scrypt` (`N=16384`, `r=8`, `p=5`), sal aleatoria y hash versionado.
- Tokens de sesión opacos de 256 bits (solo digest SHA-256 en BD), cookie `HttpOnly; SameSite=Lax; Secure` en HTTPS y token CSRF en mutaciones.
- Rate limiting persistente en base de datos para autenticación, creación/unión y polling de salas.
- Los duelos validan eventos ordenados, caracteres y ritmo imposible; no se presentan como ranking competitivo antifraude. El progreso en Aprender y Velocidad son marcas personales del usuario.
- El polling del rival es ~1 s y los envíos de pulsaciones se agrupan ~150 ms.

Al documentar las pruebas, distinguir las que se ejecutaron localmente de las que están configuradas en CI. Una búsqueda por cadenas en Git tiene un alcance limitado.

## Contexto del producto

Ver `docs/PRODUCTO.md`, `docs/ROADMAP.md`, `docs/CATALOGO.md`, `docs/DECISIONES.md`, `docs/SEGURIDAD.md`, `docs/DESPLIEGUE.md` y `docs/SESIONES.md`.
