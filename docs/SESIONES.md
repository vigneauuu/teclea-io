# Registro de desarrollo

## 2026-11-06 · Bloque inicial con Codex

### Solicitud

Crear un tutor interactivo de mecanografía con niveles, postura/manos, feedback visual y sonido agradable; resolver falta de distribuciones mediante un catálogo por marca/modelo e imágenes; cuentas con usuario único y contraseña que recuerden niveles. Documentación privada en GitHub y traspaso completo a Antigravity mediante esta carpeta.

### Decisiones y acciones

- Inspección limitada del entorno: Python disponible y sin Node/npm. No se instalaron paquetes globales ni herramientas de música u otras tareas antiguas.
- Elegido nombre provisional Teclario y stack Python estándar/SQLite/JS sin build para facilitar portabilidad.
- DMI comercial identificó familia notebook de referencia (eliminado del catálogo público). No se recopilaron seriales ni se dedujo una variante regional.
- Consultadas fuentes primarias MDN, QMK y OWASP; URLs y límites en FUENTES.md.
- Implementados backend, registro/login/logout, sesiones, protección CSRF y progreso por cuenta.
- Implementados curso de 10 pasos, práctica, teclado visual, manos por color, sonido, panel de progreso y selector/calibración.
- Nueve mapas base orientativos. Se deja claro en UI/documentación que faltan modelos verificados, capas y geometrías.
- Creado repositorio GitHub privado `vigneauuu/teclario` mediante sesión existente. La privacidad fue confirmada por metadatos del conector.
- Añadidas pruebas HTTP y documentación de continuidad. No se ha desplegado ni publicado un sitio público.

### Verificación final

- Python 3.14.9: ocho pruebas HTTP de integración aprobadas, última ejecución 7,147 s, sin avisos de conexiones sin cerrar. La prueba de progresión recorre las diez lecciones.
- Navegador integrado Chromium, viewport observado 1265 px: registro de cuenta desechable, primera lección 100%, recarga que recupera el desbloqueo, panel de progreso, logout/login que recupera progreso y preferencias.
- Segunda lección con un error inicial y corrección: 97,6% y resultado guardado; avance a tercera lección verificado.
- Calibración manual de KeyQ con guardado por botón; símbolo personalizado persistió tras recarga y login. Rutas ASUS y Lenovo comprobadas; los avisos de catálogo pendiente son visibles.
- Cambio ANSI/ISO independiente del idioma verificado; control de sonido cambia entre activado/desactivado. La percepción del volumen debe comprobarla una persona en su equipo.
- Consola del navegador sin errores en la revisión final. Captura de la práctica en preview.png.
- Una solicitud de viewport móvil no alteró el viewport observado; no se certificó visualmente móvil. El CSS adaptable existe, pero requiere una prueba real adicional.
- Cuenta de prueba y sus datos asociados eliminados. Interfaz restaurada a visitante, mapa latinoamericano sin personalizaciones y sonido activado.
- Servidor local iniciado con `python3 server.py`, solo en 127.0.0.1:8765; para próximas sesiones usar iniciar.sh o el comando del README. No hay servicio de autoinicio.

### Estado de continuidad y Git

El código, pruebas, imagen de vista previa y documentación se sincronizan con el repositorio privado. La carpeta incluye un checkout Git con el mismo historial que GitHub. La publicación de archivos usa el conector autenticado; la terminal no tiene credenciales GitHub configuradas. Para futuros push, usar el conector o iniciar sesión con un método estándar, sin guardar tokens en el repo. No confundir este punto con permisos de sudo.

Prioridad siguiente: catálogo verificable con fotos autorizadas/variantes y capas completas; después adaptar lecciones por distribución. Ver ANTIGRAVITY.md y ROADMAP.md. No se ha publicado un servicio accesible desde el celular ni desde otros equipos.

## 2026-11-06 · Segundo bloque: Teclea.io pública y tres modos

### Nueva solicitud y alcance

El usuario pidió nombre Teclea.io, acceso mediante enlace desde cualquier lugar, registro antes de entrar y tres modos: tutorial de teclado/manos, Solo por niveles y Online con duelos reales 1v1. Autorizó investigar beneficios de estudiante. El código debe continuar privado. Esto autoriza publicar el servicio, sustituyendo la restricción original de no desplegar.

### Investigación y decisiones

- GitHub Education de la cuenta conectada muestra «Start an application», sin Student Developer Pack activo confirmado. No se enviaron documentos, no se canjearon ofertas ni se contrataron pagos.
- Oferta oficial consultada: dominios .me de Namecheap y extensiones seleccionadas de Name.com; no se confirmó que incluyan .io. No se aseguró disponibilidad registral de teclea.io: RDAP rechazó las consultas. No se compró ni conectó dominio propio.
- Se eligió Sites/Cloudflare Worker + D1, con audiencia pública explícita y login propio por alias/contraseña, para no depender del notebook ni exigir ChatGPT a los visitantes.
- Se añadió Node 24.22.2 desde distribución oficial verificada por SHA256 en un directorio del usuario, sin sudo ni PATH global. Las dependencias están dentro del proyecto e ignoradas por Git. Python queda como legado, no servidor de la versión pública.
- Se conservó el historial Git privado y se añadió la integración de build Sites/Vinext, esquema/migración D1, API cloud y frontend ligero.
- El catálogo inicial de teclados mantiene sus límites; no se fabricaron fichas/modelos ni fotos.

### Implementación

- Pantalla de alta/login antes de la aplicación, nombre único y contraseña de al menos diez caracteres.
- Inicio con Tutorial/Solo/Online; tutorial completo por pasos, guía de manos y pequeña práctica, guardado por cuenta.
- Solo conserva diez niveles y sus desbloqueos.
- Salas 1v1 de dos miembros con código/enlace, confirmación de ambos, salida a +3 s, mismo texto, secuencias de eventos validadas y resultado compartido. Abandono y duración de 120 s.
- Polling del rival ~1 s y lotes de pulsaciones ~150 ms. No hay WebSockets, matchmaking ni ranking. Las métricas se congelan al final y se detienen timers cuando termina la carrera.
- Hash scrypt nativo con perfil OWASP de menor memoria para Worker; cookies HttpOnly/Secure y CSRF, control de Origin, validación y rate limiting persistente.

### Verificación local

- Ocho pruebas Node/SQLite aprobadas, cubriendo cuentas/sesiones, privacidad entre cuentas, todos los niveles, CSRF/Origin, salas de dos, cuenta atrás, duplicados, pulsaciones inválidas, ganador, abandono, empate/tiempo límite y rate limiting.
- Registro probado en Workerd con D1 local: scrypt nativo funciona en el runtime objetivo.
- Tutorial completado desde navegador, incluido ejercicio de teclas; recarga conserva finalización.
- Primera lección de Solo completada, resultado guardado y siguiente nivel desbloqueado.
- Dos sesiones independientes (127.0.0.1 y localhost) se unieron a la misma sala, avanzaron en el mismo texto y vieron el mismo ganador. No eran bots simulados por la UI; ambas usaron API real.
- Se observó el diseño estrecho y de escritorio en el navegador integrado. Se corrigió un espacio del titular en la vista estrecha y se redujo el redibujado periódico de la carrera.
- El CLI de preview cerró su entrada al ejecutarse sin terminal; se retuvo con PTY y se reprobó. La extensión Sites se actualizó durante el trabajo; se localizaron y usaron los helpers vigentes 1.1.4.
- La captura de la primera versión queda en legacy-preview.png; preview.png muestra los modos nuevos.

### Publicación y continuidad

Sitio registrado una sola vez, con identidad persistida en configuración heredada retirada y audiencia pública. URL asignada: [espejo heredado retirado]. Empaquetado y comprobación alojada se registran en el siguiente cierre de este bloque. No confundir URL asignada con dominio .io propio, ni pruebas de preview con pruebas alojadas.

## 2026-11-06 · Tercer bloque: Continuación en Antigravity, verificación alojada, capas del teclado y opciones de dominio

### Solicitud

Terminar lo que quedó pendiente tras cortarse por límite de uso, evitar el enlace dominio heredado y evaluar `teclea.io`, un dominio más económico o alternativas gratuitas (Vercel, Cloudflare o beneficios de estudiante).

### Acciones y verificaciones

1. **Verificación del sitio publicado (`scripts/smoke-live.mjs`):**
   - Se ejecutó la prueba de humo completa contra `[espejo heredado retirado]`, que había quedado interrumpida al cortarse la sesión anterior.
   - Resultado `200 OK`: acceso público anónimo sin sesión de ChatGPT, registro de dos cuentas (`qa_live_*`), cookie `HttpOnly; Secure`, guardado y recuperación de preferencias/tutorial y lección 1 de Solo, aislamiento entre cuentas y duelo 1v1 completo con cuenta atrás, validación de pulsaciones y ganador compartido.
2. **Capas avanzadas del teclado y catálogo de referencia (`web/keyboards.js`, `web/app.js`, `web/style.css`):**
   - Añadidas capas `Shift` y `AltGr` e indicadores visuales de **teclas muertas** (acentos/diacríticos) en los nueve mapas del catálogo.
   - Selector interactivo de capa (`Capa base`, `⇧ Shift`, `AltGr / ⌥`) en *Mi teclado* con calibración independiente por capa (`code`, `shift:code`, `altgr:code`).
   - Ampliadas las fichas orientativas por marca (notebook de referencia (eliminado del catálogo público), Lenovo, HP, Apple) manteniendo clara la separación entre marca comercial, geometría física (ISO/ANSI) y distribución del sistema.
3. **Gestión de datos de cuenta (`cloud/api.mjs`, `web/app.js`, `cloud/tests/api.test.mjs`):**
   - Añadidos endpoints `/api/account/export` y `/api/account/delete` (con confirmación explícita de usuario y borrado en cascada en D1/SQLite) y botones en *Mi progreso*.
   - Actualizado `scripts/smoke-live.mjs` para limpiar las cuentas temporales al terminar cuando el endpoint está presente.
   - `npm test` (8 pruebas de integración sobre SQLite real) y `npm run build` aprobados en local.
4. **Investigación de dominio y enlace limpio sin dominio heredado:**
   - Consultados registros DNS para variantes de `teclea`:
     - **Libres (NXDOMAIN en DNS, sujeto a verificación en registrador):** `teclea.io`, `teclea.live`, `teclea.tech`, `teclea.software`, `teclea.studio`, `teclea.codes`, `teclea.xyz`, `teclea.online`, `teclea.site`, `tecleando.me`, `tecleando.dev`.
     - **Ocupados (con servidores NS activos):** `teclea.com`, `teclea.cl`, `teclea.me`, `teclea.dev`, `teclea.app`.
   - `teclea.io` cuesta ~$43–$48 USD/año (Cloudflare Registrar / Porkbun) y no entra en los cupones gratuitos del GitHub Student Developer Pack.
   - Con **GitHub Student Developer Pack** (requiere activar la solicitud en `education.github.com/pack` con correo institucional o certificado de alumno regular):
     - **Name.com** regala 1 año en extensiones como `.live`, `.software`, `.studio` (ej. **`teclea.live`** o **`teclea.studio`**).
     - **.TECH** regala 1 año de dominio `.tech` (ej. **`teclea.tech`**).
     - **Namecheap** regala 1 año de `.me` (ej. **`tecleando.me`**, ya que `teclea.me` tiene NS activos).
   - **Alternativa 100 % gratuita e inmediata sin tarjeta ni dominio comprado:** desplegar este mismo Worker + D1 en una cuenta propia de Cloudflare (`npx wrangler login` y `npx wrangler deploy`) para obtener **`https://teclea.<tu-subdominio>.workers.dev`**, o en Vercel (`https://teclea.vercel.app`), eliminando por completo dominio heredado de la URL.
5. **Adaptación lista para Vercel (`vercel.json`, `api/teclea.mjs`, `cloud/vercel-entry.mjs`, `cloud/db-adapter.mjs`):**
   - Matías eligió la opción de **Vercel** (`teclea.vercel.app`) para guardar los cupones del Student Pack para un próximo proyecto.
   - Se implementó `api/teclea.mjs` y `vercel.json` junto con `cloud/db-adapter.mjs`, que soporta tanto una base SQLite/libSQL persistente en la nube mediante **Turso** (`TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`, con auto-migración inicial desde `drizzle/`) como fallback inmediato a `node:sqlite` en `/tmp/teclea-vercel.sqlite`.
   - 9 pruebas de integración en `npm test` aprobadas (incluyendo prueba del handler de Vercel) y `npm run build` verificado.
6. **Despliegue en producción en Vercel (`https://teclea-io.vercel.app`) y prueba en vivo:**
   - Autenticado el CLI de Vercel con la cuenta `vigneauuu` (equipo `matiu3`, plan Hobby).
   - Creado y desplegado el proyecto `matiu3/teclea` con `.vercelignore` y `includeFiles: "{web,drizzle,cloud}/**"`.
   - Asignado el dominio público **`https://teclea-io.vercel.app`** al proyecto (`vercel domains add teclea-io.vercel.app teclea`).
   - Ejecutada y aprobada `node scripts/smoke-live.mjs https://teclea-io.vercel.app`: página anónima `200 OK`, registro de dos cuentas, cookies `HttpOnly; Secure`, guardado de tutorial y lección 1 de Solo, aislamiento de cuentas, duelo 1v1 con ganador compartido y borrado automático de las cuentas de prueba al finalizar.

## 2026-11-06 · Cuarto bloque: Rediseño de flujo (Elige tu teclado → Mecanografía / Jugar), manos translúcidas superpuestas y curso completo de 18 clases

### Solicitud

Rediseñar la experiencia general:
1. Pantalla de inicio de sesión más grande.
2. Al entrar, ir directo a **Elige tu teclado** con opciones gráficas claras donde sí o sí esté el teclado del usuario.
3. Pantalla principal con dos modos directos: **Mecanografía** y **Jugar**.
4. En **Mecanografía**, un curso completo de principio a fin (hasta escribir párrafos grandes con tildes, comas, puntos, mayúsculas y números), con **manos semitransparentes superpuestas encima del teclado** que muevan gráficamente el dedo correspondiente a cada tecla, y manejo 100 % por teclado sin necesidad de usar el mouse para enfocar el cuadro de texto ni buscar el botón de continuar (avanzar con **Enter ↵**).

### Implementación y despliegue

- **Login ampliado (`web/app.js`, `web/style.css`):** tipografía, inputs y botones más grandes (`btn-xl`) con autofoco inicial.
- **Paso inicial obligatorio «Elige tu teclado» (`prefs.keyboardChosen`):** muestra 4 tarjetas gráficas grandes con mini-teclado ISO/ANSI y anclas F/J (`Español Latam ISO`, `Español Latam ANSI`, `Español España ISO`, `Inglés US ANSI`), además del desplegable por marca (`ASUS`, `Lenovo`, `HP`, `Apple`, etc.), selector de capas (`Base`, `Shift`, `AltGr`) y calibración tecla a tecla. Se confirma con `Enter ↵` o con el botón principal.
- **Dos modos principales (`homePage`):** tarjetas grandes para **Mecanografía** (curso completo de 18 clases) y **Jugar** (duelos 1v1).
- **Curso completo de 18 clases en 7 unidades (`cloud/lessons.json`):**
  - Unidad 1 (Clases 1–4): Fila guía (`F J`, `D K S L`, `A Ñ G H` y palabras reales).
  - Unidad 2 (Clases 5–7): Fila superior (`R U T Y`, `E I W O`, `Q P`).
  - Unidad 3 (Clases 8–9): Fila inferior (`V B N M`, `C X Z`).
  - Unidad 4 (Clases 10–11): Mayúsculas con Shift cruzado y signos de puntuación (`, . ;`).
  - Unidad 5 (Clases 12–13): Tildes y acentos del español (`á é í ó ú`) guiando primero la tecla muerta (`´`) y luego la vocal, más `¿? ¡!`.
  - Unidad 6 (Clases 14–15): Números `0–9`, fechas, paréntesis y porcentajes.
  - Unidad 7 (Clases 16–18): Párrafos grandes completos integrando letras, tildes, signos, mayúsculas y cifras.
- **Manos translúcidas superpuestas (`handsOverlaySvg`, `updateHandsOverlay`, `resolveExpectedStroke`):**
  - Silueta SVG con opacidad suave posicionada directamente encima del teclado (`.keyboard-stage`).
  - Calcula en cada carácter la tecla objetivo (y el `Shift` de la mano contraria si es mayúscula/símbolo, o la tecla muerta `´` antes de la vocal acentuada) y estira dinámicamente el dedo activo desde su tecla base hasta el centro exacto de la tecla que hay que pulsar.
- **Flujo sin mouse:** el área de escritura toma foco automáticamente al abrir la clase o al presionar cualquier tecla; `Tab` reinicia la clase; al completar la lección, basta con presionar **`Enter ↵`** para pasar a la siguiente clase.
- **Verificación y publicación:** `npm test` (9/9 pasando con las 18 lecciones), `npm run build`, despliegue en producción a **`https://teclea-io.vercel.app`** y prueba en vivo `node scripts/smoke-live.mjs https://teclea-io.vercel.app` aprobada.

## 2026-11-06 · Quinto bloque: corrección de duplicados, interfaz sin barra lateral y estado de la base en Vercel

- **Duplicados de usuario:** el registro con un nombre existente (sin importar mayúsculas) responde 409 con `El usuario "<nombre>" ya existe. Inicia sesión o elige otro nombre.` Verificado en vivo contra `https://teclea-io.vercel.app` (200 la primera vez, 409 la segunda; cuenta de prueba borrada después).
- **Interfaz:** eliminada la barra lateral. Tras iniciar sesión solo hay dos mitades de pantalla (Mecanografía / Jugar). «Elige tu teclado» aparece al entrar a Mecanografía la primera vez; dentro hay una franja superior mínima (Mecanografía, Jugar, Teclado, progreso, Salir) y un selector de clase.
- **Intento fallido y revertido:** hacer que Vercel hiciera de proxy hacia el Worker dominio heredado falló (Cloudflare devuelve 403 «DNS points to prohibited IP» a peticiones desde Vercel). Se eliminó ese código; Vercel vuelve a usar `cloud/db-adapter.mjs` directamente.
- **LÍMITE IMPORTANTE:** sin `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN`, Vercel guarda las cuentas en `/tmp` (SQLite), que **se borra cuando la función serverless se reinicia**. Cuentas y progreso NO son permanentes todavía.
- **Pendiente para persistencia:** aceptar los términos de Turso en el navegador (`https://vercel.com/matiu3/~/integrations/accept-terms/tursocloud?source=cli`) y luego correr `vercel integration add tursocloud/database --name teclea-db` en la carpeta del proyecto; después `vercel deploy --prod --yes`. El adaptador crea las tablas solo.
- GitHub: los commits están locales; la terminal no tiene credenciales para `git push`.

### Actualización: Turso activado (19:02)
- Aceptados los términos por Matías; `vercel integration add tursocloud/database --name teclea-db` creó la base `teclea-db` y conectó `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` al proyecto `teclea`. `.env.local` (ignorado por Git) contiene esas claves; no subirlo.
- Redeploy en `https://teclea-io.vercel.app` y prueba en vivo: registro 200, duplicado 409 con mensaje claro, login 200, borrado 200. **Las cuentas en Vercel ahora usan base permanente (Turso).** No se verificó aún que sobrevivan a un reinicio en frío tras horas de inactividad; conviene revisar mañana con una cuenta real.

## 2026-11-06 · Sexto bloque: manos vectoriales realistas de mecanografía y calibración exacta

- **Reemplazo y calibración del overlay de manos (`web/hands.svg`, `web/app.js`, `web/style.css`):**
  - Se eliminó el trazado esquemático primitivo anterior y se integró el sistema de posturas vectoriales anatómicas (`web/hands.svg`, derivado de `vkeyboardhand` bajo licencia MIT).
  - **Corrección de CSP y transparencia («manos negras»):** la cabecera `Content-Security-Policy: style-src 'self'` bloqueaba la etiqueta `<style>` interna del SVG y los atributos `style="display: none"`, provocando que los trazos se dibujaran con el relleno negro por defecto de SVG (`#000000`) y se apilaran las 58 posturas. Se eliminaron todas las etiquetas `<style>` y atributos `style` en línea de `web/hands.svg`, trasladando las reglas a `web/style.css` (`.hand-pose`, `.pose-active`, `.st1` con `fill: #f8f9f3; fill-opacity: 0.34`, `.st2` en verde pizarra `#2c4a3a` con opacidad `0.66`, `.st5` en verde bosque `#1b5e37` de `3.6px`).
  - **Alineación exacta sobre cada tecla:** se extrajo la coordenada exacta de la yema/uña activa (`data-tip-x`, `data-tip-y`) de las 56 posturas activas y se calibraron las manos en reposo sobre `A-S-D-F` y `J-K-L-Ñ`. En `updateHandsOverlay(stroke)` se mide la posición real de la tecla objetivo en el DOM (`getBoundingClientRect()`) y se aplica una transformación SVG (`transform="translate(...) scale(1.68, 1.50)"`) junto con un anillo indicador (`#finger-press-dot` y `#finger-mod-dot`) para que la yema del dedo que teclea caiga siempre en el centro exacto de la tecla correspondiente sin tapar la lectura del teclado.
- **Servicio y empaquetado:**
  - Servido como recurso estático `/hands.svg` tanto en Vercel (`cloud/vercel-entry.mjs`) como en Cloudflare Worker (`worker/index.ts`), con precarga en `boot()`.
- **Verificación:**
  - Pruebas unitarias de cloud: `npm test` (9/9 pruebas pasando).
  - Compilación de producción: `npm run build` sin errores.
  - Despliegue en producción en Vercel: `npx vercel deploy --prod --yes` hacia `https://teclea-io.vercel.app`.

## 2026-11-06 · Séptimo bloque: gráfica superior limpia de nivel y escritura fluida con errores en rojo (`←` / `⌫`)

- **Interfaz limpia sin ruido visual ni saltos de teclado (`web/app.js`, `web/style.css`):**
  - Se eliminaron los paneles diagnósticos y avisos emergentes que añadían ruido visual o desplazaban el teclado hacia abajo al equivocarse.
  - Arriba de la tarjeta de práctica se muestra una **gráfica horizontal compacta de los 18 niveles** (`.level-graph` / `.level-track`) indicando en qué nivel y unidad va el usuario sin mover el layout.
- **Escritura continua con letras equivocadas visibles y retroceso múltiple (`typedChars`, `stepBack`):**
  - Al equivocarse de tecla (por ejemplo, poner `j` y luego `k`), el cursor no se queda clavado: escribe `j` y `k` en rojo (`.wrong`) en cada posición y sigue avanzando.
  - Si te equivocas varias veces seguidas (p. ej. 3 letras), presionas 3 veces la flecha a la izquierda (`←`) o Borrar (`⌫`) para retroceder 3 posiciones y escribir las letras correctas, sin que el teclado se mueva ni un píxel hacia abajo.
- **Verificación y publicación:**
  - `npm test` (9/9 pasando), `npm run build`, despliegue en producción en `https://teclea-io.vercel.app`, prueba de humo en vivo `scripts/smoke-live.mjs` y sincronización con GitHub (`origin/main`).


## 2026-11-29 · Octavo bloque: Pulido integral v3 (Modo Invitado, Test de Velocidad, Tema Oscuro, Duelo 1v1 y correcciones de fondo)

### Solicitud

Dejar **Teclea.io** terminado, limpio, útil y entretenido en todos los ámbitos para presentarlo como proyecto insignia de portafolio: corregir placeholder personal en el login, relajar el largo mínimo de contraseña acorde al contexto, eliminar fricción de entrada y arreglar detalles rotos o incompletos.

### Cambios implementados

- **Autenticación y Modo Invitado (`cloud/api.mjs`, `web/app.js`):**
  - Reemplazado el placeholder personal del usuario por un ejemplo genérico (`ej: ana_teclas`).
  - Reducido el mínimo de contraseña de 10 a **4 caracteres** (`4–128`) con botón Ver/Ocultar.
  - Añadido **Modo Invitado** (`Probar sin cuenta`) con persistencia local y migración automática de progreso y preferencias al crear una cuenta.
  - Soporte real para enlaces de invitación `?sala=CODIGO` (auto-ruteo a Duelo 1v1 al iniciar sesión o registrarse).
- **Bug crítico de guardado de intentos corregido (`web/app.js`, `cloud/api.mjs`):**
  - Eliminado el guardado de claves `p_*` dentro de `prefs.custom` (que disparaba HTTP 400 `'Símbolo inválido.'` al exceder 8 caracteres); ahora se persiste directamente mediante `/api/attempt` y el backend filtra cualquier clave `p_*` heredada.
- **Nuevo módulo Test de Velocidad / Modo Libre (`web/speed.js`, `cloud/vercel-entry.mjs`, `worker/index.ts`):**
  - Modos `15s`, `30s`, `60s`, `25 pal.` y `50 pal.` con corpus **Español**, **Tildes y signos** y **Código (JS/Python)**.
  - Scroll automático sin saltos, soporte de teclas muertas (`compositionend`), métricas en vivo, récords personales persistidos en `freeStats` y **gráfica SVG de PPM + errores** compatible con CSP estricta (`style-src 'self'`).
- **Mejoras en Mecanografía, Teclado y Duelo 1v1 (`web/app.js`, `web/online.js`, `cloud/race.mjs`, `web/style.css`):**
  - Expandido `RACE_TEXTS` de 3 a **12 textos en español** con tildes correctas; reemplazo del `<textarea>` visible en duelos por escritura directa, soporte de `compositionend`, resaltado del teclado en vivo, botones separados **Copiar código** / **Copiar enlace** y revancha (**Nueva sala 1v1**).
  - Corrección de `AltGr` en manos vectoriales (`hand-alt-right`), toggle **Manos: Sí/No**, selector de sonido **Suave / Mecánico / Silencio**, probador de teclas físicas en *Mi teclado*, tema **Claro / Oscuro** (`[data-theme="dark"]`), notificaciones flotantes (`#toast-root`) y modal `<dialog>` nativo para eliminar cuenta en lugar de `window.prompt()`.
  - Reescritura completa de `web/style.css` eliminando todo CSS muerto y asegurando salto de línea exclusivamente por palabra completa en las zonas de escritura.

### Verificación

- `npm test`: 9/9 pruebas de integración aprobadas (incluyendo validación de contraseña de 4 caracteres, `freeStats`, filtrado `p_*`, `/speed.js` y ausencia de usuarios personales en assets).
- `npm run build`: compilación limpia de `vinext`.
- Inspección visual en navegador sobre todas las vistas (Auth, Modo Invitado, Hub 3 tarjetas, Tema Oscuro, Teclado, Mecanografía con manos SVG y errores en rojo, Test de Velocidad hasta gráfica SVG final, Duelo 1v1 y modal de eliminación): 0 errores de consola y 0 violaciones CSP.

## 2026-11-30 · Duelo 1v1

- La cuenta regresiva 3–2–1 y la señal «¡YA!» se dibujan sobre la arena con el reloj compartido del servidor. En móvil la señal queda visible aunque el texto esté más abajo.
- Los dos carriles muestran el avance, la velocidad y la precisión de cada jugador. La diferencia de caracteres permite ver quién va adelante.
- El texto usa el mismo marcado de corrección que Mecanografía. Los errores quedan visibles en rojo y se borran individualmente con retroceso. El servidor conserva el avance correcto y el conteo de errores.
- El duelo comparte el teclado por distribución, el resaltado de modificadores y la opción de manos de Mecanografía. En pantallas táctiles, tocar el texto activa el teclado del dispositivo.
- Verificado con las pruebas cloud, el build y una carrera completa con dos navegadores sobre SQLite aislado, con entrada de escritorio y móvil emulado.

## 2026-12-20 · Auditoría integral en 5 bloques (Limpieza, Seguridad, Modularización, Visual/Móvil y Producto)

### Cambios ejecutados por bloques (commits separados)

1. **Bloque 1 · Limpieza y arquitectura única (`e53752f`):**
   - Eliminado todo el scaffolding ajeno a Teclea.io (`app/`, `components/ui/`, `hooks/`, `lib/`, `examples/`, `vendor/`, `public/`, `worker/`, `tests/`, `server.py`, `.openai/hosting.json`, configuraciones Next/Vite/Wrangler/Tailwind).
   - Unificado el despliegue a **Vercel + Turso** (con servidor local ligero `scripts/dev-server.mjs` y verificador `scripts/verify-build.mjs`).
   - Movido `ANTIGRAVITY.md` a `docs/ANTIGRAVITY.md` (manteniendo `AGENTS.md` en raíz para carga automática), añadida licencia **MIT** (`LICENSE`) y purgadas todas las rutas locales, referencias al notebook personal y URLs del espejo heredado.
2. **Bloque 2 · Seguridad y backend (`df5d6ec`):**
   - Política de contraseña elevada a **8–128 caracteres** con el mismo mensaje exacto en cliente y servidor.
   - Añadida migración `drizzle/0001_recovery_codes.sql` y endpoints de **recuperación de contraseña** (`/api/account/recover`), cambio de contraseña (`/api/account/password`) y rotación de código de respaldo (`/api/account/recovery-code`), con invalidación de sesiones previas y aplicación incremental automática en `cloud/db-adapter.mjs`.
   - Etiquetadas todas las métricas de Aprender y Velocidad como **marcas personales** (sin ranking global).
   - Añadido tope por sala en polling (`90/min` en `duels/state`, `360/min` en `duels/input`), tope de salas activas (`200`) y limpieza proactiva de salas viejas/expiradas, sesiones caducadas y límites vencidos para proteger almacenamiento en Turso.
3. **Bloque 3 · Calidad de código y CI (`f04d8ec`):**
   - Modularizado `web/app.js` (de 1.830 líneas) en módulos ES dedicados: `web/metrics.js`, `web/dom.js`, `web/auth.js`, `web/keyboard-ui.js`, `web/lessons.js`, `web/progress.js`, `web/speed.js`, `web/online.js` y orquestador `web/app.js`.
   - Reemplazados todos los `innerHTML` dispersos por el helper único `renderHtml()` con escape automático (`html\`...\``) en `web/dom.js`.
   - Consolidados bloques duplicados en `web/style.css` (`@media (max-width: 560px)` y `@media (prefers-reduced-motion: reduce)`).
   - Añadido workflow CI de GitHub Actions (`.github/workflows/ci.yml`: lint + test + build) y suite unitaria `cloud/tests/metrics.test.mjs` (WPM, precisión, desbloqueo secuencial, escape XSS y gráfica SVG).
4. **Bloque 4 · Visual, accesibilidad y móvil (`92b4c26`):**
   - Navegación rediseñada a **4 ítems** con íconos SVG semánticos (`Aprender`, `Velocidad`, `Duelo`, `Progreso`) en cabecera de escritorio y **barra inferior fija** en móvil; **Mi teclado** integrado dentro de **Ajustes**.
   - Inicio enfocado en **una acción principal grande** (`Continuar clase X` con barra de progreso del curso) y modos secundarios compactos abajo.
   - Contraste subido a **WCAG AA (≥ 4.5:1)** en temas claro y oscuro; detección automática de teclado por idioma sin paso obligatorio bloqueante; animaciones suaves de acierto/error; gráfica SVG de PPM y botón grande **Reintentar** en el resumen final de cada clase.
   - Regenerada `docs/preview.png` con datos limpios (`ana_teclas`, 18 clases) y creado `docs/duel-demo.gif` desde un duelo 1v1 real en vivo.
5. **Bloque 5 · Producto y repositorio:**
   - Landing inicial con **prueba interactiva de 10 segundos** antes del registro, tema oscuro y preferencia explícita de **Menos movimiento** (`reducedMotion` persistida y aplicada vía `data-motion="reduce"`).
   - Renombrado el repositorio privado en GitHub a **`vigneauuu/teclea-io`** para unificar el nombre del proyecto a **Teclea.io**.

### Verificación

- `npm run lint`: 0 errores, 0 advertencias.
- `npm test`: 17/17 pruebas pasando (`cloud/tests/api.test.mjs` + `cloud/tests/metrics.test.mjs`).
- `npm run build`: 14 assets verificados, 18 lecciones, 2 migraciones SQL, 21 módulos JS/MJS válidos.
- Navegador real en **escritorio (1280×800)** y **móvil (390×844)**: demo en portada, validación cliente de 8 caracteres, modo invitado sin bloqueo de teclado, curso completo clase 1 con gráfica SVG de PPM, Ajustes + Mi teclado + tema oscuro, y certificación móvil con `overflow: false` (`scrollWidth === 390`), teclado visual contenido (`332px` dentro de `390px`) y botones/barra inferior ≥ 44 px.

