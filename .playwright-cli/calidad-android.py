"""Extrae IDs oficiales y sus pruebas sin convertir una descarga en cumplimiento.

Mantiene metadatos de las páginas Tier 1 nuevas y los identificadores de tablas;
la evaluación y la paráfrasis se redactan por separado en la matriz.
"""
import importlib.util
import json
from pathlib import Path
import re
spec=importlib.util.spec_from_file_location('inventory',Path(__file__).with_name('inventario-android.py'))
inventory=importlib.util.module_from_spec(spec);spec.loader.exec_module(inventory)
root='https://developer.android.com/docs/quality-guidelines/'
paths=['core-app-quality','adaptive-app-quality/tier-3','adaptive-app-quality/tier-2','adaptive-app-quality/tier-1']
paths+=['adaptive-app-quality/experiences/'+s for s in ('desktop','foldables','camera-audio','stylus')]
results=[]
for path in paths:
    record=inventory.fetch(root+path)
    requirements=[]
    for block in record['bloques']:
        if block['tipo']!='tr':continue
        text=block['texto']
        match=re.match(r'^([A-Za-z][\w-]+)\s+(T-[\w-]+)',text)
        if not match or text.startswith('T-'):continue
        requirements.append({'id':match[1],'pruebas':list(dict.fromkeys(re.findall(r'\bT-[\w-]+',text))),
                             'seccion':block['seccion']})
    item={k:v for k,v in record.items() if k not in ('bloques','moviles')}
    item['criterios_oficiales']=requirements
    results.append(item)
Path('auditoria-android/calidad.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps([{'url':r['url'],'ids':[c['id'] for c in r['criterios_oficiales']]} for r in results],ensure_ascii=True))
