async function showCoverage(){
 current=null;navigation();practiceLink()
 const host=$('#reader')
 $('#version').value=''
 document.title='Lesson coverage · Inside Postgres'
 host.innerHTML='<p role="status">Loading the lesson catalogue…</p>'
 const ticket=manualTicket
 try{
 const res=await fetch('/api/coverage',{cache:'no-store'})
 if(!res.ok)throw Error()
 const {rows,lessons,queue,total,covered,activity}=await res.json()
 if(ticket!==manualTicket)return
 const fmt=n=>n.toLocaleString('en-US')
 const byId=new Map(lessons.map(l=>[l.id,l.name]))
 host.innerHTML=`<div id="crumbdoc">POSTGRESQL 14–19</div><h1>Lesson coverage</h1>
 <p>See which topics have an interactive lab and which are still in the reading list.</p>
 <div class="overview"><div><small>Topics with a lab</small><strong>${fmt(covered)} / ${fmt(total)}</strong><progress aria-label="Topics with a lab" value="${covered}" max="${total}"></progress></div><div><small>Interactive coverage</small><strong>${(100*covered/total).toFixed(2)}%</strong></div><div><small>Published labs</small><strong>${fmt(lessons.length)}</strong></div><div><small>Still to teach</small><strong>${fmt(total-covered)}</strong></div></div>
 <p class="pace"><b>Last 24 hours</b> · ${fmt(activity.lastDay)} new labs · ${fmt(activity.topicsLastDay)} newly linked topics</p>
 <details><summary>How we count coverage</summary><p>The inventory combines page titles, named sections, alphabetic index entries and a few explicitly mapped lab concepts. The same term on the same manual page counts once across releases. Similar terms on different pages can count separately. Navigation, boilerplate and some generic headings are excluded.</p><p>A topic counts when a published exercise teaches it. One exercise can cover several topics. This measures linked topics, not mastery or every detail in the prose. The 6,946 manual pages include repeated versions. Your quizzes and reading marks are separate.</p></details>
 <h2>Next in the publishing queue</h2><div class="upcoming"></div>
 <p class="hint">The tutor checks hourly. Each new lab has two scenarios, a quiz and an official reference. Counts update after publication.</p>
 <h2>Browse the inventory</h2>
 <div class="filters"><input type="search" aria-label="Search topics" placeholder="Search topics or pages"><select aria-label="Topic area"><option value="">All areas</option></select><select aria-label="Coverage status"><option value="">All topics</option><option value="lab">Has a lab</option><option value="todo">Reading only</option></select></div>
 <div class="pages"><span role="status"></span><button>Previous</button><button>Next</button></div><div class="topics"></div>`
 const link=(text,url)=>{const e=document.createElement('a');e.textContent=text;e.href=url;return e}
 const manual=(doc,v)=>'#manual/'+v+'/'+doc+'.html'
 for(const item of queue.slice(0,3))$('.upcoming').append(link(item.targets[0][1]===item.page?item.page:item.page+' · '+item.targets[0][1],manual(item.doc,item.version)))
 if(!queue.length)$('.upcoming').textContent='All tracked topics have a lab.'
 const [search,area,status]=$('.filters').children
 const [count,prev,next]=$('.pages').children
 for(const a of [...new Set(rows.map(t=>t.area))].sort()){
 const group=rows.filter(t=>t.area===a)
 area.add(new Option(a+' ('+group.filter(t=>t.lab).length+'/'+fmt(group.length)+')',a))
 }
 let offset=0
 function render(){
 const q=search.value.trim().toLowerCase()
 const matches=rows.filter(t=>(!area.value||area.value===t.area)&&(!status.value||(status.value==='lab')===!!t.lab)&&[t.title,t.page,t.doc,byId.get(t.lab)||''].some(k=>k.toLowerCase().includes(q)))
 const limit=20
 count.textContent=matches.length?fmt(offset+1)+'–'+fmt(Math.min(offset+limit,matches.length))+' of '+fmt(matches.length):'No matching topics'
 prev.disabled=offset===0;next.disabled=offset+limit>=matches.length
 $('.topics').replaceChildren()
 for(const item of matches.slice(offset,offset+limit)){
 const row=document.createElement('div'),left=document.createElement('div'),small=document.createElement('small')
 const v=item.versions.includes(17)?17:item.versions.at(-1)
 small.textContent=item.kind+' · '+(item.title!==item.page?item.page:item.area)+' · PG '+item.versions.join(', ')
 left.append(link(item.title,manual(item.doc,v)),small)
 row.append(left)
 if(item.lab){const lab=link('Play · '+byId.get(item.lab),'#'+item.lab);lab.className='play';row.append(lab)}
 else{const badge=document.createElement('small');badge.textContent='Reading only';row.append(badge)}
 $('.topics').append(row)
 }
 }
 for(const field of [search,area,status])field.oninput=()=>{offset=0;render()}
 prev.onclick=()=>{offset-=20;render()};next.onclick=()=>{offset+=20;render()}
 render()
 }catch{if(ticket===manualTicket)host.textContent='Coverage is temporarily unavailable. Reload to retry.'}
}
