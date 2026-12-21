function cloudNote(note){document.querySelector('#cloud').textContent=note}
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
 cloudNote('AI lesson generation paused')
 latest()
 if(added&&current!==undefined){
 navigation()
 if(location.hash==='#coverage'&&!$('.filters input')?.value&&!Array.from(document.querySelectorAll('.filters select')).some(e=>e.value)&&window.scrollY<200)showCoverage()
 }
 }catch{cloudNote('AI library unavailable. Core lessons still work.')}
}
async function startCourse(){
 await refresh()
 display()
 window.addEventListener('online',refresh)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 setInterval(()=>{if(!document.hidden)refresh()},300000)
}
