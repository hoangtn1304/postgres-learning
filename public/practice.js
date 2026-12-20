// Only explicit answers update mastery. Rendering completed quizzes never records attempts.
function setupLearning(profile){
 profile.adaptive??={stats:{},finished:0,clock:0,session:null}
 return profile.adaptive
}
function recordAnswer(a,id,pass){
 const stat=a.stats[id]??={errors:0,streak:0,seen:0}
 stat.seen=++a.clock
 if(pass){stat.streak++;stat.errors=Math.max(0,stat.errors-1)}
 else{stat.errors=Math.min(4,stat.errors+2);stat.streak=0}
}
function recommend(a,done,focus){
 const scores=course.filter(c=>!c.version).map(({id},i)=>{
 const s=a.stats[id]||{errors:0,streak:0,seen:0}
 const studied=done.includes(id)||!!s.seen
 const age=a.clock-s.seen
 const recent=a.lastTopics?.includes(id)
 const score=(focus===id&&a.review===id?1000:0)+(recent&&!s.errors&&!focus?-45:0)+s.errors*100+(focus===id?50:0)+(studied?20:0)+Math.min(age,15)-Math.min(s.streak,6)-i/100
 return {id,score,level:s.errors?0:Math.min(2,Math.floor((s.streak+Number(done.includes(id)))/2)),studied,errors:s.errors}
 }).sort((x,y)=>y.score-x.score)
 const lead=scores[0]
 const links=[['architecture','page-read','buffer-clock','dirty-eviction'],['plan','tree','pg14','pg16'],['isolation','vacuum','locks','pg17'],['checkpoint','wal-recovery','stream','dirty-eviction'],['pg18','page-read'],['pg15','locks']]
 const related=links.find(g=>g.includes(lead.id))||[]
 const count=lead.level===2?3:lead.level===1?2:1
 const rest=scores.slice(1).sort((x,y)=>y.score-x.score+12*(Number(related.includes(y.id))-Number(related.includes(x.id))))
 const chosen=[lead,...rest.slice(0,count-1)]
 const reason=lead.errors?'Your recent answers suggest another pass at '+course.find(c=>c.id===lead.id).name+'.':lead.level===2?'You’ve solved several decisions in this area. Combine three situations in one run.':lead.level===1?'You’re ready to connect two concepts in one run.':lead.studied?'Revisit a topic you’ve already explored with new starting conditions.':'Start with a short diagnostic. Your choices shape the next run.'
 return {topics:chosen.map(({id,level})=>({id,level})),reason}
}
function generate(focus){

 const a=setupLearning(data)
 const next=recommend(a,data.done,focus)
 // Avoid a repeat even for a short drill with only a few distinct outcomes.
 const old=a.session&&signature(a.session)
 for(let i=0;i<24;i++){
  a.session={...next,seed:crypto.getRandomValues(new Uint32Array(1))[0],at:0,tries:0,missed:[],solved:false,wrong:null}
  if(!old||old!==signature(a.session))break
 }
 function signature(run){return JSON.stringify(buildRun(run).map(lab=>[lab.title,lab.initial,lab.steps.map(s=>s.prompt)]))}
 return a.session
}
function onQuiz(id,pass){
 const a=setupLearning(data)
 recordAnswer(a,id,pass)
 if(id.startsWith("ai-")){save();practiceLink();return}
 if(!a.session||(!a.session.at&&!a.session.solved&&!a.session.tries))generate(id)
 save();practiceLink()
}
function practiceLink(){
 const a=setupLearning(data)
 const link=$('#adaptive-link')
 const s=a.session
 const focus=s?.topics[0].id
 const name=course.find(c=>c.id===focus)?.name
 link.innerHTML='<b>Personal practice</b><span>'+(s?(s.at||s.tries||s.solved?'Resume':'Ready')+' · '+name:'Generate my first lab')+'</span><small>'+a.finished+' runs completed</small>'
 link.classList.toggle('selected',location.hash==='#practice')
}
function adaptiveView(){
 const a=setupLearning(data)
 let s=a.session||generate()
 let list,active=true,locked=false
 const board=$('#viewer')
 const rebuild=()=>{
 list=buildRun(s).flatMap((lab,j)=>{
 const state=lab.initial.slice()
 return lab.steps.map((step,i)=>{
 const before=state.slice()
 Object.assign(state,step.changes)
 return {lab,step,before,after:state.slice(),j,i}
 })
 })
 }
 function render(){
 const {lab,step,before,after,j,i}=list[s.at]
 const l=course.find(c=>c.id===lab.id),v=l.id.startsWith('pg')?l.id.slice(2):17
 const solved=s.solved
 $('h1').textContent=lab.title
 document.title=lab.title+' · Personal practice'
 $('#intro').textContent=s.reason
 $('#crumb').textContent='Personal practice / Run '+(a.finished+1)+' / '+l.name+' / PostgreSQL '+v
 $('#task').textContent='Predict the next change. Choose an answer below the diagram to see the result. Your starting values and follow-up topics change with your answers.'
 $('#detail').textContent=l.detail
 $('#reference').href='https://www.postgresql.org/docs/'+v+'/'+l.doc+'.html'
 $('#quiz').hidden=true
 $('#next').href='#'+l.id;$('#next').textContent='Review · '+l.name
 $('#version').value=''
 board.innerHTML='<div class="sim personal"><div class="bar"><b>Case '+(j+1)+' of '+s.topics.length+'</b><small>Decision '+(s.at+1)+' / '+list.length+'</small></div><div class="board"></div><div class="guide"><small>'+(solved?'OUTCOME':'YOUR PREDICTION')+'</small><h2></h2><div class="actions"></div><p role="status"></p></div></div>'
 const diagram=$('.board'),nodes=[]
 lab.labels.forEach((label,k)=>{
 const tile=document.createElement('div');tile.className='part'
 const value=document.createElement('span')
 tile.textContent=label;value.textContent=(solved?after:before)[k]
 if(solved&&before[k]!==after[k])tile.classList.add('changed')
 tile.append(value);diagram.append(tile);nodes.push(tile)
 })
 $('.guide h2').textContent=step.prompt
 const btn=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('.actions').append(b);return b}
 if(solved){
 $('.guide p').textContent=step.answer+'. '+step.why
 btn(s.at===list.length-1?'Finish run':i===lab.steps.length-1?'Next case':'Next decision',()=>{
 if(s.at===list.length-1){finish();return}
 s.at++;s.solved=false;s.wrong=null;render()
 }).id='run'
 }else{
 for(const answer of step.options){
 const b=btn(answer,async()=>{
 if(locked)return
 const pass=answer===step.answer
 s.tries++
 if(!pass){
 if(!s.missed.includes(s.at)){s.missed.push(s.at);recordAnswer(a,l.id,false)}
 s.wrong=answer;render();return
 }
 locked=true
 if(!s.missed.includes(s.at))recordAnswer(a,l.id,true)
 s.solved=true;s.wrong=null;save()
 for(const option of $('.actions').children)option.disabled=true
 const packet=document.createElement('div')
 packet.className='moving';packet.textContent=step.item;diagram.append(packet)
 const base=diagram.getBoundingClientRect()
 const pos=k=>{const r=nodes[k].getBoundingClientRect();return 'translate('+(r.left-base.left+r.width/2-packet.offsetWidth/2)+'px,'+(r.top-base.top+r.height/2-packet.offsetHeight/2)+'px)'}
 await packet.animate([{transform:pos(step.from)},{transform:pos(step.to)}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?20:780,easing:'ease-in-out'}).finished
 locked=false;if(active)render()
 })
 if(answer===s.wrong)b.className='incorrect'
 }
 $('.guide p').textContent=s.wrong?'Try again. '+step.hint:''
 }
 const notes=$('#practice-notes')
 notes.hidden=false;notes.innerHTML='<h2>This run</h2>'
 s.topics.forEach(({id},k)=>{
 const item=document.createElement('a')
 item.href='#'+id;item.textContent=(k<j?'✓ ':'')+course.find(c=>c.id===id).name
 if(k===j)item.className='here'
 notes.append(item)
 })
 const jump=document.createElement('button');jump.textContent='Show a different run'
 jump.onclick=()=>{if(!locked){s=generate();rebuild();render()}}
 notes.append(jump)
 practiceLink();save()
 }
 function finish(){
 const score=list.length-s.missed.length
 a.finished++
 a.lastTopics=s.topics.map(t=>t.id)
 const focus=s.missed.length?list[s.missed[0]].lab.id:null
 a.review=focus
 if(focus){a.stats[focus].errors=Math.max(a.stats[focus].errors,1);a.stats[focus].streak=0}
 a.recent??=[]
 a.recent.unshift({title:list[0].lab.title,total:list.length,score})
 a.recent.length=Math.min(5,a.recent.length)
 s=generate(focus)
 save();practiceLink()
 $('#crumb').textContent='Personal practice / Run '+a.finished
 $('h1').textContent='Run complete'
 $('#intro').textContent='Your next lab is ready.'
 board.innerHTML='<div class="sim"><div class="guide"><small>FIRST TRY</small><h2>'+score+' of '+list.length+' decisions</h2><p></p><button id="run">Start next lab</button></div></div>'
 const label=course.find(c=>c.id===s.topics[0].id).name
 $('.guide p').textContent='Up next · '+label+'. '+s.reason
 $('#run').onclick=()=>{rebuild();render()}
 $('#practice-notes').innerHTML='<h2>Recent runs</h2>'
 for(const r of a.recent){const item=document.createElement('p');item.textContent=r.title+' · '+r.score+'/'+r.total;$('#practice-notes').append(item)}
 $('#task').textContent='Continue with your generated lab, or return to the course to learn a new topic.'
 const next=course.find(c=>!data.done.includes(c.id))||course[0]
 $('#next').href='#'+next.id;$('#next').textContent='Course · '+next.name
 }
 rebuild();render();stop=()=>{active=false}
}
