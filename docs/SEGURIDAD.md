# Seguridad · Teclea.io

La aplicación se ejecuta sobre **Vercel + Turso** (`api/teclea.mjs`, `cloud/api.mjs` y `cloud/db-adapter.mjs`).

## Cuentas y sesiones

- Usuario ASCII normalizado a minúsculas (`3–24` caracteres, `[a-z0-9_]`) con restricción única en base de datos.
- Contraseña validada tanto en cliente como en servidor con los mismos requisitos (`8–128` caracteres).
- Hash `scrypt` con sal aleatoria de 128 bits (`N=16384`, `r=8`, `p=5`, 64 bytes de salida, formato `scrypt-v1`).
- Sesión opaca aleatoria de 256 bits; en base de datos solo se guarda su digest SHA-256. Token CSRF independiente por sesión.
- Cookie `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS y validez de 7 días.
- Recuperación de contraseña mediante **código de recuperación de un solo uso** (almacenado solo como hash salado) + cambio de contraseña autenticado + exportación JSON y **borrado completo de cuenta en cascada** (exige confirmación de usuario y verificación de contraseña actual).

## Protección HTTP y abuso

- Validación de `Origin` en peticiones `POST`, límite de cuerpo JSON de 20 KB, consultas SQL parametrizadas y renderizado seguro con escape de HTML (`renderHtml`).
- Rate limiting persistente en BD (clave con digest de IP/usuario) para autenticación, recuperación de cuenta, cambio/borrado de cuenta, creación/unión de salas y polling/envío en duelos.
- Encabezados aplicados en **todas** las respuestas (API, assets estáticos y 404): `Content-Security-Policy` estricta (`default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `Permissions-Policy` y `Strict-Transport-Security` en HTTPS.
- Nunca se registran contraseñas, cookies, tokens CSRF ni códigos de recuperación en logs.

## Duelos 1v1 y límites honestos

- Salas privadas por código aleatorio de 6 caracteres, máximo 2 participantes mediante inserción condicional y estado visible solo para participantes.
- El servidor fija el texto, valida secuencias ordenadas de pulsaciones, calcula el ganador y aplica límite de tiempo (120 s) y ritmo máximo plausible.
- Las salas expiradas, sesiones caducadas y registros viejos de rate limit se purgan periódicamente para evitar crecimiento descontrolado en Turso.
- **Límite honesto:** el WPM y precisión de Aprender y Test de Velocidad son reportados por el navegador y se muestran estrictamente como **marcas personales**, nunca como ranking global ni certificación antifraude.

Referencias: [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
