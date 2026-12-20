# API · Teclea.io (Vercel + Turso)

JSON UTF-8, mismo origen, sin CORS. Las peticiones `POST` requieren `Content-Type: application/json`; las mutaciones autenticadas requieren cookie de sesión (`teclea_session`) y encabezado `X-CSRF-Token` obtenido en `/api/session`.

| Ruta | Método | Función |
| --- | --- | --- |
| `/api/health` | GET | Salud de la API y versión |
| `/api/lessons` | GET | 18 clases y objetivos de precisión |
| `/api/session` | GET | `user: null` o `user`, `csrf`, `preferences`, `progress`, `hasRecoveryCode` |
| `/api/register` | POST | Crea cuenta (`username`, `password` 8–128), inicia sesión y devuelve `recoveryCode` inicial |
| `/api/login` | POST | Valida credenciales y crea sesión |
| `/api/logout` | POST | Invalida la sesión actual |
| `/api/account/recover` | POST | Restablece contraseña usando `username`, `recoveryCode` y `newPassword` (rota el código e invalida sesiones previas) |
| `/api/account/password` | POST | Cambia contraseña autenticado (`currentPassword`, `newPassword`) |
| `/api/account/recovery-code` | POST | Genera un nuevo código de recuperación de un solo uso (requiere `password`) |
| `/api/account/export` | POST | Exporta preferencias e intentos de la cuenta en JSON |
| `/api/account/delete` | POST | Borra la cuenta y sus datos en cascada (`confirm === username`) |
| `/api/preferences` | POST | Guarda distribución, geometría, sonido, tema, menos movimiento, manos y marcas personales |
| `/api/attempt` | POST | Registra resultado de una clase y desbloquea la siguiente si alcanza la precisión meta |
| `/api/duels/create` | POST | Crea sala 1v1 (limpia salas expiradas y aplica límites) |
| `/api/duels/join` | POST | Se une o recupera sala activa por `code` |
| `/api/duels/state?code=ABC234` | GET | Estado de la sala autorizado para participantes (con tope por sala/usuario) |
| `/api/duels/ready` | POST | Marca listo y fija salida sincronizada (`now + 3000`) cuando ambos están listos |
| `/api/duels/input` | POST | Valida pulsaciones en secuencia y actualiza estado/ganador |
| `/api/duels/leave` | POST | Abandona sala y adjudica victoria al rival si existe |

Errores `{ "error": "mensaje" }`: `400` validación, `401` login requerido, `403` permisos/CSRF/Origin, `404` inexistente, `409` estado incompatible, `413` tamaño, `415` contenido, `429` límite de frecuencia, `503` operación no disponible.
