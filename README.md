# Teclea.io

Escuela interactiva de mecanografía en español pensada para teclado físico de computador: curso guiado de 18 clases con manos sobre tu teclado, test de velocidad y duelos 1v1 en tiempo real.

**Demo en vivo:** https://teclea-io.vercel.app

![Vista principal de Teclea.io](docs/preview.png)

### Práctica guiada con manos y gráfica de PPM

![Práctica guiada en Teclea.io](docs/practice-demo.gif)

### Duelo 1v1 en vivo

![Duelo 1v1 en Teclea.io](docs/duel-demo.gif)

## Qué incluye

- **Demo inmediata sin registro:** prueba interactiva de 10 segundos en portada y modo invitado con guardado local (migra automáticamente al crear una cuenta).
- **Aprender (18 clases en 7 unidades):** progresión desde fila guía (`ASDF · JKLÑ`) hasta párrafos completos con tildes, puntuación, mayúsculas y números. Incluye manos vectoriales superpuestas, feedback de acierto/error, sonido opcional y gráfica SVG de PPM al finalizar cada clase.
- **Test de Velocidad:** modos `15 s`, `30 s`, `60 s`, `25` y `50` palabras en español fluido, tildes/signos o código (`JS`/`Python`), con marcas personales y gráfica de PPM.
- **Duelo 1v1 Online:** salas privadas por código de 6 caracteres o enlace (`?sala=CODIGO`), cuenta atrás sincronizada y avance validado en servidor.
- **Ajustes y accesibilidad:** teclado auto-detectado (ajustable en *Ajustes → Mi teclado* con 9 mapas, geometría ISO/ANSI, capas `Shift`/`AltGr` y calibración), tema oscuro automático (`prefers-color-scheme` + interruptor), opción de menos movimiento, contraste WCAG AA y pantalla amable en móvil con demo táctil y botón para copiar el enlace.

## Stack y estructura

Cero dependencias de producción sobre **Node.js 22+**, desplegado en **Vercel + Turso**:

- `web/`: interfaz modular en JavaScript ES (`app.js`, `auth.js`, `lessons.js`, `keyboard-ui.js`, `speed.js`, `online.js`, `progress.js`, `mobile-notice.js`, `dom.js`, `metrics.js`, `keyboards.js`), hojas de estilo separadas (`web/styles/`: base común en `tokens.css`, `base.css`, `components.css`, `pages.css` y vistas por pantalla en `home.css`, `lessons.css`, `speed.css`, `duel.css`, `progress.css`, `settings.css`, `mobile.css` con 3 breakpoints: `1024px`, `768px`, `560px`), tipografías autoalojadas en `web/fonts/` (`Inter Variable` y `JetBrains Mono Variable`, SIL OFL 1.1) y `hands.svg`.
- `cloud/`: API (`api.mjs`), criptografía (`security.mjs`), reglas de duelos (`race.mjs`), adaptador Turso/`node:sqlite` (`db-adapter.mjs`) y entrada Vercel (`vercel-entry.mjs`).
- `api/teclea.mjs`: función serverless de Vercel.
- `drizzle/`: migraciones SQL aplicadas automáticamente al iniciar la base de datos.
- `tests/`: pruebas end-to-end con Playwright (`tests/e2e.spec.mjs`).
- `docs/`: documentación técnica ([API](docs/API.md), [Seguridad](docs/SEGURIDAD.md), [Pruebas](docs/PRUEBAS.md), [Catálogo](docs/CATALOGO.md), [Despliegue](docs/DESPLIEGUE.md), [Fuentes](docs/FUENTES.md), [Hoja de ruta](docs/ROADMAP.md), [Historial](docs/SESIONES.md)).

## Cómo correrlo en local

Requisitos: **Node.js 22.13+** y `npm`.

```sh
npm ci
npm run dev
```

Abre `http://127.0.0.1:8766`. Sin variables de Turso definidas, crea y usa automáticamente una base local en `data/teclea-local.sqlite`. Para producción en Vercel, configura `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` (ver [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md)).

## Cómo se probó

```sh
npm run lint
npm test
npm run build
npm run test:e2e
```

- **Lint (`eslint`):** valida `api/`, `cloud/`, `web/`, `scripts/`, `tests/` y `playwright.config.mjs`.
- **Tests unitarios y de API (`node:test`):** 17 pruebas cubriendo funciones puras (WPM, precisión, desbloqueo de lecciones, escape XSS, gráfica SVG), autenticación (`8–128` caracteres, cookies seguras, CSRF/Origin, rate limiting), recuperación/cambio/borrado de cuenta con contraseña, duelos 1v1 (capacidad 2, secuencia, typos, abandono, timeout, límites de polling y purga de salas), fuentes `woff2` y cabeceras HTTP en todas las respuestas.
- **Tests end-to-end (`playwright`):** flujo completo contra el servidor local en navegador real — verificación de fuentes autoalojadas, validación de contraseña, registro con código de recuperación, cambio de tema oscuro, completar Clase 1 con gráfica de PPM, duelo 1v1 sincronizado entre dos contextos de navegador independientes, pantalla móvil táctil (`390×844`) con enlace `?sala=CODIGO` y contraste WCAG AA medido en 5 elementos clave en tema claro y oscuro (tabla completa en [docs/PRUEBAS.md](docs/PRUEBAS.md)).
- **Build (`scripts/verify-build.mjs`):** verifica assets mapeados, que cada hoja de `web/styles/` se cargue desde `web/index.html` sin `@import`, lecciones JSON, migraciones SQL y sintaxis de todos los módulos.
- **CI (`.github/workflows/ci.yml`):** job `verify` (lint, test, build) en cada push/PR y job `e2e` (Playwright con navegadores cacheados) en PR hacia `main` y push a `main`; sube el reporte de Playwright como artifact si falla.

## Decisiones técnicas

- **JS nativo sin framework y tipografías locales:** en mecanografía importa minimizar la latencia entre pulsación y respuesta visual/sonora. Usar módulos ES directos, CSS modular con variables de diseño, fuentes `.woff2` autoalojadas (`font-src 'self'`) y una función única de renderizado con escape obligatorio (`renderHtml` en `web/dom.js`) evita bundles pesados y mantiene una CSP estricta sin CDNs externos.
- **`scrypt` para contraseñas:** utiliza `node:crypto` nativo (`N=16384`, `r=8`, `p=5`, sal de 128 bits, perfil OWASP de 16 MiB) para mantener resistencia a fuerza bruta dentro del presupuesto de memoria de funciones serverless, junto con sesiones opacas (solo digest SHA-256 en BD) y CSRF por sesión.
- **Polling HTTP en duelos 1v1:** el cliente agrupa pulsaciones cada ~150 ms y consulta el estado cada ~1 s, mientras el servidor valida secuencia, reloj de salida y ganador. Evita operar infraestructura dedicada de WebSockets en serverless y se protege con límites de frecuencia por sala y limpieza automática de salas vencidas para controlar el uso de Turso.

## Cómo lo construí

La implementación se hizo con asistentes de IA; las instrucciones de trabajo que reciben están en [AGENTS.md](AGENTS.md) y [docs/ANTIGRAVITY.md](docs/ANTIGRAVITY.md).

- Yo defino el alcance del producto y las decisiones de arquitectura (un solo despliegue en Vercel + Turso, sin frameworks pesados ni dependencias de producción). <!-- REVISAR: el historial de git no registra quién tomó cada decisión; confírmalo tú. -->
- Los asistentes de IA implementan el código, las pruebas y la documentación siguiendo esas instrucciones.
- Exijo que lint, pruebas unitarias/API, build y pruebas end-to-end pasen antes de publicar; el CI de GitHub Actions lo hace cumplir en `main`. <!-- REVISAR: el CI solo existe desde la limpieza de diciembre de 2026; los commits anteriores no pasaron por él. -->

## Qué aprendí

- **`scrypt` en serverless:** el costo de memoria (`128 · N · r`) es el límite real; con `N=16384, r=8` son 16 MiB por hash, que cabe en una función de Vercel, mientras que subir `N` agota memoria antes que CPU.
- **Polling vs WebSockets en Vercel:** las funciones serverless no mantienen conexiones abiertas, así que un duelo en tiempo real se resuelve mejor con polling corto + validación en servidor, pagando el costo con límites de frecuencia y purga de salas para no saturar la base.
- **CSP estricta con fuentes locales:** `default-src 'self'` bloquea Google Fonts; autoalojar `woff2` exige añadir `font-src 'self'`, servirlas como binario (no como texto UTF-8) y precargarlas para evitar el salto tipográfico.
- **E2E con dos navegadores:** dos `browser.newContext()` aislados simulan dos jugadores reales con cookies separadas; la clave fue esperar el estado del servidor (fin de la cuenta atrás) en vez de usar `sleep`, y aislar la base SQLite por corrida.
- **Contraste medido, no estimado:** calcular la luminancia relativa en el navegador mostró que placeholders con `opacity`, bordes de inputs y texto verde en modo oscuro estaban bajo AA aunque “se veían bien”.

## Límites honestos

- **Sin ranking global:** el WPM y la precisión de *Aprender* y *Velocidad* son reportados por el navegador; se muestran estrictamente como marcas personales, no como ranking competitivo ni certificación antifraude.
- **Catálogo orientativo:** incluye 9 distribuciones base, geometrías ISO/ANSI y calibración manual, pero no cubre todos los modelos de notebooks ni incluye fotografías licenciadas de hardware todavía.
- **Sin correo transaccional:** las cuentas no piden email; la recuperación actual funciona con código de respaldo de un solo uso (el diseño por correo queda documentado en [docs/ROADMAP.md](docs/ROADMAP.md)).
- **Uso en móvil:** la práctica real está pensada para teclado físico; en pantallas táctiles se muestra una presentación amable con demo táctil y opción para copiar el enlace hacia un computador.

## Licencia

Código fuente: MIT © 2026 Matías Vigneau — ver [LICENSE](LICENSE).
Tipografías autoalojadas (`Inter Variable` y `JetBrains Mono Variable`): SIL Open Font License 1.1 — ver [web/fonts/OFL.txt](web/fonts/OFL.txt).
