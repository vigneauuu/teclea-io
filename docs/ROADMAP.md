# Hoja de ruta

## P0 · Hacer sólida la diferencia central

- [ ] Extraer geometrías y mapas a datos versionados (ya se pueden seleccionar por separado en la UI) y probar cada mapa con fuentes del sistema.
- [ ] Capas Shift/AltGr, teclas muertas y caracteres compuestos, con editor visual y exportación/importación de mapas.
- [ ] Ficha ASUS X415DA/M415DA con variantes regionales verificadas y fotografías propias/licenciadas.
- [ ] Selector visual notebook/externo/desconocido; buscar por símbolos y forma de Enter/Shift, además de marca/modelo.
- [ ] Adaptar curso y dedos a posiciones reales en QWERTY, QWERTZ, AZERTY, Dvorak y Colemak.
- [ ] Añadir geometrías JIS y ABNT2 mediante fuentes verificadas; luego 60/65/75/TKL/full y split.

## P1 · Enseñanza e interacción

- [ ] Introducción animada de postura, mapa de manos más detallado, consejos accesibles.
- [ ] Sesiones cortas con repetición de teclas problemáticas y diagnóstico inicial.
- [ ] Pausa explícita, avisos de pérdida de foco y medición de tiempo activo.
- [ ] Registro histórico por fecha, sin actividad ficticia ni rankings de métricas declaradas.
- [ ] Pruebas reales de IME/composición, teclas muertas, múltiples sistemas y navegadores.
- [ ] E2E automatizado con herramientas del entorno de desarrollo elegido; registrar versión y comando.
- [ ] Auditoría accesible con lector de pantalla y contraste, especialmente leyendas atenuadas.

## P2 · Antes de tener usuarios en Internet

- [ ] Elegir servidor/framework mantenido para producción; HTTPS y cookies Secure obligatorios.
- [ ] Migraciones, copias de seguridad/restauración y límites globales de concurrencia en scrypt.
- [ ] Recuperación de contraseña, exportación/borrado de cuenta y política de privacidad.
- [ ] Rate limiting persistente, límites de cuerpo/tiempo/conexión y observabilidad sin datos sensibles.
- [ ] Proteger sesiones y rutas detrás de proxy; revisar CSRF/Host/Origin con configuración real.
- [ ] Revisar integridad de resultados antes de certificaciones o competición.
- [ ] Dominio, despliegue y licencia pública solo cuando el usuario los solicite.

## Terminado en el primer bloque

- [x] Base local sin dependencias externas.
- [x] Cuenta única, password hash, login/logout y sesiones.
- [x] Progreso/preferencias por cuenta y desbloqueo de diez lecciones.
- [x] Teclado visual, colores por dedos y sonido opcional.
- [x] Nueve mapas base orientativos y calibración de símbolos.
- [x] UI en español, adaptable y documentada.
- [x] Pruebas de integración de autenticación, seguridad básica y progreso.

## Segundo bloque · Cuenta obligatoria y tres modos

- [x] Renombrar interfaz a Teclea.io.
- [x] Pantalla de registro/login antes de los modos.
- [x] Tutorial guiado con teclado, manos y práctica, persistido por cuenta.
- [x] Solo mantiene diez niveles y progreso.
- [x] Duelo real 1v1 por sala/código/enlace, salida y ganador comunes.
- [x] Worker y D1 con migraciones, hashes de contraseña compatibles con runtime y pruebas.
- [x] Verificar despliegue público terminal y acceso sin sesión (estado definitivo en SESIONES.md).
- [x] Exportación (JSON) y borrado de cuenta desde la interfaz (`/api/account/export` y `/api/account/delete`); recuperación de contraseña aún pendiente.
- [x] Capas Shift/AltGr, indicador de teclas muertas y fichas de referencia por marca en `web/keyboards.js`.
- [x] Elegir y conectar enlace/dominio definitivo sin `chatgpt.site`: desplegado y verificado en **`https://teclea-io.vercel.app`** (ver detalles en SESIONES.md).
- [ ] Ampliar online: historial, reconexión avanzada, luego matchmaking y escalado WebSocket si se justifica.
