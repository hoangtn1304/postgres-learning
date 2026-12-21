// Only aggregate learning signals leave the browser. Pending uploads survive reloads.
let syncTimer,loadTimer,uploaded,online=false
function cloudNote(note){document.querySelector('#cloud').textContent=note}
function queueSync(){
 if(!online)return
 clearTimeout(syncTimer)
 syncTimer=setTimeout(sendSummary,350)
}
async function sendSummary(){
 if(!online)return
 const {stats:allStats,finished}=data.adaptive||{stats:{},finished:0}
 const stats=Object.fromEntries(Object.entries(allStats).sort((a,b)=>b[1].seen-a[1].seen).slice(0,40))
 const reading=Object.keys(data.read||{}).slice(-12)
 const snapshot=JSON.stringify({done:data.done.slice(-40),stats,finished,reading})
 if(snapshot===uploaded||(!data.done.length&&!Object.keys(stats).length&&!finished&&!reading.length))return
 const sync=data.sync??={device:crypto.randomUUID(),seq:0}
 if(sync.snapshot!==snapshot){
 sync.seq++;sync.snapshot=snapshot
 try{localStorage.setItem(storeKey,JSON.stringify(data))}catch{}
 }
 try{
 const r=await fetch('/api/progress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...JSON.parse(snapshot),device:sync.device,seq:sync.seq}),keepalive:true})
 if(!r.ok)throw Error()
 if(sync.snapshot===snapshot){uploaded=snapshot;cloudNote('Progress summary saved for AI lessons')}
 }catch{cloudNote('Progress upload pending. Retrying on return.')}
}
function latest(){
 const labs=course.filter(c=>c.version)
 const l=labs.slice().reverse().find(c=>!data.done.includes(c.id))||labs.at(-1)
 const featured=document.querySelector('#featured')
 if(!l)return
 featured.href='#'+l.id
 featured.querySelector('span').textContent=l.name
 featured.querySelector('b').textContent=data.done.includes(l.id)?'Latest AI lab':'New AI lab'
 featured.hidden=false
}
async function refresh(){
 if(!/^https?:$/.test(location.protocol)){cloudNote('AI library available on the private site');return}
 try{
 const r=await fetch('/api/library',{cache:'no-store'})
 if(!r.ok)throw Error()
 const labs=await r.json()
 if(!Array.isArray(labs))throw Error()
 let added=false
 for(const l of labs){
 if(course.some(c=>c.id===l.id))continue
 course.push({...l,group:'AI lessons'})
 added=true
 }
 if(!online)cloudNote('AI library connected')
 online=true;latest();queueSync()
 if(added&&current!==undefined){
 navigation()
 if(location.hash==='#coverage'&&!$('.filters input')?.value&&!Array.from(document.querySelectorAll('.filters select')).some(e=>e.value)&&window.scrollY<200)showCoverage()
 }
 }catch{cloudNote('AI library unavailable. Core lessons still work.')}
}
async function startCourse(){
 await refresh()
 display()
 window.addEventListener('pagehide',sendSummary)
 window.addEventListener('online',refresh)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)sendSummary();else refresh()})
 setInterval(()=>{if(!document.hidden)refresh()},300000)
}
