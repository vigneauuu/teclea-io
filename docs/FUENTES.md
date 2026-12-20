# Fuentes y procedencia

Consultadas durante el desarrollo inicial, 2026-11-06:

- [MDN KeyboardEvent.code](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code): posiciones físicas y diferencias respecto de caracteres.
- [MDN KeyboardEvent](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent): eventos, key/code y compatibilidad.
- [QMK FAQ Keymap](https://github.com/qmk/qmk_firmware/blob/master/docs/faq_keymap.md): geometrías y distribución.
- [QMK Keymap extras](https://github.com/qmk/qmk_firmware/blob/master/docs/reference_keymap_extras.md): interacción de hardware y mapa del sistema.
- [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): scrypt y parámetros.
- [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html): protección de sesiones.

## Tipografías autoalojadas (`web/fonts/`)

Para mantener una lectura consistente en todos los sistemas operativos sin depender de CDNs externos (respetando la CSP `font-src 'self'`), el proyecto incluye dos tipografías variables bajo licencia abierta **SIL OFL 1.1** (texto completo y avisos de copyright en [`web/fonts/OFL.txt`](../web/fonts/OFL.txt)):

- **Inter Variable** (`web/fonts/inter-var.woff2`, vía `@fontsource-variable/inter`, The Inter Project Authors / Rasmus Andersson, SIL OFL 1.1) para la interfaz.
- **JetBrains Mono Variable** (`web/fonts/jetbrains-mono-var.woff2`, vía `@fontsource-variable/jetbrains-mono`, The JetBrains Mono Project Authors / JetBrains, SIL OFL 1.1) para las cajas de mecanografía, métricas y teclas.

La UI, textos de ejercicios, favicon, dibujos de teclados y manos son creados para el proyecto. No se descargaron fotografías de modelos ni se copiaron assets de otros tutores. Estas fuentes explican los principios; **no certifican cada mapa orientativo del catálogo**, que necesita revisión específica contra XKB/Windows y documentación de fabricante/región.
