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
