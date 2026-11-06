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
