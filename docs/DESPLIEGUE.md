# Despliegue de Teclea.io

## Arquitectura de producción: Vercel + Turso

Teclea.io utiliza un único despliegue en **Vercel** (`https://teclea-io.vercel.app`) respaldado por **Turso Cloud** (libSQL/SQLite persistente).

- `vercel.json` enruta todas las peticiones (`/` y `/api/*`) hacia la función `api/teclea.mjs`.
- `cloud/vercel-entry.mjs` entrega los assets de `web/` y delega `/api/*` en `cloud/api.mjs`, aplicando encabezados de seguridad y CSP estricta.
- `cloud/db-adapter.mjs` se conecta a Turso mediante HTTP pipeline cuando existen `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`, y aplica automáticamente las migraciones de `drizzle/` en el primer arranque.
- En entorno local (sin variables de Turso), el adaptador usa automáticamente `node:sqlite` en `data/teclea-local.sqlite` (o `SQLITE_PATH`).

## Variables de entorno en Vercel

Configura estas variables en el proyecto de Vercel (nunca las subas al repositorio):

- `TURSO_DATABASE_URL`: URL `libsql://...` o `https://...` de la base de datos en Turso.
- `TURSO_AUTH_TOKEN`: token de acceso de la base de datos en Turso.

## Publicación

1. Verifica localmente antes de publicar:
   ```sh
   npm run lint
   npm test
   npm run build
   ```
2. Publica desde GitHub (integración automática de Vercel) o mediante CLI:
   ```sh
   npx vercel --prod --yes
   ```
3. Verifica en vivo contra producción (crea cuentas temporales claramente marcadas y las elimina al terminar):
   ```sh
   node scripts/smoke-live.mjs https://teclea-io.vercel.app
   ```

## Notas operativas

- Nunca subir `data/`, `.env*`, cookies, claves ni tokens al repositorio.
- No comprar dominios ni activar planes de pago sin autorización explícita.
- La cuota y latencia dependen de los planes configurados en Vercel y Turso; las salas antiguas y sesiones expiradas se limpian periódicamente para evitar crecimiento innecesario de almacenamiento.
