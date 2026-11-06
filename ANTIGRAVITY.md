# Continúa desde aquí

## Petición y dirección

Matías quiere crear un proyecto propio de mecanografía: postura y manos, niveles fáciles a difíciles, sonido agradable, teclado que se ilumina al pulsarlo y cuentas con usuario único/contraseña que recuerdan niveles. La diferencia central será un **catálogo visual de teclados**: empezar por tres habituales y, si no coinciden, elegir notebook por marca/modelo con imágenes, sin exigir conocer el número exacto del modelo. El objetivo final es mucha cobertura real y ordenada, no una lista de compatibilidades inventadas.

El proyecto debe continuar documentándose en **GitHub privado**. El usuario pidió expresamente que la carpeta incluya contexto suficiente para que Antigravity pueda continuar sin este chat. No publicar todavía.

## Estado al entregar

- Primera versión local funcional: Python estándar, SQLite, JS en módulos, CSS. Sin dependencias instaladas.
- Registro/login/logout, 10 lecciones con desbloqueo por precisión, resultados por cuenta, teclado visual, sonidos, ajustes de distribución y calibración de símbolos base.
- 9 mapas iniciales orientativos y dos esquemas de geometría seleccionables por separado del idioma. Referencia de familia ASUS, no base completa de modelos verificados.
- UI en español, diseño crema/verde/lima. No es aún una plataforma de producción ni un catálogo universal.
- Base SQLite en data/teclario.sqlite3; ignorada por Git. No copiar a GitHub. Las cuentas son locales y necesitan este servidor y esta base para recuperarse.
- Carpeta original: `/home/matias/Proyectos/teclario`.
- Repositorio previsto/creado: `https://github.com/vigneauuu/teclario`, privado. Ver estado de sincronización al final de docs/SESIONES.md.

## Arranque y pruebas

```sh
cd /ruta/a/teclario
python3 --version
python3 -m unittest discover -s tests -v
python3 server.py
```

Abre http://127.0.0.1:8765. Si está ocupado usa `--port 8766`; no mates procesos ajenos. El servidor no tiene recarga automática: reinícialo al cambiar Python; recarga el navegador al cambiar JS/CSS. No hace falta instalar npm ni pip.

## Lee estos archivos

1. `docs/PRODUCTO.md`: intención y aceptación.
2. `docs/CATALOGO.md`: cobertura exacta, separación de conceptos y esquema futuro.
3. `docs/ROADMAP.md`: pendientes priorizados.
4. `docs/DECISIONES.md`, `docs/API.md`, `docs/SEGURIDAD.md`: arquitectura y contratos.
5. `docs/PRUEBAS.md`, `docs/SESIONES.md`: lo realmente comprobado.

## Primer siguiente bloque recomendado

**Hacer verificable el catálogo antes de ampliarlo masivamente.** Extraer mapas a datos versionados con fuente, fecha, estado y variantes regionales. Añadir una ficha de modelo con imágenes propias/licenciadas y enlazar varios mapas posibles. El primer caso debe ser ASUS VivoBook X415DA/M415DA. Permitir explícitamente «no sé el modelo» y «ninguno coincide».

Añadir capas base/Shift/AltGr/teclas muertas, geometría independiente del idioma y pruebas de los mapas. Después generar ejercicios iniciales por posición física para que Dvorak/Colemak no reciban instrucciones QWERTY. Revisar también guías para AZERTY/QWERTZ. No presentar estas tareas como completadas.

## Riesgos y trabajo pendiente

- El catálogo por marcas es navegación inicial; salvo la familia ASUS orientativa, aún no contiene fichas reales de modelos.
- Los dibujos son esquemas, no fotografías. No se han verificado todas las teclas por país/variante, ni se admiten JIS/ABNT2/split completos.
- La calibración registra un carácter simple sin modificadores. Las combinaciones y teclas muertas necesitan un editor propio. No cambia el mapa del sistema operativo.
- El curso inicial es QWERTY y en español, con textos cortos sin acentos. Las alternativas muestran una advertencia cuando corresponde.
- Progreso enviado por navegador, sin protección antifraude. No sirve para certificaciones/competición.
- Login limitado a esta instalación. Falta recuperación de cuenta y migraciones. Cookie Secure solo al activar HTTPS con la variable correspondiente.
- `http.server` es servidor de desarrollo. No exponerlo tal cual a Internet. Ver seguridad antes de cualquier despliegue.

## Preferencias del usuario

Interfaz atractiva y limpia, interacción agradable y cobertura visual útil. El usuario prefiere que trabajes sin confirmaciones innecesarias. No prometas «todos los teclados» hasta tener evidencia y cobertura real. Mantener cuentas, catálogo y desarrollo honesto; el README debe describir lo que existe.
