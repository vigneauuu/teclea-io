# Continúa Teclea.io desde aquí

## Dirección vigente

Matías pidió un tutor de mecanografía atractivo e interactivo, con niveles y catálogo visual de teclados por notebook/modelo. El nombre inicial era Teclario. En el segundo bloque cambió el nombre a **Teclea.io** y pidió que cualquier persona pueda entrar mediante un enlace público, registrarse con usuario único/contraseña y elegir tres modos: **Tutorial, Solo y Online 1v1**.

El servicio puede ser público; **el código de GitHub sigue privado**. La instrucción inicial de «no desplegar todavía» quedó sustituida por la autorización explícita de este segundo bloque. No comprar un dominio ni contratar planes de pago sin precio y autorización concretos.

## Estado actual

- Carpeta: `/home/matias/Proyectos/teclario` (se conserva ruta/historial).
- GitHub privado: `https://github.com/vigneauuu/teclario`.
- Sitio principal (Vercel): **`https://teclea-io.vercel.app`** (proyecto `matiu3/teclea`, también accesible en `https://teclea-tau.vercel.app`).
- Sitio secundario (Worker D1): `https://teclea.beigebadge5.chatgpt.site` (ver estado definitivo en docs/SESIONES.md).
- Sites ID: copiar literalmente de `.openai/hosting.json`; ya está registrado. **No crear otro sitio.**
- Pantalla de acceso con pestañas Crear cuenta / Iniciar sesión, placeholder genérico (`ej: ana_teclas`), contraseña accesible desde **4 caracteres** con botón Ver/Ocultar y **Modo invitado** para probar sin registro (con migración automática del progreso local al crear cuenta).
- Inicio con **3 modos principales**: **Mecanografía** (18 clases en 7 unidades), **Test de Velocidad** (`web/speed.js`: `15s/30s/60s/25/50 pal.`, Español/Tildes/Código, gráfica SVG de PPM y récords) y **Duelo 1v1** (`web/online.js`: 12 textos en español, enlace `?sala=` con auto-ingreso, escritura directa sin textarea visible, copiar código/enlace y revancha).
- Tema **Claro** (crema/verde bosque/lima por defecto) y **Oscuro** (`[data-theme="dark"]`), botón para mostrar/ocultar manos, síntesis de sonido **Suave / Mecánico / Silencio**, notificaciones flotantes sin saltos de diseño y modal `<dialog>` accesible para eliminar cuenta.
- **Mecanografía:** curso completo de principio a fin con **18 clases progresivas en 7 unidades** (1: Fila guía `F J D K S L A Ñ G H`; 2: Fila superior `QWERTY`; 3: Fila inferior `ZXCVBNM`; 4: Mayúsculas con Shift cruzado y puntuación; 5: Tildes/acentos `á é í ó ú` y `¿? ¡!`; 6: Números `0-9` y símbolos; 7: Párrafos largos completos).
- **Manos translúcidas superpuestas sobre el teclado (`#hands-wrapper`):** silueta SVG semitransparente encima del teclado que adapta dinámicamente cada dedo, `Shift` contrario y `AltGr` (`hand-alt-right`) sobre la coordenada real de la tecla objetivo.
- **Cero mouse en práctica:** foco automático al abrir la clase o al pulsar cualquier tecla; `Tab` reinicia la clase al instante; al terminar la clase basta con pulsar **`Enter ↵`** para pasar a la siguiente (o repetir si no alcanzó la precisión meta).
- Online: salas privadas por código/enlace, máximo dos personas, ambos listos, cuenta regresiva 3–2–1 y señal «¡YA!» en la arena, carriles con avance y diferencia en caracteres, teclado de Mecanografía con manos según preferencias y errores visibles que se corrigen con retroceso. El servidor valida el avance y el resultado compartido. Límite de carrera de 120 s.
- Cuentas y estado en Turso Cloud (en Vercel) y compatible con D1 alojada; la laptop no sirve tráfico público.
- Catálogo inicial de nueve mapas orientativos; NO cubre todos los notebooks ni combinaciones de teclas.

## Arquitectura y ejecución

Se añadió un Worker Cloudflare con D1 por el requisito de alojamiento público persistente. El build conserva la integración de Sites/Vinext. `web/` sigue siendo la UI ligera y `worker/index.ts` la sirve junto con la API; `cloud/` contiene reglas y autenticación. `db/schema.ts` genera migraciones Drizzle.

Node 22.13+; probado con 24.22.2. En el equipo original Node está instalado sin modificar PATH global en `/home/matias/.local/share/teclea-runtime/node-v24.22.2-linux-x64/bin`. Añadirlo al PATH de la terminal o usar iniciar.sh. No instalar otro Node global por defecto.

```sh
npm ci
npm test
npm run build
npm start -- --port 8766
```

Una instalación nueva necesita aplicar las migraciones locales una vez; ver README. Las bases local/alojada/Python son independientes. No copiar datos de usuarios entre ellas sin una decisión y migración explícitas. `server.py` es legado y no implementa duelos; no usarlo como punto de entrada de la versión actual.

## Publicación

Leer la habilidad Sites disponible en el entorno y docs/DESPLIEGUE.md. Usar el project_id existente, credenciales de fuente cortas mediante stdin y el flujo de empaquetado/deploy. No escribir tokens en archivos ni pasarlos por argumentos de shell. La fuente de Sites y GitHub deben conservar árboles coherentes. El conector GitHub está autorizado; la terminal original no tiene credenciales GitHub.

El sitio tiene audiencia pública por petición expresa. Mantener esa audiencia. El login propio usuario/contraseña es también petición expresa; no sustituirlo por una cuenta obligatoria de ChatGPT. La fuente y las bases nunca se hacen públicas por exponer la interfaz.

## Seguridad y límites

Scrypt N=16384/r=8/p=5 (perfil OWASP de menor memoria para Worker), sal aleatoria y hash versionado. Tokens opacos de 256 bits, solo digest en D1. Cookie HttpOnly/SameSite=Lax/Secure en HTTPS y CSRF en escrituras. Login/creación de salas con límites persistentes. Nunca registrar passwords/cookies.

Los duelos validan eventos ordenados, caracteres y velocidad imposible; no se consideran invulnerables a bots. El progreso de Solo sigue declarado por el cliente. No hay recuperación de contraseña, borrado/exportación de cuenta en UI ni auditoría externa. No añadir premios/ranking/certificación con el nivel de integridad actual.

El polling del rival es aproximadamente 1 s; envío de pulsaciones agrupadas ~150 ms. No afirmar que usa WebSockets. Para escalar, evaluar Durable Objects/WebSockets con métricas de consumo y pruebas de reconexión.

## Siguiente trabajo

0. Vercel ya usa Turso (`teclea-db`) para cuentas permanentes y silueta de manos vectoriales realistas (`/hands.svg`).
1. [x] Verificado acceso público y prueba de humo completa (`scripts/smoke-live.mjs`) sobre el sitio alojado.
2. [x] Añadidas capas `Shift` y `AltGr`, indicador de teclas muertas y fichas orientativas por marca en `web/keyboards.js` y `web/app.js`.
3. [x] Añadida exportación (JSON) y eliminación de cuenta con borrado en cascada (`/api/account/export`, `/api/account/delete`).
4. [x] Desplegado en producción en **Vercel** bajo **`https://teclea-io.vercel.app`** (`vercel.json`, `api/teclea.mjs`, `cloud/vercel-entry.mjs`, `cloud/db-adapter.mjs`) y verificado con `node scripts/smoke-live.mjs https://teclea-io.vercel.app` (200 OK, registro, progreso, duelo 1v1 y borrado de cuentas de prueba). Base de datos permanente con Turso Cloud integrada.
5. [x] Superposición de manos vectoriales anatómicas realistas (`web/hands.svg`, `web/app.js`, `web/style.css`) con baja opacidad y animación por tecla para todo el abecedario, números y signos.
6. [x] Gráfica superior compacta de nivel (`.level-graph` con los 18 niveles) y escritura continua donde las letras equivocadas quedan escritas en rojo (`.wrong`) sin empujar el teclado hacia abajo, permitiendo retroceder tantas posiciones como errores hayas cometido con `←` o `⌫`.
7. Adaptar ejercicios por posición para QWERTZ/AZERTY/Dvorak/Colemak; el curso inicial sigue siendo QWERTY/español.
8. Completar fotografías propias/licenciadas de modelos físicos y mejorar online con historial de partidas y matchmaking.

## Contexto del producto

Ver docs/PRODUCTO.md (idea original y cambios), docs/ROADMAP.md, docs/CATALOGO.md, docs/DECISIONES.md, docs/SEGURIDAD.md y docs/SESIONES.md. Interfaz en español, crema/verde/lima, sonido discreto, foco visible y Tab accesible. Matías prefiere avance autónomo y avisos honestos sobre lo pendiente.
