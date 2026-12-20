# Decisiones técnicas · Teclea.io

## Frontend sin framework (`web/`)

- Módulos ES nativos y CSS sin paso de compilación ni bundle pesado.
- En un tutor de mecanografía la latencia entre pulsación y respuesta visual/sonora es crítica; actualizar directamente el DOM y el teclado visual mantiene el tiempo de respuesta inmediato y cero dependencias de terceros en el cliente.
- Todo el HTML dinámico pasa por una única función de renderizado con escape obligatorio (`renderHtml` + etiqueta `html\`...\`` en `web/dom.js`) bajo una `Content-Security-Policy` estricta (`script-src 'self'; style-src 'self'`).

## Backend ligero y persistencia (`api/`, `cloud/`, `drizzle/`)

- Despliegue único en **Vercel** (`api/teclea.mjs` -> `cloud/vercel-entry.mjs` -> `cloud/api.mjs`) con **Turso Cloud** (libSQL/SQLite vía HTTP pipeline) en producción y `node:sqlite` integrado en local/tests.
- Sin ORM pesado en runtime: consultas SQL parametrizadas y migraciones SQL versionadas en `drizzle/` aplicadas de forma incremental.

## Autenticación y seguridad (`cloud/security.mjs`)

- Contraseñas hasheadas con `scrypt` nativo de `node:crypto` (`N=16384`, `r=8`, `p=5`, sal aleatoria de 128 bits, salida de 64 bytes, formato versionado `scrypt-v1`), perfil OWASP de memoria controlada (16 MiB) compatible con entornos serverless.
- Sesiones opacas de 256 bits almacenadas únicamente como digest SHA-256 en base de datos, cookies `HttpOnly; SameSite=Lax; Secure` (en HTTPS) y token CSRF por sesión en todas las mutaciones.
- Validación uniforme de contraseñas (8–128 caracteres) en cliente y servidor. El borrado de cuenta exige confirmación del usuario y verificación de contraseña actual.

## Teclado visual y métricas

- `KeyboardEvent.code` identifica la posición física en el teclado; `KeyboardEvent.key` e `input` (normalizado NFC) evalúan el carácter real escrito.
- Separación explícita entre geometría física (`ISO`/`ANSI`), distribución del sistema y fichas orientativas de marca.
- Precisión = `100 * correctos / (correctos + errores)` y WPM = `(correctos / 5) / minutos`. Las métricas de Aprender y Test de Velocidad son reportadas por el navegador y se muestran únicamente como **marcas personales**, nunca como ranking global.

## Duelos 1v1 por polling

- Salas privadas de 2 participantes con código de 6 caracteres, inicio sincronizado por reloj del servidor (`now + 3000 ms`) y duración máxima de 120 s.
- El cliente agrupa pulsaciones cada ~150 ms y consulta el estado del rival cada ~1 s; el servidor valida secuencias crecientes, ritmo máximo plausible y adjudica el ganador mediante escritura condicional.
- Se eligió polling sobre HTTP por simplicidad operativa en serverless sin infraestructura adicional de WebSockets, protegido con límites por sala y limpieza automática de salas vencidas para controlar el consumo de Turso.
