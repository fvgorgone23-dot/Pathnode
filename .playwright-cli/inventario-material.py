"""Lee el catálogo público Material observado en el navegador, sin ejecutar su código.

El bundle y la versión se observaron el 2026-11-18 mediante recursos de Orca.
La lectura del manifiesto evita confundir HTML que exige JavaScript con una
fuente inaccesible; no se adivinan identificadores de contenido.
"""
import ast
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import requests
from urllib.parse import urlsplit, urlunsplit

spec = importlib.util.spec_from_file_location('android_inventory',Path(__file__).with_name('inventario-android.py'))
android = importlib.util.module_from_spec(spec)
spec.loader.exec_module(android)
BUNDLE = 'https://m3.material.io/static/angular/main.7b04c9960e6358df.js'
script = requests.get(BUNDLE,timeout=40).text
version = re.search(r'carbonVersion:"([^"]+)"',script)[1]
embedded = [json.loads(ast.literal_eval(m[1])) for m in re.finditer(r"JSON\.parse\(('(?:\\.|[^'\\])*')\)",script)]
manifest = next(o['v'] for o in embedded if isinstance(o,dict) and any('exportedCarbonFileId' in x for x in o.get('v',[])))

def load_page(entry):
    url = 'https://m3.material.io/'+entry['slug']
    data_url = 'https://m3.material.io/_dsm/content/m3/'+version+'/'+entry['exportedCarbonFileId']
    response = requests.get(data_url,timeout=40)
    data = response.json()
    sections = []
    for section in data.get('sections',[]):
        if section.get('isVisible') is False:
            continue
        blocks = []
        for block in section.get('contentBlocks',[]):
            if block.get('isHidden'):
                continue
            for chunk in block.get('contentChunks',[]):
                for key in ('htmlValue','footer'):
                    html = chunk.get(key)
                    if html:
                        tree=android.Tree();tree.feed(html)
                        for node in tree.root.walk():
                            if node.tag in ('p','li','h2','h3','h4','tr'):
                                if node.tag=='li' and any(x.tag in ('p','li') for x in list(node.walk())[1:]):
                                    continue
                                text=android.clean(node.text())
                                if text:blocks.append({'tipo':node.tag,'texto':text})
                if chunk.get('altText'):
                    blocks.append({'tipo':'alternativa de imagen','texto':chunk['altText']})
        sections.append({'nombre':section['name'],'bloques':blocks})
    return {'url':url,'titulo':data.get('title'),'json_publico':data_url,'version_publicada':version,
            'consultada_utc':datetime.now(timezone.utc).isoformat(timespec='seconds'),'actualizada':data.get('updatedTimestamp'),
            'sha256':hashlib.sha256(response.content).hexdigest(),'http':response.status_code,'secciones':sections,'acceso':'contenido público recuperado'}

if __name__=='__main__':
    import sys
    inventory=json.loads(Path('auditoria-android/fuentes.json').read_text(encoding='utf-8'))
    direct=sorted({urlunsplit((urlsplit(link['url']).scheme,urlsplit(link['url']).netloc,urlsplit(link['url']).path.rstrip('/'),'',''))
                   for source in inventory for link in source['enlaces'] if urlsplit(link['url']).netloc=='m3.material.io'})
    selected=[];unresolved=[]
    def tab_slug(label):
        return re.sub(r'[^a-z0-9]+','-',label.lower()).strip('-')
    def known_path(entry,path):
        allowed = {'','overview'} | {tab_slug(tab['label']) for tab in entry.get('tabs',[])}
        allowed |= {s for tab in entry.get('tabs',[]) for s in tab.get('alternateSlugs',[])}
        return any(path==slug or (path.startswith(slug+'/') and path[len(slug)+1:] in allowed)
                   for slug in [entry['slug']]+entry.get('alternateSlugs',[]) if slug)
    for link in direct:
        path=urlsplit(link).path.strip('/')
        matches=[entry for entry in manifest if entry.get('exportedCarbonFileId') and
                 known_path(entry,path)]
        if matches:
            entry=max(matches,key=lambda e:len(e['slug']))
            if entry not in selected:selected.append(entry)
        elif not path:
            entry=next(e for e in manifest if e['slug']=='')
            if entry not in selected:selected.append(entry)
        else:unresolved.append(link)
    legacy_path=Path('auditoria-android/material-enlaces-antiguos.json')
    legacy=json.loads(legacy_path.read_text(encoding='utf-8-sig')) if legacy_path.exists() else []
    for resolution in legacy:
        resources=resolution.get('observada',{}).get('content',[])
        for resource in resources:
            filename=resource.rsplit('/',1)[-1]
            entry=next((e for e in manifest if e.get('exportedCarbonFileId')==filename),None)
            if entry and entry not in selected:selected.append(entry)
    with ThreadPoolExecutor(max_workers=6) as pool:
        records=list(pool.map(load_page,selected))
    metadata=[{**{k:v for k,v in record.items() if k!='secciones'},
               'secciones':[{'nombre':s['nombre'],'bloques_detectados':len(s['bloques'])} for s in record['secciones']]}
              for record in records]
    output={'bundle_observado':BUNDLE,'version':version,'enlaces_directos':direct,'sin_resolucion_manifiesto':unresolved,'resoluciones_navegador':legacy,'paginas':metadata}
    Path('auditoria-android/material.json').write_text(json.dumps(output,ensure_ascii=False,indent=2),encoding='utf-8')
    if '--resumen' in sys.argv:
        print(json.dumps({'paginas':len(records),'enlaces_directos':len(direct),'sin_resolucion':unresolved,'titulos':[r['titulo'] for r in records]},ensure_ascii=True))
    elif '--pautas' in sys.argv:
        requested=sys.argv[sys.argv.index('--pautas')+1:]
        for record in records:
            if any(record['url'].endswith('/'+slug) for slug in requested):
                print('\nFUENTE '+record['url'])
                for section in record['secciones']:
                    if section['nombre'] not in ('Guidelines','Accessibility','Applying type','Transition patterns','Applying easing and duration'):
                        continue
                    print('SECCION '+section['nombre'])
                    seen=set()
                    for block in section['bloques']:
                        text=block['texto']
                        if text in seen:continue
                        seen.add(text)
                        if block['tipo'] in ('p','li','h2','h3'):
                            print(text.encode('ascii','backslashreplace').decode())
    elif '--leer' in sys.argv:
        requested=sys.argv[sys.argv.index('--leer')+1:]
        for record in records:
            if any(s in record['url'] for s in requested):print(json.dumps(record,ensure_ascii=True))
