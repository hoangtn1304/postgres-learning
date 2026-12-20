"""Build a reproducible syllabus from the six exact manual snapshots.
Run after manuals.py with the same archive directory. Each term is scoped to a page.
"""
import sys, re, hashlib, json, gzip, html
from pathlib import Path
from xml.etree import ElementTree as ET
def clean(s):
 return ' '.join(html.unescape(re.sub('<[^>]+>', '',s)).split()).strip().rstrip(' #')
def title(s):
 return re.sub(r'^(?:(?:Chapter|Part|Appendix) )?(?:[0-9]+|[A-Z]|[IVX]+)(?:\.\d+)*\. ', '', clean(s))
def group(doc):
 if doc.startswith('release-'):return 'Release changes'
 if doc.startswith(('app-','sql-','ref-','reference','ecpg-','pgbench','pg-','libpq-')):return 'Commands & clients'
 if doc.startswith(('tutorial','intro-','history','notation','docguide','resources','bug-')):return 'Getting started'
 if doc.startswith(('runtime-','auth-','admin','backup','continuous-','high-','warm-','monitoring','wal-','logical-replication','manage-','user-','maintenance','routine-','disk-','server-','install','creating-','upgrading','kernel-','config-','ssl-','encryption','client-','database-','preventing-')):return 'Operations'
 if doc.startswith(('queries','sql','ddl','dml','syntax','datatype','functions','typeconv','indexes','index','explicit','mvcc','transaction-','performance','using-explain','planner','textsearch','parallel','geqo','row-estimation')):return 'SQL & performance'
 if doc.startswith(('catalog','storage','protocol','system-','bki','btree','gin','spgist','brin','gist','xlog','wal','query-','pageinspect','am','custom-','indexam','internals')):return 'Database internals'
 return 'Extensions & other topics'
topics={}
for v in (17,18,19,16,15,14):
 bundle=json.load(gzip.open(Path(sys.argv[1])/f'{v}.gz'))
 pages=bundle['pages']
 assert len(pages)==json.load(open('manuals.json'))[str(v)]['pages']
 terms={}
 root=ET.fromstring(pages['bookindex.html'])
 for node in root.iter():node.tag=node.tag.split('}')[-1]
 def visit(dl,prefix=''):
  previous=''
  for entry in dl:
   if entry.tag=='dt':
    word=(entry.text or '').strip().strip(',').strip()
    previous=(prefix+' · ' if prefix else '')+word
    for a in entry.findall('a[@class="indexterm"]'):
     file=a.get('href').split('#')[0]
     if file in pages and word:terms.setdefault(file,set()).add(previous)
   elif entry.tag=='dd':
    for nested in entry.findall('dl'):visit(nested,previous)
 for dl in root.findall('.//div[@class="indexdiv"]/dl'):visit(dl)
 for file,heading in bundle['titles'].items():
  doc=file[:-5]
  if doc in ['index','bookindex','legalnotice','bibliography','preface','release']:continue
  page=title(heading)
  if not page:continue
  def add(term,kind):
   if not term:return
   key=doc+'|'+term.casefold()
   item=topics.setdefault(key,dict(id=hashlib.sha256(key.encode()).hexdigest()[:10],doc=doc,title=term,page=page,area=group(doc),kind=kind,versions=[]))
   if v not in item['versions']:item['versions'].append(v)
  add(page,'Page')
  for h in re.findall(r'<h[1-6][^>]*>(.*?)</h[1-6]>',pages[file],re.S):
   sub=title(h)
   if not sub or sub in ('Note','Warning','Tip','Important','Caution','Synopsis','Description','Parameters','Notes','Outputs','Examples','See Also','Compatibility','Introduction','Overview','References','Table of Contents','Options','Environment','Files','Usage','Diagnostics','Caveats','Name','Authors','Returns'):continue
   add(sub,'Section')
  for label in sorted(terms.get(file,())):add(label,'Index')
for t in topics.values():t['versions'].sort()
assert len(set(t['id'] for t in topics.values()))==len(topics)
Path('topics.json').write_text(json.dumps(list(topics.values()),ensure_ascii=False,separators=(',',':')))
print(len(topics),'units across',len(set(t['doc'] for t in topics.values())),'distinct manual page names')
