"""Index offline documentation from the official PGDG postgresql-doc-N packages.
Input has one directory per major version containing its extracted html directory."""
import json, sys, re, gzip, hashlib, base64, html
from pathlib import Path
root=Path(sys.argv[1])
catalog={}
for version in range(14,20):
    d=next((root/str(version)).rglob('legalnotice.html')).parent
    pages={p.name:p.read_text() for p in d.glob('*.html')}
    assert 'Permission to use' in pages['legalnotice.html']
    titles={}
    name='index.html'
    while name and name not in titles:
        src=pages[name]
        titles[name]=' '.join(html.unescape(re.search(r'<title>(.*?)</title>',src,re.S).group(1)).split())
        match=re.search(r'<link rel="next" href="([^"]+)"',src)
        name=match.group(1) if match else None
    for name in sorted(pages.keys()-titles.keys()):
        titles[name]=' '.join(html.unescape(re.search(r'<title>(.*?)</title>',pages[name],re.S).group(1)).split())
    images={p.name:base64.b64encode(p.read_bytes()).decode() for p in d.glob('*.svg')}
    missing=set()
    for src in pages.values():
        for path in re.findall(r'<(?:a|img|object) [^>]*?(?:href|src|data)="([^"]+)"',src):
            file=path.split('#')[0]
            if file.endswith(('.html','.svg')) and '/' not in file and file not in pages and file not in images:missing.add(file)
        assert not re.search(r'<script\b|<iframe\b|\son\w+=["\x27]',src,re.I)
    assert not missing, missing
    data=dict(titles=titles,pages=pages,images=images,css=(d/'stylesheet.css').read_text())
    content=gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=6,mtime=0)
    (root/f'{version}.gz').write_bytes(content)
    catalog[version]=dict(pages=len(pages),version=titles['index.html'],size=len(content),digest=hashlib.sha256(content).hexdigest())
    print(version,len(pages),len(images),len(content))
Path('manuals.json').write_text(json.dumps(catalog,indent=2))
