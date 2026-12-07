#!/usr/bin/env python3
"""Administra los lugares publicados del campus (lugares.js y la carpeta fotos/) y los caminos interiores (caminos.js).

La página muestra los lugares de `lugares.js` a todo el mundo. Esta herramienta es la
forma de llenarlo sin editar JSON a mano: procesa las fotos (orientación, tamaño,
privacidad) y reescribe el archivo conservando su comentario de cabecera.

Ejemplos:
    # Con una foto que trae GPS en sus datos EXIF (categoría adivinada por el nombre)
    python herramientas/lugares.py agregar --nombre "Biblioteca" --foto biblioteca.jpg

    # Sin GPS en la foto: pasa las coordenadas y, si quieres, categoría, piso y descripción
    python herramientas/lugares.py agregar --nombre "Aula 3" --foto aula3.jpg \\
        --lat 8.29731 --lng -62.71102 --cat salon --piso 1 --desc "Junto a las escaleras"

    # Editar un lugar: repite el comando con su --id (reemplaza el que tenga ese id)
    python herramientas/lugares.py agregar --id 1764000000000 --nombre "Biblioteca" --foto nueva.jpg

    # Publicar lo que exportó la página (reemplaza la lista completa)
    python herramientas/lugares.py importar lugares-exportados.json

    # Publicar los caminos interiores que exportó la página (reemplaza caminos.js)
    python herramientas/lugares.py caminos caminos-exportados.json

    python herramientas/lugares.py listar
    python herramientas/lugares.py borrar 1764000000000

Trampa: WhatsApp, Telegram, Instagram y muchas otras apps QUITAN el GPS de las fotos al
enviarlas como imagen. Para conservarlo, envía la foto como archivo/documento (o pásala
por cable, Drive o correo). Si llega sin GPS, la herramienta lo dice y pide --lat/--lng.
"""

import argparse
import base64
import binascii
import io
import json
import math
import os
import re
import sys
import tempfile
import time
import unicodedata
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

RAIZ = Path(__file__).resolve().parent.parent
LUGARES_JS = RAIZ / "lugares.js"
CAMINOS_JS = RAIZ / "caminos.js"   # caminos interiores (subcomando `caminos`)
FOTOS = RAIZ / "fotos"

CATEGORIAS = ("salon", "oficina", "lab", "servicio", "entrada", "seguridad", "info", "otro")

# Centro del campus UCAB Guayana (mismo que usa la página) y radio máximo aceptado.
CENTRO = (8.29713, -62.71165)
RADIO_MAX_M = 1500

LADO_MAX = 1024
CALIDAD_JPEG = 80


# El orden importa: "oficina de seguridad" cae en oficina, como en la lista del pedido.
PALABRAS_CATEGORIA = (
    ("servicio", ("biblioteca", "cafetin", "cafeteria", "comedor", "auditorio")),
    ("salon", ("aula", "salon")),
    ("lab", ("laboratorio", "lab")),
    ("oficina", ("oficina", "secretaria", "direccion", "coordinacion", "decanato")),
    ("entrada", ("entrada", "puerta", "acceso", "porton", "estacionamiento")),
    ("seguridad", ("seguridad", "vigilancia")),
    ("info", ("informacion",)),
)

DATA_URL = re.compile(r"^data:image/[\w.+-]+;base64,(.*)$", re.DOTALL | re.IGNORECASE)


class ErrorLugares(Exception):
    """Error pensado para el usuario: se muestra el mensaje sin traza."""


# ---------------------------------------------------------------- utilidades de texto

def sin_tildes(texto: str) -> str:
    descompuesto = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in descompuesto if not unicodedata.combining(c))


def slug(nombre: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", sin_tildes(nombre).lower()).strip("-")
    return base[:40].strip("-") or "lugar"


def adivinar_categoria(nombre: str) -> str:
    """Categoría según palabras del nombre; coincide por inicio de palabra (así "lab"
    no se activa dentro de "elabora")."""
    limpio = sin_tildes(nombre).lower()
    for categoria, palabras in PALABRAS_CATEGORIA:
        if any(re.search(r"\b" + p, limpio) for p in palabras):
            return categoria
    return "otro"


# ------------------------------------------------------------------------ geografía

def distancia_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def validar_cerca_del_campus(lat: float, lng: float) -> None:
    d = distancia_m(lat, lng, *CENTRO)
    if d > RADIO_MAX_M:
        raise ErrorLugares(
            f"El punto ({lat}, {lng}) está a {d:.0f} m del centro del campus "
            f"(máximo {RADIO_MAX_M} m). Revisa las coordenadas."
        )


def _dms_a_grados(valor, ref) -> float:
    grados, minutos, segundos = (float(x) for x in valor)
    resultado = grados + minutos / 60 + segundos / 3600
    if str(ref).strip().upper() in ("S", "W"):
        resultado = -resultado
    return resultado


def gps_de_exif(img: Image.Image):
    """(lat, lng) del EXIF GPS o None. Hay que leerlo de la imagen original: tras
    exif_transpose y el re-guardado ya no queda ningún metadato."""
    try:
        gps = img.getexif().get_ifd(0x8825)
        if not all(k in gps for k in (1, 2, 3, 4)):
            return None
        lat = _dms_a_grados(gps[2], gps[1])
        lng = _dms_a_grados(gps[4], gps[3])
    except (ValueError, TypeError, ZeroDivisionError, KeyError):
        return None
    # Algunas cámaras escriben 0,0 cuando no lograron fijar el GPS.
    if lat == 0 and lng == 0:
        return None
    return lat, lng


# --------------------------------------------------------------------------- fotos

def guardar_jpeg(img: Image.Image, destino: Path) -> None:
    """Orienta, reduce a LADO_MAX y guarda JPEG sin metadatos (privacidad: el EXIF de
    una foto del móvil trae ubicación exacta, modelo del teléfono y fecha)."""
    img = ImageOps.exif_transpose(img)
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        rgba = img.convert("RGBA")
        fondo = Image.new("RGB", rgba.size, (255, 255, 255))
        fondo.paste(rgba, mask=rgba.getchannel("A"))
        img = fondo
    else:
        img = img.convert("RGB")
    img.thumbnail((LADO_MAX, LADO_MAX), Image.Resampling.LANCZOS)
    destino.parent.mkdir(parents=True, exist_ok=True)
    # Sin pasar exif= ni icc_profile=, Pillow no escribe metadatos.
    img.save(destino, "JPEG", quality=CALIDAD_JPEG, optimize=True)


def abrir_imagen(origen) -> Image.Image:
    try:
        img = Image.open(origen)
        img.load()
        return img
    except (UnidentifiedImageError, OSError) as e:
        raise ErrorLugares(f"No se pudo leer la imagen: {e}")


def ruta_foto(nombre: str, id_: int) -> str:
    return f"fotos/{slug(nombre)}-{id_}.jpg"


def borrar_foto_si_huerfana(ruta, lugares) -> bool:
    """Borra fotos/… solo si ningún lugar de `lugares` la usa. Se limita a la carpeta
    fotos/ para que un lugar con una ruta rara no pueda borrar otros archivos."""
    if not isinstance(ruta, str) or not ruta.startswith("fotos/"):
        return False
    if any(l.get("foto") == ruta for l in lugares):
        return False
    archivo = (RAIZ / ruta).resolve()
    if FOTOS.resolve() not in archivo.parents or not archivo.is_file():
        return False
    archivo.unlink()
    return True


# ------------------------------------------------------------------------ lugares.js

def _leer_js(archivo: Path, variable: str):
    """Devuelve (cabecera, lista) de un archivo `window.<variable>=[...];`. La cabecera es todo
    lo anterior a la asignación.

    El comentario de cabecera menciona "window.PN_LUGARES=" entre comillas, así que la
    asignación real se busca solo al comienzo de una línea (lección al escribir esta
    herramienta: buscar la primera aparición del texto corta la cabecera por la mitad)."""
    texto = archivo.read_text(encoding="utf-8")
    m = re.compile(rf"^window\.{variable}=", re.MULTILINE).search(texto)
    if not m:
        raise ErrorLugares(f"{archivo.name} no tiene la línea 'window.{variable}=' al inicio de una línea.")
    cuerpo = texto[m.end():].strip()
    if not cuerpo.endswith(";"):
        raise ErrorLugares(f"{archivo.name} no termina en ';' después del JSON.")
    try:
        lista = json.loads(cuerpo[:-1])
    except json.JSONDecodeError as e:
        raise ErrorLugares(f"El JSON de {archivo.name} no es válido: {e}")
    if not isinstance(lista, list):
        raise ErrorLugares(f"El JSON de {archivo.name} debe ser una lista.")
    return texto[:m.start()], lista


def _escribir_js(archivo: Path, variable: str, cabecera: str, lista) -> None:
    """Un elemento por línea para que los diffs de git se lean bien. Escritura atómica:
    un corte a mitad de escritura no deja la página sin datos."""
    if lista:
        filas = ",\n".join(json.dumps(l, ensure_ascii=False, separators=(",", ":")) for l in lista)
        cuerpo = f"[\n{filas}\n]"
    else:
        cuerpo = "[]"
    contenido = f"{cabecera}window.{variable}={cuerpo};\n"
    fd, tmp = tempfile.mkstemp(dir=archivo.parent, prefix=f".{archivo.stem}-", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
            f.write(contenido)
        os.replace(tmp, archivo)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise


def leer_lugares_js():
    return _leer_js(LUGARES_JS, "PN_LUGARES")


def escribir_lugares_js(cabecera: str, lista) -> None:
    _escribir_js(LUGARES_JS, "PN_LUGARES", cabecera, lista)


def reemplazar_o_agregar(lista, lugar):
    """Devuelve (nueva_lista, lugar_anterior_o_None); conserva la posición al editar."""
    for i, l in enumerate(lista):
        if l.get("id") == lugar["id"]:
            return lista[:i] + [lugar] + lista[i + 1:], l
    return lista + [lugar], None


# --------------------------------------------------------------------- subcomandos

def cmd_agregar(args) -> None:
    nombre = args.nombre.strip()
    if not nombre:
        raise ErrorLugares("--nombre no puede estar vacío.")
    if (args.lat is None) != (args.lng is None):
        raise ErrorLugares("Pasa --lat y --lng juntas (o ninguna, para leerlas de la foto).")
    cat = args.cat or adivinar_categoria(nombre)

    origen = Path(args.foto)
    if not origen.is_file():
        raise ErrorLugares(f"No existe la foto: {origen}")
    img = abrir_imagen(origen)

    lat, lng = args.lat, args.lng
    if lat is None:
        gps = gps_de_exif(img)
        if gps is None:
            raise ErrorLugares(
                "La foto no trae GPS: pasa --lat y --lng (puedes copiarlas de Google Maps "
                "manteniendo pulsado el punto)"
            )
        lat, lng = gps
        print(f"GPS leído de la foto: {lat:.7f}, {lng:.7f}")
    lat, lng = round(lat, 7), round(lng, 7)
    validar_cerca_del_campus(lat, lng)

    id_ = args.id if args.id is not None else int(time.time() * 1000)
    ruta = ruta_foto(nombre, id_)
    guardar_jpeg(img, RAIZ / ruta)

    lugar = {"id": id_, "n": nombre, "c": cat, "lat": lat, "lng": lng, "f": args.piso}
    if args.desc and args.desc.strip():
        lugar["d"] = args.desc.strip()
    lugar["foto"] = ruta

    cabecera, lista = leer_lugares_js()
    lista, anterior = reemplazar_o_agregar(lista, lugar)
    escribir_lugares_js(cabecera, lista)
    if anterior and anterior.get("foto") != ruta:
        borrar_foto_si_huerfana(anterior.get("foto"), lista)
    accion = "actualizado" if anterior else "agregado"
    print(f"Lugar {accion}: id {id_}, '{nombre}', categoría {cat}, foto {ruta} ({len(lista)} en total)")


def validar_lugar(l, pos: int):
    """Devuelve (lugar_limpio, None) o (None, motivo)."""
    if not isinstance(l, dict):
        return None, "no es un objeto"
    id_, n, c, lat, lng = (l.get(k) for k in ("id", "n", "c", "lat", "lng"))
    if isinstance(id_, bool) or not isinstance(id_, int):
        # La página guarda ids numéricos, pero un float entero (1.7e12) también vale.
        if isinstance(id_, float) and id_.is_integer():
            id_ = int(id_)
        else:
            return None, "id ausente o no es un número entero"
    if not isinstance(n, str) or not n.strip():
        return None, "falta el nombre (n)"
    if c not in CATEGORIAS:
        return None, f"categoría (c) inválida: {c!r}"
    for etiqueta, v in (("lat", lat), ("lng", lng)):
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
            return None, f"{etiqueta} ausente o no numérica"
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        return None, "coordenadas fuera de rango"
    piso = l.get("f", 0)
    if isinstance(piso, bool) or not isinstance(piso, int):
        piso = 0
    limpio = {"id": id_, "n": n.strip(), "c": c, "lat": round(lat, 7), "lng": round(lng, 7), "f": piso}
    d = l.get("d")
    if isinstance(d, str) and d.strip():
        limpio["d"] = d.strip()
    foto = l.get("foto")
    if isinstance(foto, str) and foto:
        limpio["foto"] = foto
    return limpio, None


def cmd_importar(args) -> None:
    ruta = Path(args.archivo)
    if not ruta.is_file():
        raise ErrorLugares(f"No existe el archivo: {ruta}")
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as e:
        raise ErrorLugares(f"{ruta} no es un JSON válido: {e}")
    if isinstance(datos, dict):
        datos = datos.get("lugares")
    if not isinstance(datos, list):
        raise ErrorLugares("El archivo debe ser una lista de lugares o un objeto {\"lugares\":[...]}.")

    nuevos, saltados, repetidos = {}, 0, 0
    for pos, crudo in enumerate(datos, start=1):
        lugar, motivo = validar_lugar(crudo, pos)
        if lugar is not None:
            m = DATA_URL.match(lugar.get("foto", ""))
            if m:
                try:
                    img = abrir_imagen(io.BytesIO(base64.b64decode(m.group(1), validate=False)))
                except (binascii.Error, ValueError) as e:
                    lugar, motivo = None, f"foto base64 ilegible ({e})"
                except ErrorLugares as e:
                    lugar, motivo = None, f"foto ilegible ({e})"
                else:
                    lugar["foto"] = ruta_foto(lugar["n"], lugar["id"])
                    guardar_jpeg(img, RAIZ / lugar["foto"])
        if lugar is None:
            saltados += 1
            nombre = crudo.get("n") if isinstance(crudo, dict) else None
            print(f"  Salto el lugar #{pos}{f' ({nombre})' if nombre else ''}: {motivo}", file=sys.stderr)
            continue
        if lugar["id"] in nuevos:
            repetidos += 1
            print(f"  El id {lugar['id']} está repetido (#{pos}): gana el último", file=sys.stderr)
            del nuevos[lugar["id"]]  # reinsertar para que quede en la posición del último
        nuevos[lugar["id"]] = lugar

    if datos and not nuevos:
        raise ErrorLugares("Ningún lugar del archivo es válido: no cambio nada.")

    cabecera, anteriores = leer_lugares_js()
    lista = list(nuevos.values())
    escribir_lugares_js(cabecera, lista)
    # Fotos de lugares que ya no están publicados: ya nadie las usa.
    quitadas = sum(borrar_foto_si_huerfana(a.get("foto"), lista) for a in anteriores)
    print(f"Importados {len(lista)} lugares ({saltados} saltados, {repetidos} ids repetidos, "
          f"{quitadas} fotos viejas borradas). La lista anterior ({len(anteriores)}) fue reemplazada.")


def validar_camino(c, pos: int):
    """Devuelve (camino limpio, None) o (None, motivo). Formato en el encabezado de caminos.js."""
    if not isinstance(c, dict):
        return None, "no es un objeto"
    try:
        id_ = int(c.get("id"))
    except (TypeError, ValueError):
        return None, "falta el id o no es un número"
    pts = c.get("pts")
    if not isinstance(pts, list) or len(pts) < 2:
        return None, "necesita al menos 2 puntos"
    limpios = []
    for k, q in enumerate(pts, start=1):
        try:
            lat, lng, f = float(q["lat"]), float(q["lng"]), int(q.get("f", 0))
        except (TypeError, ValueError, KeyError):
            return None, f"el punto {k} no tiene lat/lng/piso válidos"
        if not math.isfinite(lat) or not math.isfinite(lng) or distancia_m(lat, lng, *CENTRO) > RADIO_MAX_M:
            return None, f"el punto {k} está fuera del campus"
        if not 0 <= f <= 5:
            return None, f"el punto {k} tiene piso {f} (debe ir de 0 a 5)"
        punto = {"lat": round(lat, 7), "lng": round(lng, 7), "f": f}
        if q.get("t") == "puerta":
            punto["t"] = "puerta"
        limpios.append(punto)
    return {"id": id_, "n": str(c.get("n") or f"Camino {pos}").strip(), "pts": limpios}, None


def cmd_caminos(args) -> None:
    """Publica los caminos interiores que exportó la página (reemplaza la lista de caminos.js)."""
    ruta = Path(args.archivo)
    if not ruta.is_file():
        raise ErrorLugares(f"No existe el archivo: {ruta}")
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as e:
        raise ErrorLugares(f"{ruta} no es un JSON válido: {e}")
    if isinstance(datos, dict):
        datos = datos.get("caminos")
    if not isinstance(datos, list):
        raise ErrorLugares("El archivo debe ser una lista de caminos o un objeto {\"caminos\":[...]}.")
    nuevos, saltados = {}, 0
    for pos, crudo in enumerate(datos, start=1):
        camino, motivo = validar_camino(crudo, pos)
        if camino is None:
            saltados += 1
            print(f"  Salto el camino #{pos}: {motivo}", file=sys.stderr)
            continue
        nuevos.pop(camino["id"], None)  # id repetido: gana el último
        nuevos[camino["id"]] = camino
    if datos and not nuevos:
        raise ErrorLugares("Ningún camino del archivo es válido: no cambio nada.")
    cabecera, anteriores = _leer_js(CAMINOS_JS, "PN_CAMINOS")
    _escribir_js(CAMINOS_JS, "PN_CAMINOS", cabecera, list(nuevos.values()))
    print(f"Importados {len(nuevos)} caminos ({saltados} saltados). "
          f"La lista anterior ({len(anteriores)}) fue reemplazada.")


def cmd_listar(args) -> None:
    _, lista = leer_lugares_js()
    if not lista:
        print("No hay lugares publicados.")
        return
    print(f"{'id':<15} {'nombre':<32} {'cat':<10} {'piso':>4}  coordenadas")
    for l in lista:
        print(f"{l.get('id')!s:<15} {str(l.get('n'))[:32]:<32} {str(l.get('c')):<10} "
              f"{l.get('f', 0)!s:>4}  {l.get('lat')}, {l.get('lng')}")
    print(f"{len(lista)} lugares")


def cmd_borrar(args) -> None:
    cabecera, lista = leer_lugares_js()
    quedan = [l for l in lista if l.get("id") != args.id]
    if len(quedan) == len(lista):
        raise ErrorLugares(f"No hay ningún lugar con id {args.id}.")
    escribir_lugares_js(cabecera, quedan)
    borrado = next(l for l in lista if l.get("id") == args.id)
    foto = borrar_foto_si_huerfana(borrado.get("foto"), quedan)
    print(f"Borrado '{borrado.get('n')}' (id {args.id})" + (f" y su foto {borrado['foto']}" if foto else ""))


# -------------------------------------------------------------------------- entrada

def construir_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Administra los lugares publicados del campus (lugares.js y fotos/).")
    sub = p.add_subparsers(dest="comando", required=True)

    a = sub.add_parser("agregar", help="agrega o edita un lugar a partir de una foto")
    a.add_argument("--nombre", required=True)
    a.add_argument("--foto", required=True, help="ruta de la foto; si trae GPS EXIF se usa para lat/lng")
    a.add_argument("--lat", type=float)
    a.add_argument("--lng", type=float)
    a.add_argument("--cat", choices=CATEGORIAS, help="si falta, se adivina por el nombre")
    a.add_argument("--piso", type=int, default=0, help="0 = planta baja")
    a.add_argument("--desc")
    a.add_argument("--id", type=int, help="id existente para editar ese lugar")
    a.set_defaults(func=cmd_agregar)

    i = sub.add_parser("importar", help="reemplaza la lista por la que exportó la página")
    i.add_argument("archivo")
    i.set_defaults(func=cmd_importar)

    sub.add_parser("listar", help="muestra los lugares publicados").set_defaults(func=cmd_listar)

    b = sub.add_parser("borrar", help="quita un lugar (y su foto si nadie más la usa)")
    b.add_argument("id", type=int)
    b.set_defaults(func=cmd_borrar)

    c = sub.add_parser("caminos", help="reemplaza los caminos interiores (caminos.js) por los que exportó la página")
    c.add_argument("archivo")
    c.set_defaults(func=cmd_caminos)
    return p


def main(argv=None) -> int:
    for flujo in (sys.stdout, sys.stderr):
        try:
            flujo.reconfigure(encoding="utf-8")  # la consola de Windows usa cp1252 por defecto
        except (AttributeError, ValueError):
            pass
    args = construir_parser().parse_args(argv)
    try:
        args.func(args)
    except ErrorLugares as e:
        print(f"Error: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
