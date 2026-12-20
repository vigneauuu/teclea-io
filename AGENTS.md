# Instrucciones de continuidad

1. Lee `docs/ANTIGRAVITY.md`, `docs/PRODUCTO.md`, `docs/ROADMAP.md` y `docs/SESIONES.md` antes de implementar.
2. Habla con Matías en español claro. Avanza con autonomía en trabajo reversible dentro del proyecto. No modifiques el sistema ni instales paquetes globales sin necesidad.
3. Mantén privado el repositorio en GitHub mientras no se indique lo contrario. El servicio web es público en Vercel (`https://teclea-io.vercel.app`). No comprar dominio ni contratar pagos sin precio y autorización concretos.
4. Nunca subas `data/`, credenciales, cookies, contraseñas ni identificadores de hardware. No utilices contraseñas personales para cuentas de prueba de la app.
5. Conserva la distinción entre geometría física, mapa del sistema e identidad comercial del teclado. No inventes compatibilidad ni fotos de modelos.
6. El diseño base es crema, verde bosque y lima suave (con soporte de tema oscuro y menos movimiento), en español, con contraste AA, teclado interactivo y sonido discreto. Mantén foco accesible y navegación mediante Tab.
7. Verifica siempre con `npm run lint`, `npm test` y `npm run build`. Para cambios de interacción o UI, comprueba además el flujo en navegador (escritorio y móvil). Registra hechos y límites, no afirmes verificaciones que no hiciste.
8. Actualiza `docs/SESIONES.md` y `docs/ANTIGRAVITY.md` en cada entrega importante. Documenta decisiones, pendientes y comandos de continuación; no copies conversaciones con secretos.
9. Usa commits con cambios reales y mensajes descriptivos. No fabriques contribuciones ni actividad.
10. Arquitectura única y ligera: frontend en `web/` (módulos ES + CSS sin framework pesado) y backend en `cloud/` + `api/teclea.mjs`, desplegados en **Vercel** con persistencia en **Turso** (`cloud/db-adapter.mjs` con fallback `node:sqlite` en local). No reescribas solo por preferencia de framework.
