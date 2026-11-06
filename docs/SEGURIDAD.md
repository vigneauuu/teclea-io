# Seguridad y operación

## Implementado para uso local

- Bind exclusivo 127.0.0.1, con validación Host localhost/127.0.0.1 y Origin en POST.
- Passwords con sal independiente y scrypt N=131072, r=8, p=1 (aprox. 128 MiB por hash); comparación de digest en tiempo constante.
- Cookie de sesión HttpOnly, SameSite=Lax y duración de 7 días; token aleatorio de 256 bits y solo hash en SQLite.
- Token CSRF requerido en mutaciones autenticadas; JSON, sin CORS.
- Consultas SQL parametrizadas, escape de contenido dinámico en UI y CSP sin scripts remotos/inline.
- Límite de tamaño de petición y rate limit básico para registro/login.
- Base/datos fuera del directorio estático, permisos restrictivos POSIX y exclusión de Git. No se registran claves/cookies en logs de acceso.

## Límites

Este servidor es de desarrollo. El rate limit es por proceso, se reinicia y no limita globalmente concurrencia/memoria. scrypt puede consumir muchos recursos si se expone a tráfico. No hay recuperación de cuenta, migraciones, segundo factor ni antifraude de métricas. Resultados enviados por navegador se pueden manipular. Los secretos siguen siendo accesibles a quien tenga permisos sobre la cuenta del sistema: protege el equipo y la carpeta.

En HTTP local, la cookie no lleva Secure. Para una futura instalación HTTPS se puede activar `TECLARIO_SECURE_COOKIE=1`; también deben revisarse proxy, Host/Origin, servidor de producción, límites y protección operativa. No basta con cambiar el bind a 0.0.0.0. No abrir puertos ni crear túneles sin petición del usuario.

No hay telemetría, publicidad, CDN ni servicios de análisis. La lectura del mapa del teclado es opcional y no identifica automáticamente el notebook.

## Copias de seguridad

Detén el servidor y copia toda la carpeta data/ a una ubicación privada, o usa la API backup de sqlite3 para una copia consistente en vivo. No copies únicamente el fichero principal mientras WAL esté activo. Para restaurar, detén el servidor, resguarda la base actual y restaura la copia. No compartas data/ con un repositorio ni como adjunto público.

Variable `TECLARIO_DB` permite otra ruta de base; no cambies de ruta accidentalmente pensando que desaparecieron las cuentas. Los tests usan una base temporal independiente.

## Referencias consultadas

- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
