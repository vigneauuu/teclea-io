# Guía para agentes · Teclea.io

1. Lee `docs/ANTIGRAVITY.md`, `docs/PRODUCTO.md`, `docs/ROADMAP.md` y `docs/SESIONES.md` antes de implementar.
2. Responde en español claro. Avanza con autonomía en cambios reversibles dentro del proyecto; no modifiques el sistema ni contrates dominios o planes pagos sin autorización explícita.
3. Arquitectura única y ligera: frontend en `web/` (módulos ES + CSS nativo, sin frameworks pesados) y backend en `cloud/` + `api/teclea.mjs`, desplegados en **Vercel** (`https://teclea-io.vercel.app`) con persistencia en **Turso** (`cloud/db-adapter.mjs` y `node:sqlite` en local).
4. Nunca subas `data/`, `.env*`, credenciales, cookies, contraseñas ni identificadores de hardware.
5. Mantén separadas geometría física (ISO/ANSI), distribución del sistema y referencia comercial del teclado; no inventes compatibilidad ni fotos de modelos.
6. Conserva la identidad visual (crema, verde bosque y lima suave, tema oscuro y menos movimiento), contraste AA, teclado interactivo, foco visible y soporte móvil (≥ 44 px, sin desborde).
7. Verifica siempre con `npm run lint`, `npm test` y `npm run build` (y en navegador escritorio/móvil para cambios de UI). Actualiza `docs/SESIONES.md` y `docs/ANTIGRAVITY.md` en cada entrega relevante.
