# Plan de trabajo: MVP de PathNode (presentación 2026-12-03)

> Plan temporal. Lo técnico ya está en los comentarios de `app.js`, `geo.js`, `mapa.js`, `lugares.js` y
> `herramientas/*.py`; este archivo solo guarda lo que falta para mañana y se borra después de la presentación.
> La fase siguiente (flechas ancladas con WebXR) es `plan-ar.md`.

## Qué cumple el MVP

- **RF-07**: mapa 2D real del campus UCAB Guayana (OpenStreetMap + satélite, edificios y caminos de `campus.js`) y
  ruta por los caminos con distancia y tiempo estimado.
- **RF-08**: guía AR con la cámara trasera real, flecha que gira con la brújula, metros restantes e instrucción del
  tramo. El avance lo da el GPS real. Si sales desde una entrada o un punto del mapa, el recorrido se simula.
- **Carga de lugares**: no hay lugares de ejemplo. El personal los crea en la página o se publican con la herramienta.

## Checklist para mañana

1. [ ] **Publicar por HTTPS** (sin HTTPS no hay cámara ni GPS). Hay dos opciones:
   - GitHub Pages, con el repositorio público.
   - Netlify Drop: arrastras la carpeta del proyecto, sin `pathnode-rf-07…` ni `.playwright-cli`.
2. [ ] **Cargar los lugares en el campus.** Entras como `personal` / `1234` → Inicio → Lugares del campus →
   Nuevo lugar → "Usar mi ubicación (GPS)" con foto → Guardar. Al terminar, Exportar.
3. [ ] **Publicar los lugares** para que los vea todo el mundo:
   `python herramientas/lugares.py importar lugares-pathnode-AAAA-MM-DD.json`, luego commit y volver a publicar.
   Con una foto suelta: `python herramientas/lugares.py agregar --nombre "Biblioteca" --foto foto.jpg`. La foto tiene
   que ir como archivo, porque WhatsApp le quita el GPS.
4. [ ] **Probar en el teléfono**, al aire libre:
   - Permitir la ubicación y la cámara.
   - Caminar hacia un lugar y confirmar que bajan los metros, cambia la instrucción, la flecha gira y aparece "¡Llegaste!".

## Guion de la demo (2 minutos)

1. Mostrar el mapa del campus con los lugares cargados (y la capa Satélite).
2. Tocar un lugar → "Tu ubicación" → mostrar la ruta con metros y minutos (RF-07).
3. Abrir la guía AR: cámara en vivo, flecha con brújula, metros que bajan al caminar (RF-08).
4. Como personal, crear un lugar en vivo con GPS y foto: aparece al instante en el mapa.
5. Cierre: la siguiente fase son las flechas fijas en el espacio con WebXR (`plan-ar.md`).

## Riesgos y plan B

- **GPS impreciso bajo techo** (±20–50 m). La demo de la guía conviene hacerla al aire libre. Si no se puede, sal desde
  una entrada o marca el punto en el mapa: el recorrido se simula a ritmo de caminata.
- **Sin brújula**, porque el navegador no la expone. La flecha sigue la ruta sin girar y la etiqueta lo indica.
- **Sin internet no se ve el fondo del mapa.** Los lugares y las rutas siguen funcionando. Conviene llevar datos móviles.
- **Lugares creados en el teléfono** que no se exportaron ni publicaron solo existen en ese teléfono.

## Decisiones

- [x] Publicar en GitHub Pages (2026-12-02; el enlace es público). Falta habilitarlo: el repositorio es privado.
- [x] Con GPS, la guía avanza por la posición real. Sin GPS, avanza sola a ritmo de caminata (2026-12-02).
