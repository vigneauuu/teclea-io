# Decisiones técnicas

## 2026-11-06 · Python estándar, SQLite y JS sin compilación

El equipo tiene Python 3.14 y no tenía Node/npm. Se evitó instalar herramientas globales. El proyecto corre con Python 3.11+ y no necesita descargas al iniciar. Es portable y permite que otro agente continúe con la carpeta. No es una decisión irreversible: evaluar un framework mantenido antes de producción.

SQLite usa claves foráneas, transacciones y WAL. Las conexiones se cierran explícitamente tras cada operación. No hay migraciones todavía, porque es una primera versión sin cambios de esquema. El estado de la cuenta reside en SQLite; localStorage solo contiene preferencias no sensibles, nunca contraseñas/tokens.

## Cuentas y progresión

Nombre normalizado a minúsculas, 3–24 caracteres ASCII de letras/números/_. Restricción única en SQLite y manejo de colisiones. Password de 10–128 caracteres, sal aleatoria y scrypt N=2^17, r=8, p=1. Sesión opaca de 256 bits, se guarda únicamente su digest SHA256. CSRF por sesión y cookie HttpOnly/SameSite=Lax, validez 7 días.

El servidor calcula precisión y velocidad, valida longitud de lección y exige aprobación de la anterior. Los contadores/tiempos provienen del cliente: es útil para práctica personal, no una prueba contra trampas.

Precisión = `100 * longitudFinal / (longitudFinal + errores)`. WPM = `(longitudFinal / 5) / minutos`. Se cronometra desde el primer carácter hasta terminar, incluyendo las pausas. Los errores requieren intentar de nuevo el carácter esperado. Backspace permite retroceder; no borra errores previos.

## Dibujo y evaluación del teclado

Posición con `.code`; texto con eventos `input` y normalización Unicode NFC. Entrada compuesta espera al `input` final del navegador. La compatibilidad con todos los IME/teclas muertas sigue pendiente de pruebas reales. No secuestrar Tab. Pegar texto no puntúa. Audio con Web Audio y osciladores cortos, sin archivos ni rastreo externos.

Los mapas son una base provisional, no un corpus universal. La geometría ISO/ANSI está simplificada. La siguiente iteración debe separar datos y validar capas/regiones.

## Identidad visual

Crema, verde bosque, lima suave, tipografía del sistema y sin CDN. Diseño de escritorio con práctica/recorrido lateral, adaptable a pantalla pequeña. Manos dibujadas con CSS, sin imágenes de terceros. Foco visible y respeto por `prefers-reduced-motion`.

## Segundo bloque · Publicación y tres modos

Nuevo requisito de acceso mundial y duelos reales: se adopta Worker Cloudflare + D1 mediante Sites. La UI original se conserva como JS/CSS en web/, se integra con el build mantenido Sites/Vinext y se sirve desde worker/index.ts. El backend público está en cloud/; Python queda como prototipo. D1 genera migraciones Drizzle y separa bases local/alojada.

Login propio de alias/contraseña, pedido explícitamente por el usuario, sobre un sitio con audiencia pública. No exigir identidad ChatGPT al visitante. Se usa scrypt nativo node:crypto, confirmado en runtime Workerd: N=2^14/r=8/p=5, perfil OWASP de 16 MiB, en vez del perfil Python de 128 MiB. Evita exceder la memoria del Worker sin inventar un KDF.

Online por salas de invitación, máximo dos, eventos de pulsación con secuencia y actualización condicional. D1 batch para cambios relacionados y ganador único. Polling ~1 s con lotes ~150 ms, elegido por simplicidad, persistencia y soporte del alojamiento disponible. No se afirma WebSockets ni escalabilidad ilimitada. Si el uso real lo requiere, evaluar Durable Objects/WebSockets con pruebas de reconexión y límites de coste.

El servidor fija salida y resultado; la UI responde localmente y reconcilia confirmaciones. Dos sesiones independientes en navegador comprobaron avance compartido y el mismo ganador. Se detienen actualizaciones periódicas al finalizar y las métricas se congelan al fin de carrera.
