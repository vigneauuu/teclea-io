# API local v0

JSON UTF-8. Errores: `{ "error": "mensaje" }`. Sin CORS. Base URL del mismo servidor. En POST, `Content-Type: application/json`. Para mutaciones autenticadas añadir `X-CSRF-Token` obtenido de la sesión. La cookie HttpOnly la administra el navegador.

| Ruta | Método | Entrada | Resultado |
| --- | --- | --- | --- |
| /api/lessons | GET | — | lessons: id, title, instruction, text, target |
| /api/session | GET | cookie opcional | user:null, o user, csrf, progress, preferences |
| /api/register | POST | username, password | ok; cookie de sesión |
| /api/login | POST | username, password | ok; cookie de sesión |
| /api/logout | POST | {} + CSRF | invalida sesión y cookie |
| /api/preferences | POST | layout, geometry opcional, custom, sound | guarda preferencias de esa cuenta |
| /api/attempt | POST | lesson, total, errors, duration | accuracy, wpm, passed |

`lesson` es índice desde cero. `total` debe coincidir con la longitud del texto de la lección. `errors`: entero 0–10000. `duration`: segundos entre 1 y 86400. Para lecciones posteriores, la anterior debe tener un intento aprobado. No hay borrado de intentos ni API administrativa.

La respuesta de progreso agrega por lección: `lesson`, `passed` (cualquier intento aprobado), `accuracy` máxima, `wpm` máxima y cantidad de `attempts`. Las mejores precisión y velocidad pueden pertenecer a intentos diferentes.

Registro: 200 válido, 409 nombre ocupado, 400 formato inválido. Login: 401 genérico. Rate limit 12 intentos de login/registro por IP/minuto en memoria: 429. POST sin sesión: 401; sin CSRF o con Origin/Host ajeno: 403; tipo de contenido incorrecto: 415; tamaño: 413. Límite JSON 20 KB. No se expone la base de datos ni otros archivos fuera de web/.

Modelo de preferencias actual: `{ "layout":"latam", "geometry":"iso", "custom":{"Semicolon":"ñ"}, "sound":true }`. `custom` solo cambia leyendas/símbolos base. El servidor limita tipos/longitudes; falta un esquema estricto completo y versionado.
