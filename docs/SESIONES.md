# Registro de desarrollo

## 2026-11-06 · Bloque inicial con Codex

### Solicitud

Crear un tutor interactivo de mecanografía con niveles, postura/manos, feedback visual y sonido agradable; resolver falta de distribuciones mediante un catálogo por marca/modelo e imágenes; cuentas con usuario único y contraseña que recuerden niveles. Documentación privada en GitHub y traspaso completo a Antigravity mediante esta carpeta.

### Decisiones y acciones

- Inspección limitada del entorno: Python disponible y sin Node/npm. No se instalaron paquetes globales ni herramientas de música u otras tareas antiguas.
- Elegido nombre provisional Teclario y stack Python estándar/SQLite/JS sin build para facilitar portabilidad.
- DMI comercial identificó familia ASUS VivoBook X415DA/M415DA. No se recopilaron seriales ni se dedujo una variante regional.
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

Sitio registrado una sola vez, con identidad persistida en .openai/hosting.json y audiencia pública. URL asignada: https://teclea.beigebadge5.chatgpt.site. Empaquetado y comprobación alojada se registran en el siguiente cierre de este bloque. No confundir URL asignada con dominio .io propio, ni pruebas de preview con pruebas alojadas.
