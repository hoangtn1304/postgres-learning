const $=s=>document.querySelector(s)
const storeKey='inside-pg-v1'
let data={done:[],last:'architecture',runs:{}},current,stop=()=>{}
try{const old=JSON.parse(localStorage.getItem(storeKey));if(old?.runs&&Array.isArray(old.done))data=old}catch{}
function save(){
 queueSync()
 try{localStorage.setItem(storeKey,JSON.stringify(data));$('#save').textContent='Progress saved in this browser'}catch{$('#save').textContent='Progress available for this visit only'}
}
function navigation(){
 let group=''
 const tail=course.slice(-24)
 const visible=course.filter(l=>!l.version||l===current||tail.includes(l))
 $('nav').innerHTML=visible.map(l=>{
 const heading=l.group===group?'':'<h3>'+l.group+'</h3>';group=l.group
 const done=data.done.includes(l.id)
 return heading+'<a href="#'+l.id+'" '+(l===current?'aria-current="page"':'')+'><i class="'+(done?'done':'')+'">'+(done?'✓':'')+'</i>'+l.name+'</a>'
 }).join('')
 if(visible.length<course.length)$('nav').insertAdjacentHTML('beforeend','<a href="#coverage">Browse all labs in Coverage</a>')
 $('#count').textContent=data.done.length+' / '+course.length
 latest();$('progress').max=course.length; $('progress').value=data.done.length
}
for(let n=14;n<=18;n++)$('#version').add(new Option('PostgreSQL '+n,'pg'+n))
$('#version').onchange=e=>{if(e.target.value)location.hash=e.target.value}
$('#toggle').onclick=()=>$('#toggle').setAttribute('aria-expanded',$('#menu').classList.toggle('open'))
$('nav').onclick=()=>{$('#menu').classList.remove('open');$('#toggle').setAttribute('aria-expanded','false')}
async function display(){
 stop();stop=()=>{}
 const key=location.hash.slice(1)||data.last
 $('#menu').classList.remove('open');$('#toggle').setAttribute('aria-expanded','false')
 manualTicket++
 const manual=key.startsWith('manual/')||key==='coverage'
 $('#learning').hidden=manual;$('#reader').hidden=!manual
 if(key==='coverage'){window.scrollTo(0,0);showCoverage();return}
 if(manual){manualView(key);return}
 $('#reader').replaceChildren()
 $('#readHere').hidden=key==='practice'
 $('#practice-notes').hidden=true;$('#quiz').hidden=false;$('#offer').hidden=true
 $('#reason').hidden=true
 if(key==='practice'){
 current=null;data.last='practice';navigation();adaptiveView();window.scrollTo(0,0);return
 }
 const ticket=manualTicket
 const l=current=course.find(c=>c.id===key)||course[0],index=course.indexOf(l)
 if(l.version&&!l.routes){
 $('#learning').hidden=true;$('#reader').hidden=false
 $('#reader').textContent='Opening lesson…'
 try{
 const response=await fetch('/api/lesson/'+l.id,{cache:'no-store'})
 if(!response.ok)throw Error()
 const lab=await response.json()
 if(ticket!==manualTicket)return
 if(lab.id!==l.id||!Array.isArray(lab.routes))throw Error()
 Object.assign(l,lab);scenes[l.id]={labels:l.labels,initial:l.initial,routes:l.routes}
 $('#reader').replaceChildren();$('#reader').hidden=true;$('#learning').hidden=false
 }catch{
 if(ticket===manualTicket){
 $('#reader').textContent='Could not load this lesson. '
 const retry=document.createElement('button')
 retry.textContent='Try again';retry.onclick=display;$('#reader').append(retry)
 }
 return
 }
 }
 data.last=l.id;navigation();practiceLink();save()
 $('#offer').hidden=l.version||!data.adaptive.session
 const v=l.version||(l.id.startsWith('pg')?l.id.slice(2):'17')
 if(l.reason){$('#reason').hidden=false;$('#reason').textContent='Why this lesson · '+l.reason}
 $('#version').value=l.id.startsWith('pg')?l.id:''
 $('#crumb').textContent=l.group+' / PostgreSQL '+v+' / '+(index+1)+' of '+course.length
 $('h1').textContent=l.title;document.title=l.title+' · Inside Postgres'
 for(const field of ['intro','task','detail','question'])$('#'+field).textContent=l[field]
 $('#readHere').href='#manual/'+v+'/'+l.doc+'.html'
 $('#reference').href='https://www.postgresql.org/docs/'+v+'/'+l.doc+'.html'
 $('#choices').replaceChildren();$('#feedback').textContent=''
 const updateNext=()=>{
 const next=course.slice(index+1).find(c=>!data.done.includes(c.id))||course.find(c=>c!==l&&!data.done.includes(c.id))||course[(index+1)%course.length]
 $('#next').href='#'+next.id;$('#next').textContent=(data.done.length===course.length?'Review · ':'Next · ')+next.name
 }
 for(const answer of (index%3===1?[l.other,l.correct]:[l.correct,l.other])){
 const b=document.createElement('button');b.textContent=answer
 const mark=(user)=>{
 const pass=answer===l.correct
 for(const btn of $('#choices').children)btn.className=''
 b.className=pass?'right':'wrong'
 $('#feedback').textContent=(pass?'Correct. ':'Try again. ')+l.why
 if(user){
 if(pass&&!data.done.includes(l.id)){data.done.push(l.id);navigation();updateNext()}
 onQuiz(l.id,pass);$('#offer').hidden=!!l.version
 }
 if(pass&&data.done.length===course.length)$('#feedback').textContent+=' You completed all available checks.'
 }
 b.onclick=()=>mark(true)
 $('#choices').append(b)
 if(data.done.includes(l.id)&&answer===l.correct)mark(false)
 }
 updateNext()
 $('#viewer').replaceChildren()
 if(scenes[l.id])mount(l.id)
 else{
 const frame=document.createElement('iframe')
 frame.src='labs/'+l.id+'.html';frame.title=l.title
 $('#viewer').append(frame)
 const size=e=>{if(e.source===frame.contentWindow&&Number.isFinite(e.data?.labHeight))frame.style.height=Math.min(2200,e.data.labHeight)+'px'}
 window.addEventListener('message',size);stop=()=>window.removeEventListener('message',size)
 }
 window.scrollTo(0,0)
}
window.addEventListener('hashchange',display)
function mount(key){
 const {labels,initial,routes}=scenes[key]
 const view=$('#viewer')
 view.innerHTML='<div class="sim"><div class="modes"></div><div class="board"><svg aria-hidden="true"></svg></div><div class="guide"><small></small><h2></h2><p aria-live="polite"></p><div class="actions"><button id="run"></button><button id="prev">Back</button><button id="again">Restart</button></div></div></div>'
 const button=(parent,label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b}
 let [route,pos]=data.runs[key]||[0,0],busy=false,epoch=0
 const modes=routes.map(([name],i)=>button($('.modes'),name,()=>{route=i;reset(0)}))
 const board=$('.board'),wire=$('.board svg')
 const nodes=labels.map((label,i)=>button(board,label,()=>{if(i===routes[route][pos+1]?.[0])advance();else $('.guide p').textContent=label+' · '+nodes[i].querySelector('span').textContent+'. '+(routes[route][pos+1]?'Continue from '+labels[routes[route][pos+1][0]]+'.':'Run the other scenario to compare.')}))
 function lines(){
 const box=board.getBoundingClientRect()
 const center=i=>{const r=nodes[i].getBoundingClientRect();return [r.left+r.width/2-box.left,r.top+r.height/2-box.top]}
 wire.innerHTML=routes[route].slice(1).map(([a,b],i)=>{
 const [x,y]=center(a),[X,Y]=center(b)
 return '<path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="'+(i===pos?'#77e9c8':'#425d80')+'" stroke-width="2" stroke-dasharray="'+(i===pos?'6 4':'3 5')+'"/>'
 }).join('')
 return center
 }
 function show(){
 const seq=routes[route],event=seq[pos+1],state=initial.slice()
 for(const step of seq.slice(1,pos+1))Object.assign(state,step[4])
 modes.forEach((b,i)=>b.setAttribute('aria-pressed',route===i))
 nodes.forEach((b,i)=>{b.innerHTML=labels[i]+'<span>'+state[i]+'</span>';b.className=i===event?.[0]?'active':i===seq[pos]?.[1]?'arrived':''})
 $('.guide small').textContent=event?'STEP '+(pos+1)+' OF '+(seq.length-1):'RUN COMPLETE'
 $('.guide h2').textContent=event?labels[event[0]]+' to '+labels[event[1]]:seq[0]
 $('.guide p').textContent=event?event[3]:seq[pos][3]+' Compare the other run.'
 $('#run').textContent=event?event[2]:'Try '+routes[1-route][0]
 $('#prev').disabled=pos===0;$('#run').disabled=false;lines()
 data.runs[key]=[route,pos];save()
 }
 function reset(to){epoch++;busy=false;board.querySelectorAll('.moving').forEach(e=>e.remove());pos=to;show()}
 async function advance(){
 if(busy)return
 const step=routes[route][pos+1]
 if(!step){route=1-route;reset(0);return}
 const t=epoch;busy=true;$('#run').disabled=true
 const g=document.createElement('div');g.className='moving';g.textContent=step[2];board.append(g)
 const center=lines(),at=i=>{const [x,y]=center(i);return 'translate('+(x-g.offsetWidth/2)+'px,'+(y-g.offsetHeight/2)+'px)'}
 await g.animate([{transform:at(step[0])},{transform:at(step[1])}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?30:920,easing:'ease-in-out'}).finished
 g.remove();if(t!==epoch)return;pos++;busy=false;show()
 }
 $('#prev').onclick=()=>reset(Math.max(0,pos-1));$('#again').onclick=()=>reset(0);$('#run').onclick=advance
 const ro=new ResizeObserver(lines);ro.observe(board);stop=()=>{epoch++;ro.disconnect()}
 show()
}
startCourse()
