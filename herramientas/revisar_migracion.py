#!/usr/bin/env python3
"""Revisa datos publicados antes de migrarlos, sin modificar archivos ni enviar información.

Uso: python herramientas/revisar_migracion.py
Los cambios guardados solo en un teléfono no están en estos archivos y deben exportarse aparte.
"""

import json
import sys
from pathlib import Path

from lugares import RAIZ, LUGARES_JS, CAMINOS_JS, _leer_js, validar_camino, validar_lugar


def revisar(archivo, variable, validar):
    _, entradas = _leer_js(archivo, variable)
    errores, ids = [], set()
    for posicion, entrada in enumerate(entradas, 1):
        limpio, motivo = validar(entrada, posicion)
        if motivo:
            errores.append(f"{variable} #{posicion}: {motivo}")
            continue
        identificador = limpio["id"]
        if identificador in ids:
            errores.append(f"{variable} #{posicion}: id {identificador} repetido")
        ids.add(identificador)
        if variable == "PN_LUGARES" and limpio.get("foto"):
            foto = limpio["foto"]
            ruta = (RAIZ / foto).resolve()
            if not ruta.is_relative_to(RAIZ.resolve()) or not ruta.is_file():
                errores.append(f"{variable} #{posicion}: foto local no disponible: {foto}")
    return {"cantidad": len(entradas), "errores": errores}


def main():
    try:
        informe = {
            "lugares": revisar(LUGARES_JS, "PN_LUGARES", validar_lugar),
            "caminos": revisar(CAMINOS_JS, "PN_CAMINOS", validar_camino),
        }
    except (OSError, ValueError) as error:
        print(f"No se pudieron leer los datos: {error}", file=sys.stderr)
        return 1
    print(json.dumps(informe, ensure_ascii=False, indent=2))
    return int(any(dato["errores"] for dato in informe.values()))


if __name__ == "__main__":
    sys.exit(main())
