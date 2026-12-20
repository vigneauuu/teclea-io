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

- `web/`: interfaz modular en JavaScript ES (`app.js`, `auth.js`, `lessons.js`, `keyboard-ui.js`, `speed.js`, `online.js`, `progress.js`, `mobile-notice.js`, `dom.js`, `metrics.js`, `keyboards.js`) + `style.css` + `hands.svg`.
- `cloud/`: API (`api.mjs`), criptografía (`security.mjs`), reglas de duelos (`race.mjs`), adaptador Turso/`node:sqlite` (`db-adapter.mjs`) y entrada Vercel (`vercel-entry.mjs`).
- `api/teclea.mjs`: función serverless de Vercel.
- `drizzle/`: migraciones SQL aplicadas automáticamente al iniciar la base de datos.
- `docs/`: documentación técnica ([API](docs/API.md), [Seguridad](docs/SEGURIDAD.md), [Catálogo](docs/CATALOGO.md), [Despliegue](docs/DESPLIEGUE.md), [Hoja de ruta](docs/ROADMAP.md), [Historial](docs/SESIONES.md)).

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
```

- **Lint (`eslint`):** valida `api/`, `cloud/`, `web/` y `scripts/`.
- **Tests (`node:test`):** 17 pruebas cubriendo funciones puras (WPM, precisión, desbloqueo de lecciones, escape XSS, gráfica SVG), autenticación (`8–128` caracteres, cookies seguras, CSRF/Origin, rate limiting), recuperación/cambio/borrado de cuenta con contraseña, duelos 1v1 (capacidad 2, secuencia, typos, abandono, timeout, límites de polling y purga de salas) y cabeceras HTTP en todas las respuestas.
- **Build (`scripts/verify-build.mjs`):** verifica assets mapeados, lecciones JSON, migraciones SQL y sintaxis de todos los módulos.
- **CI:** automatizado en `.github/workflows/ci.yml`.
- **Navegador:** verificado en escritorio (`1280×800`) y móvil táctil (`390×844`), incluyendo `?sala=CODIGO` y contraste claro/oscuro.

## Decisiones técnicas

- **JS nativo sin framework:** en mecanografía importa minimizar la latencia entre pulsación y respuesta visual/sonora. Usar módulos ES directos, CSS con variables de diseño y una función única de renderizado con escape obligatorio (`renderHtml` en `web/dom.js`) evita bundles pesados y simplifica el mantenimiento bajo una CSP estricta (`script-src 'self'; style-src 'self'`).
- **`scrypt` para contraseñas:** utiliza `node:crypto` nativo (`N=16384`, `r=8`, `p=5`, sal de 128 bits, perfil OWASP de 16 MiB) para mantener resistencia a fuerza bruta dentro del presupuesto de memoria de funciones serverless, junto con sesiones opacas (solo digest SHA-256 en BD) y CSRF por sesión.
- **Polling HTTP en duelos 1v1:** el cliente agrupa pulsaciones cada ~150 ms y consulta el estado cada ~1 s, mientras el servidor valida secuencia, reloj de salida y ganador. Evita operar infraestructura dedicada de WebSockets en serverless y se protege con límites de frecuencia por sala y limpieza automática de salas vencidas para controlar el uso de Turso.

## Límites honestos

- **Sin ranking global:** el WPM y la precisión de *Aprender* y *Velocidad* son reportados por el navegador; se muestran estrictamente como marcas personales, no como ranking competitivo ni certificación antifraude.
- **Catálogo orientativo:** incluye 9 distribuciones base, geometrías ISO/ANSI y calibración manual, pero no cubre todos los modelos de notebooks ni incluye fotografías licenciadas de hardware todavía.
- **Sin correo transaccional:** las cuentas no piden email; la recuperación actual funciona con código de respaldo de un solo uso (el diseño por correo queda documentado en [docs/ROADMAP.md](docs/ROADMAP.md)).
- **Uso en móvil:** la práctica real está pensada para teclado físico; en pantallas táctiles se muestra una presentación amable con demo táctil y opción para copiar el enlace hacia un computador.

## Licencia

MIT © 2026 Matías Vigneau — ver [LICENSE](LICENSE).
