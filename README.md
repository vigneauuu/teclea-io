# Teclario

**Encuentra tu ritmo. Una pequeña escuela de mecanografía, hecha para tus manos.**

Primera versión funcional y local de una escuela de mecanografía en español. Lecciones progresivas, teclado que responde a tus pulsaciones, sonido suave y cuentas que recuerdan tu avance. El objetivo del producto es que cualquier persona pueda encontrar su teclado, incluso si solo conoce la marca de su notebook.

> Proyecto privado en desarrollo. El catálogo inicial contiene 9 mapas orientativos; todavía no cubre todos los teclados ni verifica todos los modelos. Lee [el alcance real](docs/CATALOGO.md).

![Vista de la práctica de Teclario](docs/preview.png)

## Empezar

Necesitas Python 3.11 o superior con SQLite y OpenSSL/scrypt. No requiere npm, pip ni servicios externos.

```sh
python3 server.py
```

Abre **http://127.0.0.1:8765**. En Linux también puedes ejecutar `./iniciar.sh`. Puerto alternativo: `python3 server.py --port 8766`.

1. Prueba la primera lección o crea una cuenta con nombre único y contraseña de al menos 10 caracteres.
2. En **Mi teclado**, compara los tres mapas iniciales. Si no coinciden, despliega la selección por notebook y el resto de distribuciones.
3. Calibra los símbolos que difieran y termina con el botón o Escape para guardar.
4. Completa una lección con la precisión objetivo para desbloquear la siguiente.
5. Vuelve a iniciar sesión para recuperar tu avance y tu teclado.

La cuenta es **local a esta instalación**, no una cuenta alojada en Internet. No hay recuperación de contraseña todavía. Mantén el servidor abierto mientras practicas; Ctrl+C lo detiene.

## Qué funciona

- Registro, nombres únicos sin distinguir mayúsculas, inicio y cierre de sesión.
- Contraseñas con scrypt y sesiones en cookie HttpOnly; progreso y preferencias por cuenta en SQLite.
- 10 lecciones, desbloqueo por precisión, velocidad, errores y resultados guardados.
- Teclado visual por `KeyboardEvent.code`, evaluación por carácter, guía de dedos y sonido sintetizado con interruptor.
- Tres opciones iniciales: español latinoamericano, español de España e inglés US. Seis mapas adicionales en el selector.
- Geometría ANSI/ISO independiente del idioma, referencia ASUS VivoBook X415DA/M415DA, calibración manual y lectura opcional del mapa si el navegador lo permite.
- Interfaz adaptable a pantallas pequeñas, foco visible y movimiento reducido.

## Estructura

```text
server.py             HTTP, autenticación, SQLite, lecciones y progreso
web/app.js            aplicación y motor de práctica
web/keyboards.js      mapas, posiciones físicas y dedos
web/style.css         identidad visual y diseño adaptable
web/index.html        entrada HTML
tests/test_api.py    pruebas HTTP con base temporal
data/                cuentas locales; ignorado por Git
docs/                decisiones, alcance, pruebas, seguridad y registro
ANTIGRAVITY.md        punto de entrada para continuar el proyecto
AGENTS.md             instrucciones para agentes de desarrollo
```

## Verificar

```sh
python3 -m unittest discover -s tests -v
```

Las pruebas usan una base temporal. No alteran tus cuentas. La validación manual y sus límites están en [docs/PRUEBAS.md](docs/PRUEBAS.md).

## Continuar con Antigravity

Pásale **esta carpeta completa** y dile:

> Continúa Teclario. Lee primero AGENTS.md y ANTIGRAVITY.md; revisa el estado real y ejecuta las pruebas antes de cambiar código. Prioriza el catálogo visual verificable y las lecciones adaptadas a cada distribución. Mantén el repositorio privado.

- [Idea y requisitos](docs/PRODUCTO.md)
- [Siguiente trabajo, ordenado](docs/ROADMAP.md)
- [Decisiones técnicas](docs/DECISIONES.md)
- [Seguridad y despliegue](docs/SEGURIDAD.md)
- [Registro de trabajo](docs/SESIONES.md)

Repositorio: [vigneauuu/teclario](https://github.com/vigneauuu/teclario), **privado**. No se ha desplegado un sitio público. La carpeta `data/` nunca debe subirse a GitHub. Código privado sin licencia de redistribución concedida por ahora.
