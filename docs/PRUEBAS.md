# Validación · Teclea.io

## Pruebas automáticas

```sh
npm run lint
npm test
npm run build
npm run test:e2e
```

- `npm run lint`: ESLint sobre `api/`, `cloud/`, `web/`, `scripts/`, `tests/` y `playwright.config.mjs`.
- `npm test`: suite con `node:test` (17 pruebas) cubriendo:
  - Cálculos puros de WPM, precisión y desbloqueo de lecciones.
  - Autenticación (política de contraseña 8–128, cookies seguras, CSRF/Origin, rate limiting).
  - Recuperación de contraseña con código de respaldo, cambio de contraseña, exportación y borrado en cascada.
  - Progreso secuencial de las 18 lecciones, preferencias y aislamiento entre cuentas.
  - Duelos 1v1: capacidad máxima 2, cuenta atrás, secuencia idempotente, typos buffered, ganador compartido, abandono, timeout, tope de polling/salas y limpieza de salas expiradas.
  - Handler de Vercel (`cloud/vercel-entry.mjs`), hojas CSS modulares y fuentes `woff2`.
- `npm run build`: verifica existencia de todos los assets estáticos, carga directa de cada hoja de `web/styles/` desde `web/index.html` sin `@import`, `cloud/lessons.json`, migraciones SQL y sintaxis de cada archivo JS/MJS.
- `npm run test:e2e`: suite con Playwright (`tests/e2e.spec.mjs`) contra el servidor local:
  1. Fuentes autoalojadas (`Inter Variable`), validación de contraseña, registro + código de recuperación, tema oscuro, completar Clase 1 con gráfica de PPM y resumen «Tu última sesión».
  2. Duelo 1v1 sincronizado entre dos contextos de navegador independientes.
  3. Pantalla móvil táctil (`390×844`) con enlace `?sala=ABC234`, sin cursor ni desborde horizontal. La guía muestra el dedo y la mano, y permite abrir la práctica con teclado conectado.
  4. Invitación en el celular con una sesión iniciada y una sala anterior. La guía no entra a la partida hasta que se confirma el teclado físico. Entonces se envía una sola petición de unión con el código de la URL.
  5. Fallo de carga de `hands.svg`. La primera pulsación se registra aunque el SVG no esté disponible y no se repite la descarga.
  6. Práctica en escritorio con cursor y primera letra escrita con el teclado.
  7. Medición automática de contraste WCAG AA (considerando opacidad efectiva) en 5 elementos clave (subtítulo del hero, etiquetas de tarjetas, texto de teclas, placeholders, mensaje de error) además del borde de input, controles deshabilitados, foco de práctica, punto del logo y botón para crear cuenta bajo el puntero, en tema claro y oscuro.

## Medición de contraste WCAG 2.1 AA

Uso **4.5:1** para texto normal y **3:1** para texto grande, foco e iconos. En la tabla muestro los valores con dos decimales. Playwright compara el resultado sin redondearlo. Medí los estilos calculados de los cinco elementos principales en Chromium y revisé también la guía táctil. Los demás pares de la tabla se calculan desde los colores de `web/styles/tokens.css` y las reglas de cada pantalla.

| Par / elemento | Mínimo | Tema claro (tokens → ratio) | Tema oscuro (tokens → ratio) |
| --- | :---: | --- | --- |
| Texto principal sobre fondo (`--ink` / `--paper`) | 4.5:1 | `#182c25` / `#f5f4ee` → **13.37:1** | `#eef3ec` / `#0f1512` → **16.43:1** |
| Texto principal en tarjetas (`--ink` / `--surface`) | 4.5:1 | `#182c25` / `#fffefa` → **14.59:1** | `#eef3ec` / `#161f1b` → **14.98:1** |
| Subtítulo del hero (`--ink-soft` / `--surface-tint`) | 4.5:1 | `#31483e` / `#e8f1da` → **8.47:1** | `#c5d3c8` / `#1b2d22` → **9.36:1** |
| Texto secundario (`--ink-soft` / `--paper`) | 4.5:1 | `#31483e` / `#f5f4ee` → **8.96:1** | `#c5d3c8` / `#0f1512` → **11.90:1** |
| Etiquetas pequeñas (`--muted` / `--paper`) | 4.5:1 | `#4a5b51` / `#f5f4ee` → **6.56:1** | `#a2b3a6` / `#0f1512` → **8.39:1** |
| Etiquetas sobre pills (`--muted` / `--surface-alt`) | 4.5:1 | `#4a5b51` / `#ecefe4` → **6.20:1** | `#a2b3a6` / `#1e2a24` → **6.75:1** |
| Etiquetas de tarjetas (`--green-text` en claro, `--accent` en oscuro, sobre `--surface`) | 4.5:1 | `#244d38` / `#fffefa` → **9.49:1** | `#98d474` / `#161f1b` → **9.64:1** |
| Etiquetas de acento / eyebrow (`--accent` / `--surface-tint`) | 4.5:1 | `#3e6d36` / `#e8f1da` → **5.23:1** | `#98d474` / `#1b2d22` → **8.31:1** |
| Placeholders (`--placeholder` / `--paper` y `--surface`) | 4.5:1 | `#506257` / `#f5f4ee` → **5.91:1** (`6.45:1`) | `#9ab0a0` / `#0f1512` → **8.00:1** (`7.30:1`) |
| Mensaje de error (`--danger` / `--surface` y `--danger-bg`) | 4.5:1 | `#a91d14` / `#fffefa` → **7.24:1** (`6.12:1`) | `#ff9e95` / `#161f1b` → **8.49:1** (`7.68:1`) |
| Botón peligro sólido (`#fffefa` / `--danger-solid`) | 4.5:1 | `#fffefa` / `#a91d14` → **7.24:1** | `#fffefa` / `#c73429` → **5.27:1** |
| Botón primario (`#fffefa` / `--green`) | 4.5:1 | `#fffefa` / `#244d38` → **9.49:1** | `#fffefa` / `#2d6a45` → **6.38:1** |
| Botones y nodos deshabilitados (`--disabled-ink` / `--disabled-bg`) | 4.5:1 | `#47584e` / `#e5e8dd` → **6.10:1** | `#9cb0a1` / `#1b241f` → **6.93:1** |
| Botón de texto deshabilitado (`--disabled-ink` / `--surface`) | 4.5:1 | `#47584e` / `#fffefa` → **7.50:1** | `#9cb0a1` / `#161f1b` → **7.33:1** |
| Borde de control deshabilitado (`--disabled-border` / `--surface` y `--paper`) | 3.0:1 | `#838f7f` / `#fffefa` → **3.36:1** (`3.07:1`) | `#5b7164` / `#161f1b` → **3.20:1** (`3.51:1`) |
| Texto de teclas estándar (`--key-ink` / `--key-bg`) | 4.5:1 | `#35473d` / `#fffefa` → **9.82:1** | `#e8f1ea` / `#1e2a24` → **12.89:1** |
| Paleta de dedos (`--key-ink` / `--f0..--f8`, usada en `.key::before`) | 4.5:1 | **6.94:1 – 7.84:1** | **6.60:1 – 7.83:1** |
| Borde de inputs (`--line-strong` / `--paper` y `--surface`) | 3.0:1 | `#7b8876` / `#f5f4ee` → **3.39:1** (`3.70:1`) | `#627a6c` / `#0f1512` → **3.98:1** (`3.63:1`) |
| Borde de error (`--danger-border` / `--surface` y `--paper`) | 3.0:1 | `#c45448` / `#fffefa` → **4.42:1** (`4.05:1`) | `#d4665c` / `#161f1b` → **4.70:1** (`5.15:1`) |
| Borde destacado hero (`--lime-border` / `--paper`) | 3.0:1 | `#6a8a3f` / `#f5f4ee` → **3.58:1** | `#82b54a` / `#0f1512` → **7.62:1** |
| Anillo de foco (`:focus-visible`, `--accent` / `--paper`) | 3.0:1 | `#3e6d36` / `#f5f4ee` → **5.53:1** | `#98d474` / `#0f1512` → **10.56:1** |

### Estados interactivos

| Elemento | Mínimo | Claro | Oscuro |
| --- | ---: | ---: | ---: |
| Punto del logo sobre el fondo verde | 4.5:1 | 7.38:1 | 4.88:1 |
| Crear cuenta con el puntero encima | 4.5:1 | 9.49:1 | 6.38:1 |
| Eliminar definitivamente con el puntero encima | 4.5:1 | 7.24:1 | 5.27:1 |
| Texto de duelo mientras espero al rival | 4.5:1 | 6.56:1 | 8.39:1 |
| Foco de práctica y punto final del gráfico sobre el fondo | 3:1 | 8.69:1 | 10.79:1 |
| Mi avance en el duelo sobre la pista | 3:1 | 6.92:1 | 7.20:1 |
| Marca de F, J o tecla muerta al indicar la siguiente tecla | 3:1 | 10.15:1 | 10.12:1 |
| Misma marca con la tecla presionada | 3:1 | 9.49:1 | 6.38:1 |
| Dedo activo sobre el fondo de la guía táctil | 3:1 | 8.69:1 | 10.79:1 |

En el duelo conservé el color del texto mientras la sala está en espera y quité la opacidad que atenuaba todo el bloque. En el teclado, las marcas de referencia ahora toman el color de la letra cuando la tecla cambia de estado.

## Verificación en vivo

```sh
node scripts/smoke-live.mjs https://teclea-io.vercel.app
```

Ejecuta un recorrido real sobre producción con dos cuentas temporales (`qa_live_*`) que se eliminan automáticamente al finalizar.

## Alcance honesto

Las pruebas automatizadas no sustituyen hardware físico real de todos los modelos de notebook ni certifican combinaciones complejas de IME en todos los sistemas operativos.
