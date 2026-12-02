/*
 * Lugares publicados del campus UCAB Guayana: los destinos que ve todo el mundo. Se carga antes que app.js.
 *
 * Cómo se llena (no hace falta editarlo a mano):
 *   - Desde la página: entra como "personal" → Inicio → "Lugares del campus" → crea los lugares (GPS o tocando el mapa,
 *     con foto) → "Exportar". El archivo exportado se publica con:
 *         python herramientas/lugares.py importar lugares-exportados.json
 *   - Con una foto y un nombre:
 *         python herramientas/lugares.py agregar --nombre "Biblioteca" --foto foto.jpg [--lat 8.29 --lng -62.71]
 *     (si la foto trae GPS en sus datos EXIF no hace falta --lat/--lng).
 *
 * Formato de cada lugar (app.js deriva el resto: grupo, icono y zona según el edificio donde cae el punto):
 *   id     número único: milisegundos desde 1970 al crearlo (así no chocan los creados en la página y en la herramienta)
 *   n      nombre que se muestra
 *   c      categoría: 'salon' | 'oficina' | 'lab' | 'servicio' | 'entrada' | 'seguridad' | 'info' | 'otro'
 *          ('entrada' además se ofrece como punto de partida; 'seguridad' e 'info' van a "Seguridad e información")
 *   lat, lng  coordenadas WGS84 (las del GPS del teléfono)
 *   f      piso (0 = planta baja)
 *   d      descripción (opcional)
 *   foto   ruta relativa a la foto (fotos/…jpg) (opcional)
 *
 * La línea "window.PN_LUGARES=" y el JSON que sigue los lee y reescribe herramientas/lugares.py: mantén el JSON válido
 * (comillas dobles, sin comas finales).
 */
window.PN_LUGARES=[
{"id":1796226367203,"n":"Biblioteca","c":"servicio","lat":8.2967848,"lng":-62.711615,"f":0,"d":"Entrada por la puerta de vidrio, junto a la escalera. Sala de lectura, préstamo de libros y computadoras. Lunes a viernes, 7:00 a 18:00.","foto":"fotos/biblioteca-1796226367203.jpg"},
{"id":1796229523004,"n":"Auditorio Guido Arnal Arroyo","c":"salon","lat":8.2961093,"lng":-62.7117178,"f":0,"foto":"fotos/auditorio-guido-arnal-arroyo-1796229523004.jpg"},
{"id":1796229555895,"n":"Anfiteatro UCAB","c":"servicio","lat":8.296344,"lng":-62.7119404,"f":0,"foto":"fotos/anfiteatro-ucab-1796229555895.jpg"}
];
