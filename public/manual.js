// The server accepts only archives matching the bundled PGDG package manifest.
let cachedManual,manualTicket=0
async function manualView(key){
 const ticket=++manualTicket
 const [,requested,page,anchor]=key.split('/')
 const version=/^1[4-9]$/.test(requested)?requested:'17'
 const file=/^[a-z0-9_-]+\.html$/i.test(page)?page:'index.html'
 const link=(name,v=version)=>'#manual/'+v+'/'+name
 const root=$('#reader')
 data.last=key
 current=null;navigation();practiceLink();save()
 $('#version').value=''
 root.innerHTML='<div id="crumbdoc">REFERENCE LIBRARY</div><h1>PostgreSQL manuals</h1><div class="reading"><label>Version <select id="edition"></select></label><input id="find" type="search" placeholder="Search this manual" aria-label="Full-text search"></div><p id="bookstate" role="status">Opening the PostgreSQL '+version+' manual…</p><div id="results"></div><div id="paper"></div>'
 for(let n=14;n<=19;n++)$('#edition').add(new Option('PostgreSQL '+n,n))
 $('#edition').value=version
 $('#edition').onchange=e=>{location.hash=link(file,e.target.value)}
 document.title='PostgreSQL '+version+' manual · Inside Postgres'
 window.scrollTo(0,0)
 const search=$('#find')
 search.disabled=true
 try{
 if(cachedManual?.version!==version){
 const response=await fetch('/manuals/'+version)
 if(!response.ok)throw Error('Unavailable')
 const payload=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
 if(ticket!==manualTicket)return
 const full=Object.entries(payload.pages).map(([name,markup])=>[name,markup.replace(/<[^>]*>/g,' ').replace(/&nbsp;|\s+/g,' ').toLowerCase()])
 cachedManual={version,...payload,full}
 }
 const book=cachedManual
 const {titles,pages}=book
 const name=Object.hasOwn(pages,file)?file:'index.html'
 const read=data.read??={}
 const flag=version+'/'+name
 search.disabled=false
 const results=$('#results'),paper=$('#paper')
 function a(name,text){
 const el=document.createElement('a');el.href=link(name);el.textContent=text;return el
 }
 const stats=()=>{
 $('#bookstate').textContent=titles['index.html']+' · '+book.full.length.toLocaleString('en-US')+' pages · '+book.full.filter(([p])=>read[version+'/'+p]).length+' read in this browser'
 }
 stats()
 let timer
 search.oninput=()=>{
 clearTimeout(timer)
 timer=setTimeout(()=>{
 if(ticket!==manualTicket)return
 const query=search.value.trim().toLowerCase()
 results.replaceChildren();paper.hidden=!!query
 if(!query)return
 const matches=book.full.filter(([p,content])=>titles[p].toLowerCase().includes(query)||content.includes(query)).sort(([p],[q])=>Number(titles[q].toLowerCase().includes(query))-Number(titles[p].toLowerCase().includes(query)))
 const count=document.createElement('p')
 count.textContent=matches.length+' matching pages'
 results.append(count)
 for(const [p] of matches){
 const hit=a(p,(read[version+'/'+p]?'✓ ':'')+titles[p])
 hit.addEventListener('click',()=>{search.value='';search.oninput()})
 results.append(hit)
 }
 },160)
 }
 const tools=document.createElement('div');tools.className='reading links'
 const toggle=document.createElement('button')
 const update=()=>{toggle.textContent=read[flag]?'✓ Read · undo':'Mark as read';toggle.setAttribute('aria-pressed',!!read[flag])}
 toggle.onclick=()=>{if(read[flag])delete read[flag];else read[flag]=true;update();save();stats()}
 update()
 tools.append(a('index.html','Contents'),a('bookindex.html','Concept index'),a('legalnotice.html','License'),toggle)
 paper.append(tools)
 const tip=document.createElement('small')
 tip.textContent='Marking a page as read shares its title reference with your private AI tutor. Quiz scores stay separate.'
 paper.append(tip)
 if(name!==file)paper.append('This page is missing in this edition. Showing the table of contents.')
 for(const l of course.filter(c=>c.doc+'.html'===name)){
 const lab=document.createElement('a')
 lab.href='#'+l.id;lab.className='linkedLab';lab.textContent='Interactive lab · '+l.name;paper.append(lab)
 }
 const node=document.createElement('div')
 paper.append(node)
 const shadow=node.attachShadow({mode:'open'})
 const parsed=new DOMParser().parseFromString(pages[name],'text/html')
 const content=parsed.body
 for(const a of content.querySelectorAll('a[href]')){
 const href=a.getAttribute('href')
 if(href.startsWith('#'))a.href=link(name+'/'+href.slice(1))
 else if(Object.hasOwn(pages,href.split('#')[0]))a.href=link(href.replace('#','/'))
 else if(/^https?:/.test(href)){a.target='_blank';a.rel='noopener noreferrer'}
 else a.removeAttribute('href')
 }
 for(const img of content.querySelectorAll('img,object,embed')){
 const src=img.getAttribute('src')||img.getAttribute('data')
 if(!book.images[src])continue
 const image=document.createElement('img');image.src='data:image/svg+xml;base64,'+book.images[src];image.alt=img.getAttribute('alt')||src
 img.replaceWith(image)
 }
 const style=document.createElement('style')
 style.textContent=book.css+' :host{display:block;font:16px/1.65 system-ui;color:#192f40;overflow-wrap:anywhere} a{color:#116959;text-underline-offset:3px} .navheader,.navfooter{font-size:14px} table{max-width:100%;border-collapse:collapse} td,th{padding:6px} img{max-width:100%;height:auto} pre{background:#112338;color:#def6fa;padding:14px;overflow:auto;border-radius:8px} code{font-size:.95em} .table,.informaltable{overflow-x:auto} dd{margin-left:1.25em} h1,h2,h3{line-height:1.25} .title{color:#162e3d} '
 shadow.append(style,...content.childNodes)
 document.title=titles[name]+' · PostgreSQL '+version
 if(anchor)shadow.getElementById(anchor)?.scrollIntoView()
 }catch{
 if(ticket!==manualTicket)return
 $('#bookstate').textContent='This copy could not be loaded. '
 const a=document.createElement('a');a.href='https://www.postgresql.org/docs/'+version+'/'+file;a.textContent='Open the official manual'
 $('#bookstate').append(a)
 }
}
