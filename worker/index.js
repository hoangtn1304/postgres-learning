// Single learner. Sites authenticates both the owner and the scheduled author at dispatch.
// Never share this Site without separating learner records and author access first.
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(message,status=400)=>json({error:message},status)
const int=(n,max=100000000)=>Number.isInteger(n)&&n>=0&&n<=max
const str=(s,len=500)=>typeof s==='string'&&s.trim()&&s.length<=len&&!/[<>\u0000-\u001f]/.test(s)
const strings=(a,len)=>Array.isArray(a)&&a.every(s=>str(s,len))
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)
const fields=['id','name','title','version','intro','task','detail','doc','question','correct','other','why','reason','labels','initial','routes']
const spec={
 instructions:'POST /api/author as application/json with {revision,batch:[{lesson,concepts},...]}. Send 1–8 complete lessons per batch, up to 64000 characters. Continue with more batches using nextRevision. No run quota. concepts contains 1–8 distinct uncovered IDs from one page per lab. Use the queued doc and version. Teach each concept explicitly. Check rejected entries and correct only those. The server verifies saved payloads and returns receipts, concept IDs and both simulated final states. Compare receipts with expected results. On timeout, GET /api/lesson/ID before retrying. On stale revision GET /api/author again. GET /api/author?offset=N for more document groups.',
 quality:'Use the official versioned manual. Each route needs 4–7 steps with concrete data. Each step note must explain its effect in at least 30 characters. Use different state transitions for the two routes. At least 100 characters for detail, 40 each for task and why. Unique exercise and question. No filler. Check that every concept is actually demonstrated.',
 fields, format:'id = ai- plus lowercase slug max 55 characters. version = integer 14 to 19. doc = official version-specific PostgreSQL manual page basename without .html, e.g. storage-toast. name = short sidebar topic. title, intro, task, detail, reason, question, correct, other (incorrect option), why (answer explanation) are nonempty plain strings. reason explains the learning goal. No angle brackets, control characters, markup or newlines. Max 500 characters per field, name 45, title 95, options 110.',
 diagram:'labels = array of 4 or 6 distinct component names, initial = same length array of starting values. routes = exactly two arrays, each [scenarioName, step, step, step, ...] with 4 to 7 steps. Each step is [fromIndex,toIndex,movingLabel,explanation,changes]. Zero-based distinct indexes. changes is an object mapping one or more node index strings to updated string values. All labels, values and scenario names max 35 characters. Each route resets to initial. Make each transition change what learners can see and contrast both outcomes.'
}
function validate(l){
 if(!plain(l)||fields.some(k=>!(k in l))||Object.keys(l).length!==fields.length)return 'Check required fields'
 for(const k of fields.slice(0,13))if(k!=='version'&&!str(l[k],({name:45,title:95,correct:110,other:110})[k]||500))return 'Invalid text in '+k
 if(!/^ai-[a-z0-9-]{2,52}$/.test(l.id)||!/^[-a-z0-9]+$/.test(l.doc)||!int(l.version,19)||l.version<14||l.correct===l.other)return 'Check id, version, doc or answers'
 if(!strings(l.labels,35)||![4,6].includes(l.labels.length)||new Set(l.labels).size!==l.labels.length||!strings(l.initial,35)||l.initial.length!==l.labels.length)return 'Invalid nodes'
 if(!Array.isArray(l.routes)||l.routes.length!==2)return 'Two routes required'
 if(l.detail.trim().length<100||l.task.trim().length<40||l.why.trim().length<40)return 'Explain the mechanism, comparison task and quiz feedback in detail'
 if(norm(l.correct)===norm(l.other))return 'Answer choices must be different'
 const max=l.labels.length-1
 for(const route of l.routes){
 if(!Array.isArray(route)||route.length<5||route.length>8||!str(route[0],35))return 'Invalid route'
 const state=l.initial.slice()
 for(const step of route.slice(1)){
 if(!Array.isArray(step)||step.length!==5)return 'Bad step length'
 const [a,b,label,note,delta]=step
 if(!int(a,max)||!int(b,max)||a===b||!str(label,35)||!str(note)||!plain(delta))return 'Check step fields'
 if(note.trim().length<30)return 'Explain what changes and why at each step'
 const keys=Object.keys(delta)
 if(!keys.every(i=>/^[0-5]$/.test(i)&&Number(i)<=max&&str(delta[i],35))||!keys.some(k=>state[k]!==delta[k]))return 'Every step must change a node value'
 Object.assign(state,delta)
 }
 }
 if(norm(l.routes[0][0])===norm(l.routes[1][0]))return 'Scenarios need different names'
 if(trace(l.routes[0])===trace(l.routes[1]))return 'Scenarios need distinct transitions'
 const notes=l.routes.flatMap(r=>r.slice(1).map(step=>norm(step[3])))
 if(new Set(notes).size<notes.length-1)return 'Repeated explanations'
}
const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ')
const trace=r=>JSON.stringify(r.slice(1).map(([a,b,,,change])=>[a,b,change]))
const outcome=l=>l.routes.map(route=>Object.assign([...l.initial],...route.slice(1).map(s=>s[4])))
async function fingerprint(l){
 const source=l.routes.map(trace).sort().join('|')
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source))
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')

}
async function library(db){
 const {results}=await db.prepare('SELECT payload,created FROM lessons ORDER BY revision').all()
 return [...results.map(r=>({...JSON.parse(r.payload),created:r.created})),{...hotLesson,created:Date.UTC(2026,11,20,16,39)}].sort((a,b)=>a.created-b.created)
}
// Keep the work cursor independent of the learner's progress.
async function catalog(db,offset=0){
 const {results}=await db.prepare("SELECT id,revision,created,json_extract(payload,'$.question') question,json_extract(payload,'$.title') title,json_extract(payload,'$.signature') signature,json_extract(payload,'$.name') name,json_extract(payload,'$.concepts') ids FROM lessons ORDER BY revision").all()
 const lessons=[...core,{id:hotLesson.id,name:hotLesson.name},...results.map(({id,name})=>({id,name}))]
 const names=new Set(lessons.map(x=>x.id)),owner=new Map()
 for(const row of results)for(const key of JSON.parse(row.ids||'[]'))owner.set(key,row.id)
 const rows=topics.map(t=>({...t,lab:names.has(t.lab)?t.lab:owner.get(t.id)}))
 const pending=rows.filter(t=>!t.lab)
 const revision=(results.at(-1)?.revision??-1)+1
 const groups=new Map()
 for(const t of pending){
 if(!groups.has(t.doc))groups.set(t.doc,[])
 groups.get(t.doc).push(t)
 }
 const queue=[]
 for(const [doc,items] of Array.from(groups).slice(offset)){
 const first=items[0],version=first.versions.includes(17)?17:first.versions.at(-1)
 queue.push({doc,version,page:first.page,area:first.area,targets:items.filter(t=>t.versions.includes(version)).slice(0,8).map(t=>[t.id,t.title])})
 if(queue.length===24)break
 }
 const recent=results.filter(r=>r.created>Date.now()-86400000)
 const activity={lastDay:recent.length,topicsLastDay:recent.reduce((n,r)=>n+JSON.parse(r.ids||'[]').length,0),lastWrite:results.at(-1)?.created}
 return {rows,lessons,revision,queue,activity,results,groups:groups.size,total:rows.length,covered:rows.length-pending.length}
}
async function snapshot(db,offset){
 const {results}=await db.prepare('SELECT seq,summary,updated FROM progress ORDER BY updated DESC LIMIT 3').all()
 const {lessons,revision,queue,total,covered,activity,groups}=await catalog(db,offset)
 return {revision,ready:covered<total,total,covered,activity,groups,queue,topics:lessons.slice(-40),progress:results.map(r=>{const s=JSON.parse(r.summary);return {done:s.done.slice(-12),reading:s.reading,finished:s.finished,recent:Object.entries(s.stats).sort((a,b)=>b[1].seen-a[1].seen).slice(0,8)}}),spec}
}
// Each request commits its accepted subset in one SQL statement. A competing
// writer can advance the cursor, but cannot partially insert a stale batch.
async function publish(db,body){
 const {revision}=body
 const single=body.batch===undefined
 const candidates=single?[body]:body.batch
 if(!Array.isArray(candidates)||!candidates.length||candidates.length>8)return fail('Use 1–8 labs per batch')
 const snap=await catalog(db)
 if(revision!==snap.revision)return fail('Queue advanced',409)
 const names=new Set(snap.lessons.map(t=>norm(t.name)))
 const ids=new Set(snap.lessons.map(t=>t.id))
 const previous=[...snap.results,hotLesson,...core]
 const signatures=new Set(previous.map(r=>r.signature).filter(Boolean))
 const questions=new Set(previous.map(r=>norm(r.question)))
 const titles=new Set(previous.map(r=>norm(r.title)))
 const byId=new Map(snap.rows.map(t=>[t.id,t]))
 const accepted=[],rejected=[]
 for(const [index,candidate] of candidates.entries()){
  const {lesson:l,concepts}=candidate||{}
  const reject=(error,status=400)=>rejected.push({index,error,status})
  const error=validate(l)
  if(error){reject(error);continue}
  const signature=await fingerprint(l)
  if(ids.has(l.id)||names.has(norm(l.name))||questions.has(norm(l.question))||titles.has(norm(l.title))||signatures.has(signature)){
   reject('Duplicate lesson, title, question or simulation',409);continue
  }
  if(!Array.isArray(concepts)||!concepts.length||concepts.length>8||new Set(concepts).size!==concepts.length){reject('Supply distinct concept IDs');continue}
  const targets=concepts.map(key=>byId.get(key))
  if(targets.some(row=>!row||row.doc!==l.doc||!row.versions.includes(l.version))){reject('Incorrect concept, source or version');continue}
  if(targets.some(row=>row.lab)){reject('Already covered',409);continue}
  for(const row of targets)row.lab=l.id
  ids.add(l.id);names.add(norm(l.name));signatures.add(signature);questions.add(norm(l.question));titles.add(norm(l.title))
  accepted.push({index,payload:JSON.stringify({...l,concepts,signature})})
 }
 if(!accepted.length)return json({error:rejected[0].error,rejected},rejected[0].status)
 const now=Date.now()
 const result=await db.prepare(`INSERT INTO lessons(id,revision,payload,created)
 SELECT json_extract(value,'$.id'),? + CAST(key AS INTEGER),value,?
 FROM json_each(?) WHERE ?=COALESCE((SELECT MAX(revision)+1 FROM lessons),0)`)
 .bind(revision,now,JSON.stringify(accepted.map(x=>x.payload)),revision).run()
 if(result.meta.changes!==accepted.length)return fail('Queue advanced',409)
 const nextRevision=revision+accepted.length
 const saved=await db.prepare('SELECT payload FROM lessons WHERE revision>=? AND revision<? ORDER BY revision').bind(revision,nextRevision).all()
 if(saved.results.length!==accepted.length||saved.results.some((r,i)=>r.payload!==accepted[i].payload))return fail('Check published IDs before retrying',502)
 const receipts=saved.results.map(({payload},i)=>{
 const lab=JSON.parse(payload)
 return {index:accepted[i].index,id:lab.id,doc:lab.doc,concepts:lab.concepts,finalStates:outcome(lab)}
 })
 return json({published:single?receipts[0].id:receipts.map(r=>r.id),nextRevision,receipts,rejected},201)
}
async function api(request,db,path){
 const get=request.method==='GET'
 if(get&&path==='/api/library'){
 const {results}=await db.prepare("SELECT id,created,json_extract(payload,'$.name') name,json_extract(payload,'$.version') version,json_extract(payload,'$.doc') doc FROM lessons ORDER BY revision").all()
 const {id,name,doc,version}=hotLesson
 return json([...results,{id,name,doc,version,created:Date.UTC(2026,11,20,16,39)}].sort((a,b)=>a.created-b.created))
 }
 if(get&&path==='/api/lessons')return json(await library(db))
 if(get&&path.startsWith('/api/lesson/')){
 const id=path.split('/').at(-1)
 if(id===hotLesson.id)return json(hotLesson)
 const row=await db.prepare('SELECT payload FROM lessons WHERE id=?').bind(id).first()
 return row?json(JSON.parse(row.payload)):fail('Not found',404)
 }
 if(get&&path==='/api/coverage'){
 const {lessons,rows,queue,covered,total,revision,activity}=await catalog(db)
 return json({lessons,rows,queue,covered,total,revision,activity})
 }
 if(get&&path==='/api/author')return json(await snapshot(db,Math.max(0,Number(new URL(request.url).searchParams.get('offset'))||0)))
 if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return fail('JSON POST required',405)
 const raw=await request.text()
 if(raw.length>64000)return fail('Payload too large',413)
 let body
 try{body=JSON.parse(raw)}catch{return fail('Malformed JSON')}
 if(!plain(body))return fail('Expected object')
 if(path==='/api/progress'){
 const {device,seq,done,stats,finished,reading=[]}=body
 if(!Array.isArray(reading)||reading.length>12||!reading.every(k=>typeof k==='string'&&/^1[4-9]\/[a-z0-9_-]{1,140}\.html$/i.test(k)))return fail('Invalid reading list')
 const id=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,54}$/.test(s)
 if(!str(device,40)||!/^[-a-f0-9]{36}$/.test(device)||!int(seq)||seq<1||!Array.isArray(done)||!done.every(id)||!plain(stats)||!int(finished))return fail('Invalid progress')
 const clean={}
 for(const [k,x] of Object.entries(stats)){
 if(!id(k)||!plain(x)||!int(x.errors)||!int(x.streak)||!int(x.seen))return fail('Invalid performance data')
 clean[k]={errors:x.errors,streak:x.streak,seen:x.seen}
 }
 await db.prepare('INSERT INTO progress(device,seq,summary,updated) VALUES(?,?,?,?) ON CONFLICT(device) DO UPDATE SET seq=excluded.seq,summary=excluded.summary,updated=excluded.updated WHERE progress.seq < excluded.seq').bind(device,seq,JSON.stringify({done,stats:clean,finished,reading}),Date.now()).run()
 return json({ok:true})
 }
 if(path==='/api/author'){
 if(request.headers.get('oai-authenticated-user-id'))return fail('Use scheduled service access',403)
 return publish(db,body)
 }
 return fail('Not found',404)
}
export default {async fetch(request,env){
 const url=new URL(request.url)
 const path=url.pathname==='/'?'/index.html':url.pathname
 if(env.LESSON_AUTHORING!=='enabled'){
  if(path==='/api/author'&&request.method==='GET')return json({ready:false,paused:true,queue:[]})
  if(path==='/api/author'||path==='/api/progress')return fail('Lesson generation is paused',403)
 }
 if(path==='/api/manuals')return json(manuals)
 const match=path.match(/^\/manuals\/(1[4-9])$/)
 if(match){
 const entry=manuals[match[1]],key='manuals/'+entry.digest
 if(request.method==='GET'){
 const obj=await env.BUCKET.get(key)
 if(!obj)return fail('Manual not loaded',404)
 return new Response(obj.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'}})
 }
 if(request.method!=='POST'||request.headers.has('oai-authenticated-user-id')||request.headers.has('origin'))return fail('Service only',403)
 if(Number(request.headers.get('content-length'))!==entry.size)return fail('Check file size')
 const file=await request.arrayBuffer()
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',file)),n=>n.toString(16).padStart(2,'0')).join('')
 if(digest!==entry.digest)return fail('Wrong manual archive')
 await env.BUCKET.put(key,file)
 return json({stored:entry.version})
 }
 if(path.startsWith('/api/')){
 if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return fail('Origin denied',403)
 return api(request,env.DB,path)
 }
 if(!Object.hasOwn(assets,path))return fail('Not found',404)
 const mime=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'
 return new Response(assets[path],{headers:{'Content-Type':mime+'; charset=utf-8','Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff'}})
}}
