#!/usr/bin/env python3
"""Pruebas de conversión sin acceso a la red ni cambios en los archivos de origen."""
import copy
import unittest

from convertir_borradores import convertir


class Conversion(unittest.TestCase):
    def test_conserva_orden_pisos_puertas_y_borrado(self):
        camino = {'id': 17, 'pts': [{'lat': 8.297, 'lng': -62.711, 'f': 0, 't': 'puerta'},
                                    {'lat': 8.297, 'lng': -62.711, 'f': 0},
                                    {'lat': 8.297, 'lng': -62.711, 'f': 1}]}
        origen = {'17': camino, '18': None}
        copia = copy.deepcopy(origen)
        resultado = convertir(origen)
        self.assertEqual(origen, copia)
        self.assertEqual(len(resultado['puntos']), 3)
        self.assertEqual(resultado['puntos'][0]['tipo'], 'puerta')
        self.assertEqual([c['tipo'] for c in resultado['conexiones']], ['pasillo', 'escalera'])
        self.assertTrue(all(c['estado'] == 'pendiente' for c in resultado['conexiones']))
        self.assertEqual(resultado['eliminaciones_locales'], ['18'])

    def test_rechaza_identificadores_repetidos_y_coordenadas_invalidas(self):
        camino = {'id': 1, 'pts': [{'lat': 8, 'lng': -62, 'f': 0}] * 2}
        with self.assertRaises(ValueError):
            convertir([camino, camino])
        camino['pts'] = [{'lat': float('nan'), 'lng': -62, 'f': 0}] * 2
        with self.assertRaises(ValueError):
            convertir([camino])


if __name__ == '__main__':
    unittest.main()
