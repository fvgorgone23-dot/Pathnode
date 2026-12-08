#!/usr/bin/env python3
"""Previsualiza la conversión de borradores de caminos sin modificar ni publicar los datos.

Uso: python herramientas/convertir_borradores.py borradores.json
Acepta la lista exportada por Pathnode o el objeto local pn_caminos_cambios. La salida
estándar es un informe JSON; los borrados locales se informan, nunca se ejecutan.
Los identificadores del informe son referencias al origen, no UUID de Supabase.
"""

import json
import math
import sys
from pathlib import Path


def convertir(datos):
    if isinstance(datos, dict) and isinstance(datos.get('caminos'), list):
        datos = datos['caminos']
    eliminaciones = []
    if isinstance(datos, dict):
        eliminaciones = [str(k) for k, v in datos.items() if v is None]
        datos = [v for v in datos.values() if v is not None]
    if not isinstance(datos, list):
        raise ValueError('Se esperaba una lista de caminos o un objeto de borradores')
    puntos, conexiones, ids = [], [], set()
    for camino in datos:
        if not isinstance(camino, dict) or isinstance(camino.get('id'), bool) or not isinstance(camino.get('id'), int) or camino['id'] <= 0:
            raise ValueError('Cada camino necesita un identificador entero positivo')
        ident = camino['id']
        if ident in ids:
            raise ValueError(f'Identificador de camino repetido: {ident}')
        ids.add(ident)
        cadena = camino.get('pts')
        if not isinstance(cadena, list) or not 2 <= len(cadena) <= 1000:
            raise ValueError(f'El camino {ident} debe tener entre 2 y 1000 puntos')
        anterior = None
        for posicion, punto in enumerate(cadena):
            if not isinstance(punto, dict):
                raise ValueError(f'Punto inválido en {ident}:{posicion}')
            lat, lng, piso = punto.get('lat'), punto.get('lng'), punto.get('f')
            numero = lambda x: isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)
            if not numero(lat) or not numero(lng) or not -90 <= lat <= 90 or not -180 <= lng <= 180 or type(piso) is not int or not 0 <= piso <= 5 or punto.get('t') not in (None, 'puerta'):
                raise ValueError(f'Coordenadas, piso o tipo inválidos en {ident}:{posicion}')
            if ((lat - 8.29713) * 110574) ** 2 + ((lng + 62.71165) * 110154) ** 2 > 700 ** 2:
                raise ValueError(f'Punto fuera del campus en {ident}:{posicion}')
            actual = {'origen_camino': ident, 'origen_posicion': posicion, 'lat': lat, 'lng': lng,
                      'piso': piso, 'tipo': 'puerta' if punto.get('t') == 'puerta' else 'paso'}
            puntos.append(actual)
            if anterior is not None:
                conexiones.append({'origen_camino': ident, 'origen_posicion': posicion - 1,
                                   'desde': f'{ident}:{posicion - 1}', 'hasta': f'{ident}:{posicion}',
                                   'tipo': 'escalera' if anterior['piso'] != piso else 'pasillo',
                                   'estado': 'pendiente'})
            anterior = actual
    return {'puntos': puntos, 'conexiones': conexiones, 'eliminaciones_locales': eliminaciones}


def main():
    if len(sys.argv) != 2:
        print('Uso: python herramientas/convertir_borradores.py borradores.json', file=sys.stderr)
        return 2
    try:
        datos = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
        print(json.dumps(convertir(datos), ensure_ascii=False, indent=2, allow_nan=False))
    except (OSError, ValueError, json.JSONDecodeError) as error:
        print(f'No se pudo convertir: {error}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
