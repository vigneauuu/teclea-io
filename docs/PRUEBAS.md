# Validación

## Pruebas automáticas

Ejecutar desde la raíz:

```sh
python3 -m unittest discover -s tests -v
```

Ocho pruebas HTTP de integración con servidor real en puerto efímero y base temporal: nombres únicos/password hash, login/logout/progreso, credenciales inválidas, CSRF/Origin/Host, aislamiento entre cuentas/preferencias, bloqueo/aprobación y recorrido de los diez niveles, validación/límites de archivos estáticos y rate limiting. No usa cuentas del usuario ni la base de trabajo.

## Pruebas manuales del navegador

Ver el resultado exacto y entorno en docs/SESIONES.md. Flujo de aceptación reproducible:

1. Registro y nombre duplicado; no guardar claves de prueba en el repositorio.
2. Escribir primera lección con un error y corregir. Confirmar precisión menor que 100%, resalte de teclas y cambio de sonido al silenciar.
3. Completar precisión objetivo, confirmar «Progreso guardado» y avanzar.
4. Cerrar sesión, entrar de nuevo y comprobar desbloqueo/resultados.
5. Mi teclado → tres opciones → «No es mi teclado» → ASUS y otra marca. Ver avisos honestos sobre cobertura.
6. Elegir mapa, calibrar símbolo, guardar con botón/Escape, recargar y comprobar persistencia.
7. Probar Tab, foco, vista estrecha, sin scroll horizontal global y con scroll interno del teclado.
8. Ver consola sin errores. Confirmar que data/ no es accesible por HTTP.

## Pendiente

No afirmar cobertura de todos los navegadores ni hardware. Faltan pruebas físicas en Firefox, Safari, Windows/macOS, teclados de cada variante, lectores de pantalla, teclas muertas e IME complejos. Un test con pulsaciones sintéticas no certifica un modelo de notebook. Las imágenes son esquemáticas; no hay fotos de modelos validadas.
