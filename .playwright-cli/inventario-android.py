"""Inventario reproducible de fuentes Android para la auditoría solicitada (2026-11-18).

Recorre el catálogo móvil oficial, no todo developer.android.com. Conserva enlaces
directos de contenido para que la revisión distinga referencias de implementación,
Material y recursos externos; HTTP 200 no equivale a una pauta leída.
"""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit, urlunsplit
from pathlib import Path
import hashlib
import json
import re
import requests
import sys

ROOT = 'https://developer.android.com/design/ui/mobile'

class Node:
    def __init__(self, tag='', attrs=None, parent=None):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs or []), parent, []
    def text(self):
        if self.tag in ('script', 'style', 'devsite-code'):
            return ''
        return ' '.join(x.text() if isinstance(x, Node) else x for x in self.children)
    def walk(self):
        yield self
        for child in self.children:
            if isinstance(child, Node):
                yield from child.walk()

class Tree(HTMLParser):
    def __init__(self):
        super().__init__()
        self.root = self.current = Node('root')
    def handle_starttag(self, tag, attrs):
        child = Node(tag, attrs, self.current)
        self.current.children.append(child)
        if tag not in ('area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'):
            self.current = child
    def handle_endtag(self, tag):
        node = self.current
        while node.parent is not None:
            if node.tag == tag:
                self.current = node.parent
                return
            node = node.parent
    def handle_data(self, data):
        self.current.children.append(data)

def clean(text):
    return re.sub(r'\s+', ' ', text).strip()

def canonical(url):
    parts = urlsplit(url)
    return urlunsplit((parts.scheme, parts.netloc, parts.path.rstrip('/'), '', ''))

def fetch(url):
    record = {'url': url, 'consultada_utc': datetime.now(timezone.utc).isoformat(timespec='seconds')}
    try:
        response = requests.get(url, timeout=40)
        record.update(http=response.status_code, final=response.url, sha256=hashlib.sha256(response.content).hexdigest())
        tree = Tree()
        tree.feed(response.text)
        nodes = list(tree.root.walk())
        body = next((n for n in nodes if 'devsite-article-body' in n.attrs.get('class','')), None)
        body = body or next((n for n in nodes if n.tag == 'article'), tree.root)
        record['titulo'] = clean(next((n.text() for n in nodes if n.tag == 'h1'), ''))
        record['titulo'] = record['titulo'].split(' Stay organized')[0] or clean(next((n.text() for n in nodes if n.tag == 'title'), ''))
        record['actualizada'] = next(iter(re.findall(r'Last updated\s+([0-9-]+)\s+UTC', response.text)), None)
        mobile_links = {canonical(urljoin(response.url,n.attrs['href'])) for n in nodes
                        if n.tag == 'a' and '/design/ui/mobile/' in n.attrs.get('href','')}
        record['moviles'] = sorted(link for link in mobile_links if urlsplit(link).netloc == 'developer.android.com'
                                  and urlsplit(link).path.startswith('/design/ui/mobile/'))
        record['enlaces'] = [{'url': urljoin(response.url,n.attrs['href']), 'texto':clean(n.text())}
                             for n in body.walk() if n.tag == 'a' and n.attrs.get('href') and not n.attrs['href'].startswith('#')]
        section = ''
        blocks = []
        for n in body.walk():
            if n.tag in ('h2','h3','h4'):
                section = clean(n.text())
                blocks.append({'tipo':n.tag, 'seccion':section, 'ancla':n.attrs.get('id',''), 'texto':section})
            elif n.tag in ('p','li','tr','figcaption'):
                if n.tag == 'li' and any(x.tag in ('p','li') for x in list(n.walk())[1:]):
                    continue
                text = clean(n.text())
                if text:
                    blocks.append({'tipo':n.tag, 'seccion':section, 'ancla':n.attrs.get('id',''), 'texto':text})
        record['bloques'] = blocks
        record['acceso'] = 'accesible' if response.status_code == 200 and blocks else 'sin contenido de pautas'
    except Exception as error:
        record.update(acceso='error', error=str(error), moviles=[], enlaces=[], bloques=[])
    return record

if __name__ == '__main__':
    if '--referencias' in sys.argv:
        known=json.loads(Path('auditoria-android/fuentes.json').read_text(encoding='utf-8'))
        urls=sorted({canonical(link['url']) for page in known for link in page['enlaces']
                     if urlsplit(link['url']).netloc=='developer.android.com' and '/design/ui/mobile' not in urlsplit(link['url']).path}
                    -{page['url'] for page in known})
        with ThreadPoolExecutor(max_workers=6) as pool:
            extras=list(pool.map(fetch,urls))
        metadata=[]
        for record in extras:
            item={k:v for k,v in record.items() if k!='bloques'}
            item['secciones']=[{k:b[k] for k in ('tipo','seccion','ancla')} for b in record['bloques'] if b['tipo'].startswith('h')]
            item['bloques_detectados']=len(record['bloques'])
            metadata.append(item)
        Path('auditoria-android/referencias.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2),encoding='utf-8')
        print(json.dumps({'referencias':len(extras),'http':{str(code):sum(p.get('http')==code for p in extras) for code in {p.get('http') for p in extras}}}))
        sys.exit()
    pending, seen, records = [ROOT], set(), []
    with ThreadPoolExecutor(max_workers=6) as pool:
        while pending:
            batch = sorted(set(pending)-seen)
            if not batch:
                break
            seen.update(batch)
            found = list(pool.map(fetch, batch))
            records.extend(found)
            pending = [link for item in found for link in item.get('moviles',[]) if link not in seen]
        records.extend(pool.map(fetch, ['https://developer.android.com/docs/quality-guidelines/core-app-quality',
                                       'https://developer.android.com/docs/quality-guidelines/adaptive-app-quality']))
    if '--guardar' in sys.argv:
        destination = Path('auditoria-android')
        destination.mkdir(exist_ok=True)
        inventory = []
        for record in records:
            item = {key: value for key, value in record.items() if key != 'bloques'}
            item['secciones'] = [{key:block[key] for key in ('tipo','seccion','ancla')} for block in record['bloques'] if block['tipo'].startswith('h')]
            item['bloques_detectados'] = len(record['bloques'])
            inventory.append(item)
        (destination/'fuentes.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),encoding='utf-8')
        print(json.dumps({'paginas':len(records),'salida':str(destination/'fuentes.json')},ensure_ascii=True))
    elif '--resumen' in sys.argv:
        print(json.dumps([dict(url=r['url'], titulo=r.get('titulo'), http=r.get('http'), bloques=len(r['bloques']),
                               caracteres=sum(len(b['texto']) for b in r['bloques'])) for r in records], ensure_ascii=True))
    else:
        print(json.dumps(records, ensure_ascii=True))
