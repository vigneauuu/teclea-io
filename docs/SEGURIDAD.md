# Seguridad · versión pública

La versión activa es Worker + D1. El servidor Python y sus parámetros antiguos se conservan como prototipo y no se exponen a Internet.

## Cuentas

Usuario ASCII normalizado a minúsculas, 3–24 caracteres y restricción única en D1. Contraseña 10–128 caracteres. Scrypt con sal de 128 bits, N=16384, r=8, p=5, 64 bytes de salida y formato versionado `scrypt-v1`. Es un perfil de menor memoria recomendado por OWASP, apropiado para el límite de memoria del Worker; usa aproximadamente 16 MiB por operación y más trabajo de CPU. Se probó en Workerd, no solo en Node.

Sesión opaca aleatoria de 256 bits, solo digest SHA256 en la base; CSRF independiente por sesión. Cookie HttpOnly, SameSite=Lax, Secure bajo HTTPS, duración de siete días. Logout invalida la sesión en servidor. Datos por usuario autorizados en cada consulta. Las cuentas no necesitan correo ni nombre real.

Origin del mismo origen para POST, JSON con límite de 20 KB, validación de campos, SQL parametrizado y escape de texto en UI. Rate limiting de login/registro y creación/unión de salas persistente en D1. Las claves de rate limit usan un digest de IP; no se guarda la IP en claro en las tablas de la app. Los registros del proveedor son un ámbito distinto de la app.

CSP de mismo origen, encabezados nosniff/Referrer-Policy/Permissions-Policy y HSTS en respuestas HTTPS de API. No hay analytics ni recursos de terceros en la práctica. No registrar cuerpos, passwords, cookies, CSRF o credenciales de despliegue.

## Online

Sala aleatoria por código, máximo dos miembros mediante inserción condicional, estado visible solo para participantes. Inicio compartido cuando ambos están listos y comprobado en servidor. Texto de referencia en servidor, eventos con secuencia creciente, reintentos idempotentes, actualización optimista condicionada a secuencia, ganador elegido mediante escritura condicional. Límite de tiempo común, abandono y rechazo de ritmo imposible.

Esto limita manipulación sencilla, pero no impide clientes automatizados o herramientas que escriban a velocidad plausible. **No hay garantía antifraude ni ranking competitivo.** Solo continúa aceptando métricas declaradas por navegador y no debe usarse como certificación.

## Datos y operación

D1 alojada, D1 de preview en `.wrangler/` y SQLite Python en `data/` son bases independientes. No copiar cuentas locales a producción ni subirlas a GitHub. `.openai/hosting.json` contiene identidad y nombres lógicos, no secretos. Credenciales de fuente de Sites en memoria y stdin; nunca archivos, variables incluidas en la fuente ni argumentos de shell.

Las salas caducan tras 15 minutos, las partidas tras 120 s. Se limpian sesiones vencidas al autenticar y salas antiguas al crear nuevas. Para una política estricta de retención hace falta mantenimiento programado con autorización y pruebas; actualmente la limpieza es oportunista, no un SLA de borrado.

## Pendiente

Recuperación de contraseña, exportación/borrado desde la interfaz, copias/restauración alojadas, auditoría de seguridad/privacidad, observabilidad y protección global ante abuso distribuido. No prometer disponibilidad ilimitada ni usar premios/identidad real con esta beta. Las ampliaciones del catálogo también requieren revisión de fuentes y derechos de imágenes.

Referencias: [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [Cloudflare Crypto](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/).
