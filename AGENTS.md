# Instrucciones de continuidad

1. Lee ANTIGRAVITY.md, docs/PRODUCTO.md, docs/ROADMAP.md y docs/SESIONES.md antes de implementar.
2. Habla con Matías en español claro. Avanza con autonomía en trabajo reversible dentro del proyecto. No modifiques el sistema ni instales paquetes globales sin necesidad.
3. Mantén privado el repositorio vigneauuu/teclario. El usuario autorizó el servicio público en el segundo bloque; preservar audiencia pública del Site y código privado. No comprar dominio ni contratar pagos sin precio y autorización concretos.
4. Nunca subas data/, credenciales, cookies, contraseñas ni identificadores de hardware. No utilices la contraseña del sistema para cuentas de la app.
5. Conserva la distinción entre geometría física, mapa del sistema e identidad comercial del notebook. No inventes compatibilidad ni fotos de modelos.
6. El diseño base es crema, verde bosque y lima suave, en español, con teclado interactivo y sonido discreto. Mantén foco accesible y navegación mediante Tab.
7. La versión cloud se prueba con `npm test` y `npm run build`; las pruebas Python son del prototipo anterior. Para cambios de interacción, comprueba además el flujo en navegador. Registra hechos y límites, no afirmes verificaciones que no hiciste.
8. Actualiza docs/SESIONES.md y ANTIGRAVITY.md en cada entrega importante. Documenta decisiones, pendientes y comandos de continuación; no copies conversaciones con secretos.
9. Usa commits con cambios reales y mensajes descriptivos. No fabriques contribuciones ni actividad.
10. Antes de cambiar de stack, evalúa la arquitectura vigente: UI ligera en `web/` y API en `cloud/`, servidas tanto en **Vercel** (`https://teclea-io.vercel.app`, vía `api/teclea.mjs` + `cloud/vercel-entry.mjs` + `cloud/db-adapter.mjs`) como en **Worker + D1** (`worker/index.ts`). Python es el prototipo anterior, no el servidor online. No reescribas solo por preferencia de framework.
