# Catálogo de teclados: alcance y modelo futuro

## Distinciones que hay que preservar

1. **Geometría física:** posición, tamaño y número de teclas (ANSI, ISO, JIS, ABNT2, compactos, split, numpad).
2. **Mapa del sistema:** qué carácter entrega cada tecla y capa (`Base`, `Shift`, `AltGr`). Lo decide el sistema operativo y puede diferir de lo impreso en las teclas físicas.
3. **Modelo comercial:** marca/familia/SKU/región. Un mismo chasis de notebook se vende con distintas variantes regionales.

`KeyboardEvent.code` identifica posiciones físicas; `.key` entrega el carácter resultante. El motor evalúa caracteres y el teclado visual responde a posiciones.

## Estado real

- Nueve mapas orientativos en `web/keyboards.js`: Español latinoamericano, Español de España, Inglés US, Inglés UK, Alemán QWERTZ, Francés AZERTY, Portugués, Dvorak US y Colemak.
- Geometría **ANSI / ISO** seleccionable de forma independiente al idioma del mapa.
- Capas `Base`, `Shift` y `AltGr`, indicador de **teclas muertas** y calibración manual por tecla/capa.
- Fichas de referencia general por marca (`ASUS`, `Lenovo`, `HP`, `Apple`, etc.) sin inventar compatibilidad exacta ni usar fotos sin licencia.
- Pendiente: auditoría exhaustiva por sistema operativo, geometrías JIS/ABNT2 y fotografías propias o con licencia verificada.

## Estructura recomendada para fichas verificadas

```json
{
  "id": "brand-family-region-example",
  "brand": "Marca",
  "family": "Familia de referencia",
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

Cada imagen futura deberá registrar autor, licencia, URL de origen y texto alternativo.
