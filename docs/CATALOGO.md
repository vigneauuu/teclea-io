# Catálogo de teclados: alcance y modelo futuro

## Distinciones que hay que preservar

1. **Geometría física:** posición, tamaño y número de teclas. ANSI, ISO, JIS, ABNT2, compactos, split, numpad son problemas diferentes.
2. **Mapa del sistema:** qué carácter entrega cada tecla/capa. Lo decide el sistema operativo. Puede diferir de lo impreso en las teclas.
3. **Modelo comercial:** marca/familia/SKU/región. Un mismo notebook puede venderse con variantes de teclado distintas.

`KeyboardEvent.code` identifica posiciones; `.key` entrega el carácter. El motor evalúa caracteres, el dibujo responde a posiciones. Nunca deducir el modelo exacto a partir del navegador ni confundir el idioma del navegador con el del teclado.

## Estado real

Mapas orientativos en `web/keyboards.js`: español latinoamericano, español de España, inglés US, inglés UK, alemán QWERTZ, francés AZERTY, portugués, Dvorak US y Colemak. Los mapas representan principalmente una capa base; algunas leyendas dependen de la variante del sistema. Falta auditoría contra fuentes de cada distribución. Las teclas con capas superiores no se representan por completo.

Esquemas ANSI e ISO seleccionables por separado del idioma y simplificados, con Enter, Shift y leyendas visibles. No reproducen milimétricamente un notebook. No hay aún fotos por modelo, teclas Fn/medios, numpad, JIS, ABNT2 ni split.

ASUS VivoBook X415DA/M415DA es la primera familia de referencia, obtenida del nombre comercial del equipo local. No se recopilaron seriales. Su variante regional no se ha certificado. La marca se ofrece como punto de navegación: Acer, Apple, Dell, HP, Lenovo y MSI todavía muestran una ruta genérica y explican que faltan sus modelos.

## Calibración actual

Pulsa «Calibrar mi teclado», registra caracteres simples sin Shift/Alt/Ctrl y termina con el botón o Escape. Se guarda un mapa `code → carácter` por cuenta. Esta personalización cambia leyendas de la app, no la distribución del sistema. No permite añadir geometrías ni resolver por sí sola todas las capas o teclas muertas. Si el navegador expone `navigator.keyboard.getLayoutMap()`, puede leer símbolos con permiso del navegador; hay alternativa manual.

## Estructura recomendada para la próxima iteración

```json
{
  "id": "asus-x415da-example-region",
  "brand": "ASUS",
  "family": "VivoBook X415DA/M415DA",
  "modelIdentifiers": [],
  "region": null,
  "geometryId": "iso-compact-example",
  "layoutIds": ["es", "latam"],
  "verification": "unverified",
  "sources": [],
  "images": [],
  "reviewedAt": null
}
```

Este es un ejemplo de estructura, **no una ficha de compatibilidad verificada**. Cada imagen debe registrar autor, licencia, URL de origen y texto alternativo. Para mapas: documentar sistema operativo, identificador oficial, capa, teclas muertas y fuente. Estados propuestos: borrador → revisado por fuente → probado en hardware.

## Navegación final

Tres habituales → «Ninguno coincide» → notebook/externo → marca conocida/desconocida → tarjetas visuales filtrables → confirmar forma/símbolos → prueba de teclas → guardar. Siempre permitir «no sé el modelo» y personalización. No mostrar combinaciones de marca/modelo sin datos solo para inflar el catálogo.
