# Despliegue de Teclea.io

## Elección

El usuario pidió acceso mundial por enlace y cuentas/duelos compartidos. El prototipo Python local no cubría ese alcance. Se eligió **Sites sobre Cloudflare Workers + D1**, disponible mediante la integración de esta sesión. La aplicación no depende del equipo del creador ni necesita abrir puertos del notebook.

Se conserva la UI original en `web/`; el Worker sirve esos assets y una API del mismo origen. Se mantiene la integración de build de Sites/Vinext y sus migraciones D1, aunque la práctica usa JavaScript ligero. La cuenta propia por alias/contraseña responde al requisito explícito del usuario; no requiere una cuenta ChatGPT para los visitantes del sitio público.

URL asignada: https://teclea.beigebadge5.chatgpt.site

La identidad está en `.openai/hosting.json`, con `d1: "DB"` y `r2: null`. No crear otra identidad. Las credenciales de fuente de Sites son efímeras y se pasan por stdin al helper, nunca en comandos, archivos o Git.

## Flujo de publicación

1. Leer la habilidad Sites vigente y obtener credencial de fuente para el project_id existente.
2. Usar el helper site-workflow para abrir el checkout. Guardar el resultado completo de apertura en memoria.
3. Cambiar fuente/esquema y generar una nueva migración si corresponde (`npm run db:generate`). No editar SQL aplicado ni generar tablas durante las peticiones.
4. Ejecutar `npm test`, build y las pruebas de navegador relevantes. El preview local necesita su proceso vivo; las cuentas de preview no son las del sitio.
5. Sincronizar GitHub privado y fuente de Sites con el árbol final. Mantener `.wrangler/`, `data/`, `.sites-runtime/`, `node_modules/` y archivos de entorno ignorados.
6. Empaquetar usando el helper con el resultado de apertura y comandos restantes. Usar su commit_sha y archive sin modificaciones.
7. `save_site_version`, luego `deploy_site_version`: la audiencia es **public** por solicitud expresa. No usar despliegue privado ni cambiar permisos para sortear errores.
8. Consultar estado solo si no es terminal. Comprobar acceso sin cookies, registro/login y API alojada.

El helper aplica las migraciones alojadas al publicar. Para local se usa el procedimiento del README. No ejecutar migraciones con un token remoto manual improvisado.

## Beneficios de estudiante y dominio

Consultado GitHub Education de la cuenta existente: muestra el botón de iniciar solicitud. No se confirmó un Student Developer Pack activo y no se enviaron documentos ni se canjeó una oferta. [Oferta oficial](https://education.github.com/pack): hay opciones de dominio con Namecheap (.me) y Name.com (extensiones seleccionadas); no se confirmó que cubran .io. Heroku es una alternativa con créditos, pero requeriría elegibilidad y alta en otro servicio. No se contrató un plan de pago.

Se intentó consultar el registro RDAP de teclea.io; el servicio rechazó la consulta. La ausencia de una página o resultados de búsqueda no demuestra disponibilidad ni reserva de marca. `teclea.io` no se compró ni conectó. El nombre de la app puede usarse mientras el enlace asignado sea el indicado arriba. Un dominio propio requiere comprobar disponibilidad, precio/renovación y autorización de compra antes de registrarlo.

## Investigación técnica

- [Cloudflare D1: batch y consultas](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [Node crypto en Workers](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/)
- [OWASP: almacenamiento de contraseñas](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [Node.js: releases oficiales](https://github.com/nodejs/node/releases)

No se exponen bases locales ni puertos del equipo. La cuota/capacidad del alojamiento depende del servicio y no se ofrece un SLA propio. Monitorizar consumo real antes de escalar a grandes partidas concurrentes.
