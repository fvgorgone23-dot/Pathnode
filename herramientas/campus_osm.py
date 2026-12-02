"""
Genera campus.js (mapa base del campus UCAB Guayana) a partir de OpenStreetMap.

Uso:
    python herramientas/campus_osm.py            # descarga de Overpass y escribe campus.js
    python herramientas/campus_osm.py red.json   # usa una respuesta de Overpass ya descargada

Qué sale en campus.js (window.PN_CAMPUS), y por qué así:
  - limite     contorno del campus (way 756054751 "UCAB Guayana"): centra el mapa y decide si alguien "está en el campus".
  - edificios  [{n, p}] con nombre si OSM lo tiene: se dibujan en el mapa y dan la "zona" de cada lugar que se cargue
               (app.js busca en qué edificio cae el punto). NO son destinos: los destinos son los lugares de lugares.js.
  - nodos      [[lat, lng], ...] de la red peatonal.
  - vias       [[tipo, [índices de nodos]], ...]: footway, steps, service, etc. app.js arma el grafo y usa Dijkstra.
  - puentes    [[i, j], ...] uniones artificiales entre trozos de red desconectados a menos de PUENTE_M metros. En OSM
               muchos senderos terminan a 1-5 m del siguiente sin compartir nodo; sin estos puentes la ruta fallaría
               y app.js caería a la línea recta.

Datos © colaboradores de OpenStreetMap (ODbL): el mapa debe mostrar esa atribución (lo hace app.js).
Consultado por primera vez el 2026-12-02: 56 footway, 36 service, 12 steps, 9 residential y 21 edificios.
Los servidores de Overpass a veces responden 502 por saturación: el script reintenta con espera creciente.
"""
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CAMPUS_WAY = 756054751
BBOX = "8.2940,-62.7145,8.2995,-62.7085"   # algo más grande que el campus, para incluir los accesos por la Vía Colombia
CONSULTA = (
    "[out:json][timeout:25];("
    f'way["highway"]({BBOX});way["building"]({BBOX});way({CAMPUS_WAY});'
    ");out body geom;"
)
SERVIDORES = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
# Vías por las que se puede caminar. Se excluyen las principales de autos (secondary) salvo como acceso: también
# entran, porque la Vía Colombia une las puertas del campus por fuera.
CAMINABLES = {"footway", "path", "steps", "pedestrian", "service", "residential", "track", "living_street",
              "secondary", "tertiary", "unclassified", "corridor"}
PUENTE_M = 15


def descargar():
    datos = urllib.parse.urlencode({"data": CONSULTA}).encode()
    espera = 5
    for _ in range(6):
        for url in SERVIDORES:
            try:
                req = urllib.request.Request(url, data=datos, headers={"User-Agent": "pathnode-mvp/1.0"})
                with urllib.request.urlopen(req, timeout=60) as r:
                    texto = r.read().decode("utf-8")
                if texto.lstrip().startswith("{"):
                    return json.loads(texto)
            except Exception as e:  # 502/504 por saturación: se prueba el siguiente servidor
                print("Overpass falló:", url, e, file=sys.stderr)
        time.sleep(espera)
        espera *= 2
    sys.exit("No se pudo descargar de Overpass. Reintenta más tarde.")


def metros(a, b):
    """Distancia en metros entre dos [lat, lng] (equirectangular: sobra precisión en un campus de 400 m)."""
    k = math.cos(math.radians((a[0] + b[0]) / 2))
    dy = (a[0] - b[0]) * 111320
    dx = (a[1] - b[1]) * 111320 * k
    return math.hypot(dx, dy)


def r7(v):
    return round(v, 7)


def generar(osm):
    limite, edificios, nodos, idx, vias = None, [], [], {}, []
    for e in osm["elements"]:
        if e["type"] != "way":
            continue
        t = e.get("tags", {})
        geo = [[r7(g["lat"]), r7(g["lon"])] for g in e.get("geometry", [])]
        if e["id"] == CAMPUS_WAY:
            limite = geo
        elif "building" in t:
            ed = {"p": geo}
            if t.get("name"):
                ed["n"] = " ".join(t["name"].split())   # "Módulo  1" viene con doble espacio en OSM
            edificios.append(ed)
        elif t.get("highway") in CAMINABLES:
            lista = []
            for nid, g in zip(e["nodes"], geo):
                if nid not in idx:
                    idx[nid] = len(nodos)
                    nodos.append(g)
                lista.append(idx[nid])
            vias.append([t["highway"], lista])
    if not limite:
        sys.exit("La respuesta no trae el contorno del campus (way %d)." % CAMPUS_WAY)

    # Componentes conexas (unión-búsqueda) para tender puentes entre trozos sueltos.
    padre = list(range(len(nodos)))

    def raiz(i):
        while padre[i] != i:
            padre[i] = padre[padre[i]]
            i = padre[i]
        return i

    for _, lista in vias:
        for a, b in zip(lista, lista[1:]):
            padre[raiz(a)] = raiz(b)
    puentes = []
    pares = []
    for i in range(len(nodos)):
        for j in range(i + 1, len(nodos)):
            d = metros(nodos[i], nodos[j])
            if d < PUENTE_M:
                pares.append((d, i, j))
    for d, i, j in sorted(pares):
        if raiz(i) != raiz(j):
            padre[raiz(i)] = raiz(j)
            puentes.append([i, j])
    componentes = len({raiz(i) for i in range(len(nodos))})
    return {"limite": limite, "edificios": edificios, "nodos": nodos, "vias": vias, "puentes": puentes}, componentes


def main():
    osm = json.load(open(sys.argv[1], encoding="utf-8")) if len(sys.argv) > 1 else descargar()
    campus, componentes = generar(osm)
    cuerpo = json.dumps(campus, ensure_ascii=False, separators=(",", ":"))
    salida = RAIZ / "campus.js"
    salida.write_text(
        "/*\n"
        " * Mapa base del campus UCAB Guayana: contorno, edificios y red peatonal. GENERADO por\n"
        " * herramientas/campus_osm.py desde OpenStreetMap (© colaboradores de OpenStreetMap, ODbL). No lo edites a mano:\n"
        " * vuelve a generarlo. Los lugares (destinos) NO están aquí: están en lugares.js.\n"
        " */\n"
        "window.PN_CAMPUS=" + cuerpo + ";\n",
        encoding="utf-8",
    )
    print(f"campus.js: {len(campus['edificios'])} edificios, {len(campus['nodos'])} nodos, "
          f"{len(campus['vias'])} vías, {len(campus['puentes'])} puentes, {componentes} componentes conexas")


if __name__ == "__main__":
    main()
