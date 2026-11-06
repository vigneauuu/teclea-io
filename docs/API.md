# API v2 · Worker / D1

JSON UTF-8, mismo origen, sin CORS. POST requiere `Content-Type: application/json`; las mutaciones de cuenta requieren cookie de sesión y `X-CSRF-Token` obtenido en `/api/session`.

| Ruta | Método | Función |
| --- | --- | --- |
| /api/health | GET | salud de la API y versión |
| /api/lessons | GET | diez lecciones y objetivos |
| /api/session | GET | user:null o user/csrf/preferences/progress |
| /api/register | POST | username/password únicos, crea sesión |
| /api/login | POST | username/password, crea sesión |
| /api/logout | POST | invalida sesión |
| /api/preferences | POST | layout, geometry, custom, sound, tutorialStep, tutorialDone |
| /api/attempt | POST | lesson/total/errors/duration; resultado Solo |
| /api/duels/create | POST | crea sala y primer participante |
| /api/duels/join | POST | code; se une o recupera su sala |
| /api/duels/state?code=ABC234 | GET | estado autorizado para ese participante |
| /api/duels/ready | POST | code; marca listo, fija salida cuando están ambos |
| /api/duels/input | POST | code/events; valida pulsaciones y devuelve estado |
| /api/duels/leave | POST | code; termina por abandono |

Errores `{error:mensaje}`: 400 validación, 401 login requerido, 403 permisos/CSRF/Origin, 404 inexistente, 409 estado incompatible, 413 tamaño, 415 contenido, 429 rate limit, 503 operación no disponible.

## Duelo

`events: [{seq:1,key:"N"}, ...]`. Entre 1 y 64 eventos por lote. `key` es un carácter Unicode o `Backspace`. Secuencia por participante: se ignoran ya confirmados, se rechazan saltos. Un error aumenta errors y exige intentar el carácter esperado de nuevo. El cliente no envía porcentaje, ganador ni WPM como autoridad.

Estado: `code,text,starts,now,expires,duration,ended,winner,players`. Fechas en milisegundos Unix. `starts` null hasta ambos listos; se fija una sola vez a ahora+3000. Duración 120000 ms. `winner` es username o null (empate/sin resultado). Cada player: username,you,ready,position,errors,seq,finished,accuracy,wpm. No incluye UID interno de otro usuario ni datos de autenticación.

La UI agrupa pulsaciones unos 150 ms y consulta al rival aproximadamente cada segundo, sin polling activo tras terminar. Conserva el código en sessionStorage para recuperar la sala al recargar. El tiempo autoritativo es el del servidor; el cliente ajusta su cuenta atrás con `now`.

Ganador: primer texto completo confirmado por el servidor. Al agotar el tiempo, mayor posición; empate de posición se resuelve con menos errores, y empate completo queda sin ganador. Abandonar da la partida al rival si existe.

## Solo y preferencias

Solo valida lección previa y longitud, calcula precisión y WPM, pero sus contadores/tiempos siguen declarados por cliente. Agregados por lección: aprobación, mejores precisión/WPM y número de intentos. Las mejores cifras pueden venir de intentos distintos.

Preferencias reemplazan el objeto completo de esa cuenta, solo con campos admitidos. `tutorialStep` 0–3. La geometría ANSI/ISO se elige por separado del mapa. La personalización sigue siendo de símbolos base, no todas las capas del sistema.
