# Historial de cambios · Teclea.io

## Invitaciones y carga de las manos

Corregí la entrada al duelo cuando ya tengo sesión iniciada y conecto un teclado al celular. Ahora la invitación que abrí tiene prioridad sobre una sala anterior. La guía táctil usa los dibujos que ya trae la página. El SVG de la práctica se descarga una sola vez al usar el teclado físico. Si falla, la clase sigue funcionando. También ajusté el nombre y el foco de los controles al cambiar de tema.

## Alcance de la revisión del historial

Aclaré en el README qué decisiones tomé y cómo uso asistentes de IA. Revisé ocho cadenas en los commits disponibles con `git log --all` y `git grep`. Encontré referencias a una instalación local y a un alojamiento anterior. No reescribí el historial. La búsqueda solo cubre las cadenas revisadas.

## Contraste de estados interactivos

Ajusté el foco de práctica, el gráfico, la espera y la barra de progreso del duelo, las marcas del teclado y los botones de registro y eliminación al pasar el puntero. Actualicé la tabla de contraste y amplié la prueba para ambos temas.

## Guía táctil de digitación

En el celular cambié la frase de prueba por una guía de manos. Al tocar una letra se destaca su dedo y al tocar espacio se muestran los dos pulgares. Dejé el código de sala junto al botón para copiarlo y un enlace al GIF de la clase. Amplié las pruebas de Playwright para cubrir la guía y la práctica con teclado.

## 2026-12-20 · v1.2 (Licencias, CSS por pantalla, contraste AA y CI)

- **Licencias:** `web/fonts/OFL.txt` con la SIL OFL 1.1 y avisos de copyright de Inter y JetBrains Mono.
- **CSS por pantalla:** `pages.css` dividido en `home`, `lessons`, `speed`, `duel`, `progress`, `settings` y `mobile`, cargados desde `index.html` sin `@import` (orden validado por `verify-build.mjs`); capturas antes/después idénticas byte a byte (0 px) en escritorio (1280×800) y móvil (390×844), claro y oscuro.
- **Contraste AA:** tokens corregidos en `tokens.css` (placeholders, bordes de inputs y de error `--danger-border`, texto verde y teclas en oscuro, botón peligro sólido `--danger-solid` en oscuro y tokens dedicados `--disabled-*` en lugar de `opacity`), test E2E de contraste con cálculo de opacidad efectiva y tabla exacta en `docs/PRUEBAS.md`.
- **CI:** jobs `verify` y `e2e` separados, caché de navegadores Playwright, `timeout-minutes` y reporte como artifact al fallar.
- **Git:** `.gitignore` cubre `*.sqlite`, `*.sqlite-wal` y `*.sqlite-shm`; revisión del historial documentada sin reescribirlo.
- **README:** «Cómo lo construí» limitado a lo verificable y nueva sección «Qué aprendí».

## 2026-12-20 · v1.1 (Fuentes autoalojadas, CSS modular, Inicio equilibrado y tests E2E)

- **Tipografías autoalojadas (`web/fonts/`):** incluidas `Inter Variable` y `JetBrains Mono Variable` (`woff2`, licencia SIL OFL 1.1) servidas desde `'self'` con caché inmutable y `font-src 'self'` en la CSP, evitando caídas a fuentes genéricas del sistema.
- **CSS modular (`web/styles/`):** `web/style.css` dividido en `tokens.css`, `base.css`, `components.css` y `pages.css`, consolidando los breakpoints responsivos a 3 (`1024px`, `768px`, `560px`).
- **Inicio y barra superior:** añadida franja de «Tu última sesión / Calentamiento rápido» con acceso directo a test rápido de 15 s y etiqueta visible (`☾ Oscuro` / `☀ Claro`) en el interruptor de tema; regenerada `docs/preview.png` con tipografía propia y progreso real.
- **Pruebas end-to-end (`playwright`):** añadida suite `tests/e2e.spec.mjs` integrada en GitHub Actions CI (`registro → completar clase 1 → duelo 1v1 entre dos navegadores independientes → pantalla móvil ?sala=CODIGO`).
- Añadida la sección «Cómo lo construí» en `README.md`.

## 2026-12-20 · v1.0 (Producción limpia, seguridad, modularización y presentación)

- **Limpieza y arquitectura única:** eliminado scaffolding legado; el proyecto queda unificado en **Vercel + Turso** (`api/`, `cloud/`, `web/`, `drizzle/`), con servidor local nativo en Node (`scripts/dev-server.mjs`), licencia MIT y CI en GitHub Actions.
- **Seguridad y cuentas:** contraseña mínima elevada a 8 caracteres (8–128) validada igual en cliente y servidor; borrado de cuenta protegido con confirmación de usuario y contraseña actual; exportación de datos en JSON; códigos de recuperación de un solo uso y cambio de contraseña; cabeceras de seguridad aplicadas en todas las respuestas (API, estáticos y 404).
- **Duelos 1v1:** límites de frecuencia por sala en polling y pulsaciones, tope de salas activas simultáneas y purga automática de salas/sesiones expiradas.
- **Modularización y CSS:** `web/app.js` dividido en módulos ES (`metrics.js`, `dom.js`, `auth.js`, `keyboard-ui.js`, `lessons.js`, `progress.js`, `speed.js`, `online.js`, `mobile-notice.js`) con función única de renderizado con escape (`renderHtml`), variables de diseño consolidadas en `web/style.css` y pruebas unitarias de métricas.
- **Diseño visual y experiencia:** barra de navegación de 4 secciones (`Aprender`, `Velocidad`, `Duelo`, `Progreso`) con `Mi teclado` en `Ajustes`; inicio enfocado en la acción principal (`Continuar clase N`); contraste WCAG AA (≥ 4.5:1); tema oscuro automático (`prefers-color-scheme`) con interruptor; preferencia de menos movimiento; gráfica SVG de PPM y botón grande de reintento al finalizar cada clase; demo interactiva de 10 segundos en portada.
- **Móvil:** aviso dedicado para pantallas táctiles sin teclado físico con demo táctil visual, botón para copiar enlace y visualización clara del código cuando se abre una invitación `?sala=CODIGO`.

## 2026-11-30 · Mejoras en duelos 1v1

- Cuenta regresiva sincronizada (`3–2–1` y `¡YA!`) sobre la pista compartida con diferencia en caracteres respecto al rival.
- Errores visibles en rojo con corrección individual mediante retroceso y teclado visual compartido con el modo de práctica.

## 2026-11-29 · Modo invitado, Test de Velocidad y tema oscuro

- Añadido modo invitado con persistencia local y migración automática del progreso al crear una cuenta.
- Añadido Test de Velocidad (`15s`, `30s`, `60s`, `25` y `50` palabras) con corpus en español, tildes y código, más gráfica SVG de PPM.
- Añadido tema oscuro, notificaciones flotantes y soporte para enlaces de invitación `?sala=CODIGO`.

## 2026-11-06 · Curso de 18 clases, manos vectoriales y despliegue en Vercel + Turso

- Curso completo de 18 clases en 7 unidades (fila guía, fila superior, fila inferior, mayúsculas/puntuación, tildes con tecla muerta, números/símbolos y párrafos).
- Manos vectoriales translúcidas (`web/hands.svg`) alineadas dinámicamente sobre la tecla objetivo, capas `Shift`/`AltGr` y calibración manual de teclas.
- Publicación en `https://teclea-io.vercel.app` con persistencia en Turso Cloud (`cloud/db-adapter.mjs`).
