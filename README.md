# Teclea.io

**Encuentra tu ritmo. Curso completo de mecanografía, test de velocidad y duelos 1v1 en español.**

Sitio público en producción (Vercel + Turso): **https://teclea-io.vercel.app**

> `Teclea.io` es el nombre de la aplicación. El dominio `.io` propio no está registrado todavía; el servicio vive actualmente en Vercel.

![Vista principal de Teclea.io](docs/preview.png)

### Duelo 1v1 en vivo

![Demo de un duelo 1v1 en Teclea.io](docs/duel-demo.gif)

## Funcionalidades principales

- **Aprender (18 clases en 7 unidades):** curso progresivo desde la fila guía hasta párrafos con tildes, puntuación, mayúsculas y números. Incluye manos vectoriales translúcidas superpuestas sobre tu teclado, sonido opcional (suave/mecánico/silencio), gráfica de PPM al terminar cada clase y flujo sin mouse (`Tab` reinicia, `Enter` continúa).
- **Test de Velocidad (Modo Libre):** pruebas de `15s`, `30s`, `60s`, `25` o `50` palabras con corpus en **Español**, **Tildes y signos** y **Código (JS/Python)**, marcas personales y gráfica SVG de PPM.
- **Duelo 1v1 Online:** salas privadas por código de 6 caracteres o enlace directo (`?sala=CODIGO`), confirmación mutua, cuenta atrás sincronizada de 3 s, 12 textos en español y avance validado en servidor.
- **Acceso sin fricción:** demo interactiva en portada + modo invitado con guardado local y migración automática al crear cuenta. Las cuentas persisten en **Turso Cloud** (libSQL/SQLite) y soportan código de recuperación, cambio de contraseña, exportación JSON y borrado completo.

## Catálogo de teclados: alcance real

Nueve mapas iniciales orientativos (`latam`, `es`, `us`, `uk`, `de`, `fr`, `pt`, `dvorak`, `colemak`) con selección ANSI/ISO independiente, capas `Base`, `Shift` y `AltGr`, indicador de teclas muertas y calibración tecla a tecla. No se presenta como soporte universal ni incluye fotografías licenciadas de hardware todavía. [Detalles](docs/CATALOGO.md).

## Arquitectura (Vercel + Turso)

Stack ligero de cero dependencias en producción sobre Node.js 22+:

- `web/`: interfaz modular en JavaScript ES y CSS nativo (sin bundlers pesados ni frameworks en el cliente).
- `api/teclea.mjs` y `cloud/vercel-entry.mjs`: entrada serverless de Vercel para la API y entrega de assets con cabeceras de seguridad y CSP estricta.
- `cloud/api.mjs`, `cloud/security.mjs`, `cloud/race.mjs`: autenticación (`scrypt` + sesiones opacas + CSRF), recuperación de cuenta, progreso y lógica de duelos 1v1.
- `cloud/db-adapter.mjs` y `drizzle/`: adaptador SQLite/Turso con aplicación automática de migraciones SQL.

## Desarrollo local

Requisitos: Node.js 22.13+ y npm.

```sh
npm ci
npm run dev
```

Abre `http://127.0.0.1:8766` (también puedes usar `./iniciar.sh` o `npm start -- --port 8766`). Sin variables de Turso configuradas, el servidor local utiliza automáticamente `node:sqlite` en `data/teclea-local.sqlite`.

## Pruebas y verificación

```sh
npm run lint
npm test
npm run build
```

- `npm run lint`: valida estilo y errores en `api/`, `cloud/`, `web/` y `scripts/`.
- `npm test`: pruebas unitarias y de integración con SQLite real en memoria.
- `npm run build`: comprueba assets mapeados, lecciones JSON, migraciones SQL y sintaxis de todos los módulos.

Más información en [docs/PRUEBAS.md](docs/PRUEBAS.md), [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md), [docs/API.md](docs/API.md) y [docs/SEGURIDAD.md](docs/SEGURIDAD.md).

## Licencia

Distribuido bajo licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más detalles.
