# Teclea.io

**Encuentra tu ritmo. Tutorial, práctica por niveles y duelos 1v1.**

Escuela de mecanografía en español. Antes llamada Teclario; el repositorio conserva ese nombre para mantener su historial.

Sitio público principal (Vercel): **https://teclea-io.vercel.app** (también en `https://teclea-tau.vercel.app` y en el espejo Worker `https://teclea.beigebadge5.chatgpt.site`). Cualquier persona puede abrir el enlace y crear su cuenta con usuario único y contraseña. El código continúa en [GitHub privado](https://github.com/vigneauuu/teclario).

> `Teclea.io` es el nombre de la aplicación. El dominio `teclea.io` no se ha comprado ni conectado; su disponibilidad registral no está confirmada. El enlace anterior es el alojamiento del proyecto.

![Los tres modos de Teclea.io](docs/preview.png)

## Los tres modos

- **Mecanografía (18 clases en 7 unidades):** selector visual de teclado (ISO/ANSI, capas Base/Shift/AltGr y calibración tecla a tecla), manos vectoriales translúcidas superpuestas en tiempo real, sonido suave o mecánico, precisión objetivo y desbloqueo secuencial.
- **Test de Velocidad (Modo Libre):** pruebas rápidas de `15s`, `30s`, `60s`, `25` o `50` palabras con corpus en **Español**, **Tildes y signos** y **Código (JS/Python)**, récords personales y gráfica SVG de PPM al terminar.
- **Duelo 1v1 Online:** salas privadas por código de 6 caracteres o enlace directo (`?sala=CODIGO`), confirmación mutua, cuenta atrás de 3 s, 12 textos en español con tildes, avance validado en servidor y opción de revancha inmediata.

También se puede **probar sin cuenta (modo invitado)** guardando el avance en el navegador y migrándolo automáticamente al crear una cuenta (usuario + contraseña desde 4 caracteres). Las cuentas registradas en Vercel persisten en **Turso Cloud** (libSQL/SQLite), y el código continúa compatible con Cloudflare Worker + D1. No existe recuperación de contraseña todavía.

## Catálogo: alcance real

Nueve mapas iniciales orientativos; selección ANSI/ISO por separado y personalización de símbolos base. El catálogo completo de modelos, imágenes verificadas, JIS/ABNT2 y capas Shift/AltGr sigue en desarrollo. No se debe presentar como soporte universal. [Detalles](docs/CATALOGO.md).

## Arquitectura

- `web/`: interfaz ligera en JavaScript/CSS, sin React enviado para la práctica.
- `worker/index.ts`: entrada Cloudflare Worker y entrega de assets, integrada con el build de Sites/Vinext.
- `cloud/api.mjs`: cuentas, sesiones, progreso y salas 1v1.
- `cloud/security.mjs`: scrypt, sesiones y comparación segura.
- `cloud/race.mjs`: validación de eventos y reglas del duelo.
- `db/schema.ts` y `drizzle/`: esquema y migraciones D1 versionadas.
- `.openai/hosting.json`: identidad del sitio y binding `DB`; no contiene secretos.
- `server.py` y `tests/`: prototipo Python anterior, conservado como referencia y pruebas de la versión local original. **No es el servidor de la versión online.**

## Desarrollo local

Node.js 22.13+ (probado con 24.22.2), npm y Git. Las dependencias se instalan dentro del proyecto.

```sh
npm ci
npm run build
```

Solo la primera vez, aplica la migración inicial a la base **local**:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_shocking_otto_octavius.sql
```

Después:

```sh
npm start -- --port 8766
```

Abre http://127.0.0.1:8766. En el equipo original también está `./iniciar.sh`. La base local es distinta de la alojada: las cuentas creadas localmente no se copian a producción. El servidor local debe conservar su terminal abierta. La web pública funciona de forma independiente.

## Pruebas

```sh
npm test
```

Ocho pruebas de integración del backend cloud con SQLite real: cuentas, seguridad, niveles, aislamiento, salas, cuenta atrás, pulsaciones, repetición de solicitudes, ganador, abandono y tiempo límite. También se validó un duelo desde dos sesiones de navegador sobre el runtime Workerd/D1 local. [Informe](docs/PRUEBAS.md).

Los duelos son amistosos por invitación. El rival se sincroniza aproximadamente cada segundo mediante polling; las pulsaciones se envían agrupadas y el servidor valida orden, texto y resultado. Aún no hay matchmaking público, ranking ni protección contra automatización sofisticada.

## Publicar y continuar

Seguir el flujo de Sites documentado en [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md). Nunca subir `.wrangler/`, `data/`, cookies, claves o tokens. Mantener privado el repositorio de GitHub aunque el servicio sea público.

Para Antigravity: pasa la carpeta completa y pide **«Lee AGENTS.md y ANTIGRAVITY.md y continúa Teclea.io»**. La idea original, los cambios de alcance y el historial están en `docs/`. Los archivos generados y dependencias se pueden reinstalar; no son la fuente.

Código privado, sin licencia pública de redistribución concedida por ahora.
