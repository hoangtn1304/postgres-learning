import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const source=readFileSync('dist/server/index.js')
const worker=(await import('data:text/javascript;base64,'+source.toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_course.sql','utf8'))
const env={DB:{prepare(query){const st=db.prepare(query)
return {all:()=>({results:st.all()}),first:()=>st.get(),bind:(...values)=>({first:()=>st.get(...values),run:()=>({meta:st.run(...values)})})}}}}
export const request=(path,obj,headers={})=>worker.fetch(new Request('https://example.test'+path,{method:obj?'POST':'GET',headers:{'content-type':'application/json',...headers},body:obj&&JSON.stringify(obj)}),env)
const lesson=JSON.parse(readFileSync('examples/visibility.json'))
db.prepare('INSERT INTO lessons VALUES(?,?,?,?)').run(lesson.id,0,JSON.stringify(lesson),1)
const start=await (await request('/api/author')).json()
assert.equal(start.ready,true)
assert.equal(start.progress.length,0)
const group=start.queue[0]
const sample={...lesson,id:'ai-example',name:'Example',doc:group.doc,version:group.version}
const body={revision:start.revision,lesson:sample,concepts:[group.targets[0][0]]}
assert.equal((await request('/api/author',body,{'oai-authenticated-user-id':'owner'})).status,403)
assert.equal((await request('/api/author',{...body,lesson:{...sample,doc:'<script>'}})).status,400)
assert.equal((await request('/api/author',{...body,concepts:['bad-key']})).status,400)
assert.equal((await request('/api/author',body)).status,201)
assert.equal((await request('/api/author',body)).status,409)
const next=await (await request('/api/author')).json()
assert.equal(next.covered,start.covered+1)
assert.equal(next.ready,true)
assert.equal(next.revision,start.revision+1)
assert.equal((await request('/api/author',{...body,revision:next.revision,lesson:{...sample,id:'ai-example-2',name:'Second'}})).status,409)
assert.equal((await (await request('/api/lesson/ai-example')).json()).id,sample.id)
const p={device:crypto.randomUUID(),seq:3,done:['tree'],stats:{tree:{errors:1,seen:1,streak:0}},finished:0}
assert.equal((await request('/api/progress',p)).status,200)
await request('/api/progress',{...p,seq:1})
const snap=await (await request('/api/author')).json()
assert.equal(snap.revision,next.revision)
assert.equal(snap.ready,true)
assert.equal(snap.progress[0].done[0],'tree')
assert.equal((await (await request('/api/lessons')).json()).length,3)
db.exec("DELETE FROM lessons WHERE id='ai-example'; DELETE FROM progress;")
console.log('Worker storage, validation, replay and authorization checks passed')

const hot=(await (await request('/api/lessons')).json()).find(l=>l.id==='ai-hot-updates')
for(const [n,scenario] of hot.routes.entries()){
 const state=hot.initial.slice()
 for(const [from,to,label,note,delta] of scenario.slice(1)){
 assert(from!==to&&state[from]&&state[to]&&label&&note)
 assert(Object.keys(delta).some(k=>state[k]!==delta[k]))
 Object.assign(state,delta)
 }
 assert.equal(state[4],String(n))
 assert.equal(state[5],n?'Paid · (9,1)':'Paid · (8,2)')
}
console.log('Both HOT routes passed')
