# Validación · Teclea.io

## Pruebas automáticas

```sh
npm run lint
npm test
npm run build
```

- `npm run lint`: ESLint sobre `api/`, `cloud/`, `web/` y `scripts/`.
- `npm test`: suite con `node:test` cubriendo:
  - Cálculos puros de WPM, precisión y desbloqueo de lecciones.
  - Autenticación (política de contraseña 8–128, cookies seguras, CSRF/Origin, rate limiting).
  - Recuperación de contraseña con código de respaldo, cambio de contraseña, exportación y borrado en cascada.
  - Progreso secuencial de las 18 lecciones, preferencias y aislamiento entre cuentas.
  - Duelos 1v1: capacidad máxima 2, cuenta atrás, secuencia idempotente, typos buffered, ganador compartido, abandono, timeout, tope de polling/salas y limpieza de salas expiradas.
  - Handler de Vercel (`cloud/vercel-entry.mjs`) y assets estáticos.
- `npm run build`: verifica existencia de todos los assets estáticos, `cloud/lessons.json`, migraciones SQL y sintaxis de cada archivo JS/MJS.

## Verificación en vivo

```sh
node scripts/smoke-live.mjs https://teclea-io.vercel.app
```

Ejecuta un recorrido real sobre producción con dos cuentas temporales (`qa_live_*`) que se eliminan automáticamente al finalizar.

## Alcance honesto

Las pruebas automatizadas no sustituyen hardware físico real de todos los modelos de notebook ni certifican combinaciones complejas de IME en todos los sistemas operativos.
