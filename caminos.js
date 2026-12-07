/*
 * Caminos interiores publicados del campus: pasillos, puertas y escaleras que OpenStreetMap no tiene. geo.js suma sus
 * puntos a la red de caminos de campus.js, y la ruta pasa por ellos cuando es lo más corto (ver "Caminos interiores" en
 * geo.js). Se carga antes que geo.js.
 *
 * Cómo se llena (no hace falta editarlo a mano):
 *   entra como "personal" → Inicio → "Lugares del campus" → "Caminos interiores" → marca los caminos → "Exportar".
 *   El archivo exportado se publica con:
 *       python herramientas/lugares.py caminos caminos-exportados.json
 *
 * Formato de cada camino:
 *   id    número único (milisegundos desde 1970 al crearlo)
 *   n     nombre para reconocerlo en la lista (p. ej. "Biblioteca: puerta a sala del piso 2")
 *   pts   la cadena de puntos, en el orden en que se caminó; cada punto queda unido al anterior:
 *           lat, lng  coordenadas WGS84
 *           f         piso (0 = planta baja). Dos puntos seguidos con distinto piso = un tramo de escalera.
 *           t         opcional: "puerta" (entrada al edificio; es por donde el camino se une a los de afuera)
 *
 * La línea "window.PN_CAMINOS=" y el JSON que sigue los lee y reescribe herramientas/lugares.py: mantén el JSON válido
 * (comillas dobles, sin comas finales).
 */
window.PN_CAMINOS=[];
