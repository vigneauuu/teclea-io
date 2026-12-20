# Hoja de ruta

## P0 · Teclados y curso

- [ ] Extraer geometrías y mapas a datos versionados auditados por sistema operativo.
- [ ] Editor visual y exportación/importación de mapas con capas `Shift`/`AltGr` y teclas muertas.
- [ ] Fichas de modelos verificadas con fotografías propias o con licencia comprobada.
- [ ] Adaptar curso y guía de dedos a posiciones reales en QWERTZ, AZERTY, Dvorak y Colemak.
- [ ] Añadir geometrías JIS y ABNT2 mediante fuentes verificadas.

## P1 · Enseñanza e interacción

- [ ] Sesiones cortas de repaso enfocadas en teclas con más errores y diagnóstico inicial opcional.
- [ ] Pausa explícita, avisos de pérdida de foco y medición de tiempo activo.
- [ ] Historial temporal de progreso sin actividad ficticia ni rankings globales manipulables.
- [ ] Pruebas manuales en múltiples sistemas operativos, navegadores e IME complejos.

## P2 · Escalado y recuperación por correo

- [ ] Evaluar WebSockets o transporte en tiempo real para duelos si el tráfico supera el polling actual.
- [ ] Matchmaking opcional e historial persistente de duelos 1v1.
- [ ] Dominio propio cuando se decida contratarlo explícitamente.
- [ ] **Diseño de recuperación por correo electrónico (cuando exista proveedor SMTP/transaccional):**
  - Campo opcional `email_verified` / `email_hash` en `tc_users` (el registro seguiría sin exigir correo).
  - Tabla `tc_password_resets(token_hash PRIMARY KEY, uid, expires, used)` con tokens aleatorios de 256 bits (solo digest SHA-256 en BD) y caducidad estricta de 30 minutos.
  - Respuesta neutra en `POST /api/account/forgot-email` para evitar enumeración de cuentas, rate limit por IP y por usuario, e invalidación inmediata de todas las sesiones activas al confirmar la nueva clave.
  - Mientras no haya proveedor de correo, se mantiene operativo el flujo actual de código de recuperación de un solo uso (`tc_recovery_codes`).

## Completado

- [x] Arquitectura única en **Vercel + Turso** (`https://teclea-io.vercel.app`) con licencia MIT.
- [x] Cuentas con `scrypt`, cookies seguras, CSRF, política de contraseñas seguras (8–128), código de recuperación, cambio de contraseña, exportación JSON y borrado en cascada.
- [x] Curso completo de 18 clases en 7 unidades con manos vectoriales translúcidas, feedback animado y gráfica SVG de PPM.
- [x] Test de Velocidad (`15s/30s/60s/25/50 pal.`) con corpus Español, Tildes y Código.
- [x] Duelo 1v1 en tiempo real por código/enlace con validación en servidor, tope de polling y limpieza automática de salas viejas.
- [x] Modo invitado + landing interactiva de prueba antes del registro.
- [x] Tema claro/oscuro con contraste AA, opción de menos movimiento y navegación adaptable a móvil.
