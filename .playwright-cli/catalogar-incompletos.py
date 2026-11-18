"""Relaciona cada nodo incompleto de axe con su revisión y alcance explícitos.

Las medidas son las realizadas en la revisión del 2026-11-18; no convierten el
resultado automático en una certificación ni cubren todas las combinaciones.
"""
import json
from pathlib import Path

root = Path('.playwright-cli')
previous = json.loads((root / 'contraste-resultados.json').read_text(encoding='utf-8'))
current = json.loads((root / 'contraste-revision.json').read_text(encoding='utf-8'))
state_current = json.loads((root / 'contraste-estados-revision.json').read_text(encoding='utf-8'))

def review(case, target, theme):
    if case.startswith('nav-'):
        if target in ('.badge', '.trk') and case == 'nav-ar-perdida':
            return 'Corregido: el indicador ya no se dibuja bajo la capa de pérdida; el aviso de interrupción lo reemplaza.'
        if target == '.badge': return 'Texto gris azulado sobre capa oscura al 75 %: mínimo 6,05:1 sobre colores ensayados de la escena; centro visible en 390×844.'
        if target == '.trk': return 'Texto blanco sobre capa oscura al 82 %: mínimo 12,01:1 sobre colores ensayados de la escena; centro visible en 390×844.'
        if target == '.safe': return 'Corregido el solapamiento con la flecha: el aviso ahora está fuera de la escena; capa al 82 % sobre extremos del degradado, mínimo 12,49:1.'
        if target in ('.lost > b', '.lost > p'):
            return 'Capa de pérdida al 90 % sobre colores ensayados: título mínimo 14,52:1 y descripción 10,81:1; los centros no están cubiertos en 390×844.'
        if target in ('p', '.simulation-note'): return 'Texto de simulación sobre los tres extremos del degradado: mínimo 9,19:1.'
        if target in ('.t > b', '.inst > div > b'): return 'Texto blanco sobre la capa de banner/instrucción al 90 %: mínimo 17,13:1 sobre los extremos del degradado.'
        if target in ('.t > span', '.d > span', '#sim-min', '#sim-d'): return 'Texto secundario sobre la capa al 90 %: mínimo 10,32:1 sobre los extremos del degradado; #sim-min es texto numérico real aunque axe lo considere corto.'
        if target in ('.d > b', '#sim-m'): return 'Distancia turquesa y unidad sobre la capa al 90 %: mínimo 9,41:1 sobre los extremos del degradado; el valor numérico se evaluó como texto.'
        if target.startswith('button[data-v='):
            return 'Piso sin seleccionar: mínimo 5,45:1 sobre capa blanca al 10 %; seleccionado: mínimo 14,50:1 sobre capa blanca al 92 %. Se probaron los cuatro valores de la muestra.'
        if target.startswith('button[aria-label='):
            return 'Selector de vista sin seleccionar: mínimo 5,45:1 sobre capa blanca al 10 %; con hover y brillo al 94 %, mínimo calculado 4,80:1.'
    if case in ('crear','crear-error','editar') and target == 'textarea':
        ratio = '6,80:1' if theme == 'light' else '7,22:1'
        return 'Centro visible en 390×844 al desplazar el formulario; texto de ejemplo corregido, '+ratio+' sobre el fondo del campo. No se acredita cada posición de desplazamiento.'
    if case == 'modal-terminar':
        ratio = '7,52:1' if theme == 'light' else '10,33:1'
        return 'Centro del párrafo visible en 390×844; texto secundario '+ratio+' sobre superficie de hoja opaca. No se acredita cada tamaño o traducción.'
    return 'Pendiente: el selector no tiene una revisión específica registrada.'

def collect(data, label):
    rows=[]
    for entry in data:
        for rule in entry['incomplete']:
            for node in rule['nodes']:
                target=' '.join(node['target'])
                rows.append({'version':label,'tema':entry['theme'],'escenario':entry['case'],'selector':target,
                             'motivo_axe':node.get('summary',''),'revision':review(entry['case'],target,entry['theme'])})
    return rows

def collect_states(data, label):
    rows=[]
    for theme, result in data.items():
        official_theme={'claro':'light','oscuro':'dark'}.get(theme,theme)
        for item in result['issues']:
            if not item['incomplete']: continue
            html=item['element']
            if '<textarea' in html: target='textarea'
            elif 'data-a="modo"' in html: target='button[aria-label="Guía AR"]'
            elif 'data-v="3"' in html: target='button[data-v="3"]'
            elif 'data-v="0"' in html: target='button[data-v="0"]'
            else: target='selector no identificado'
            rows.append({'version':label,'tema':official_theme,'escenario':item['case'],'estado':item['state'],
                         'selector':target,'motivo_axe':'Contraste automático incompleto en estado emulado.',
                         'revision':review(item['case'],target,official_theme)})
    return rows

rows=(collect(previous['baseline'],'anterior')+collect(current,'posterior')+
      collect_states(previous['estados'],'estado anterior')+collect_states(state_current,'estado posterior'))
(root/'revision-incompletos.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'nodos':len(rows),'pendientes_sin_clasificar':sum(r['revision'].startswith('Pendiente:') for r in rows)},ensure_ascii=False))
