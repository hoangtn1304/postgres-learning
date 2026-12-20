import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const source=readFileSync('dist/server/index.js')
const worker=(await import('data:text/javascript;base64,'+source.toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_course.sql','utf8'))
const env={DB:{prepare(query){const st=db.prepare(query)
return {all:()=>({results:st.all()}),first:()=>st.get(),bind:(...values)=>({run:()=>({meta:st.run(...values)})})}}}}
export const request=(path,obj,headers={})=>worker.fetch(new Request('https://example.test'+path,{method:obj?'POST':'GET',headers:{'content-type':'application/json',...headers},body:obj&&JSON.stringify(obj)}),env)
const lesson=JSON.parse(readFileSync('examples/visibility.json'))
const publish=revision=>request('/api/author',{revision,lesson})
assert.equal((await request('/api/author',{revision:0,lesson},{'oai-authenticated-user-id':'owner'})).status,403)
assert.equal((await request('/api/author',{revision:0,lesson:{...lesson,doc:'<script>'}})).status,400)
assert.equal((await publish(0)).status,201)
assert.equal((await publish(0)).status,409)
const p={device:crypto.randomUUID(),seq:3,done:['tree'],stats:{tree:{errors:1,seen:1,streak:0}},finished:0}
assert.equal((await request('/api/progress',p)).status,200)
await request('/api/progress',{...p,seq:1})
const snap=await (await request('/api/author')).json()
assert.equal(snap.revision,3);assert.equal(snap.ready,true)
assert.equal((await publish(3)).status,409)
assert.equal((await request('/api/author',{revision:3,lesson:{...lesson,id:'ai-example',name:'Other example'}})).status,201)
assert.equal((await (await request('/api/author')).json()).ready,false)
assert.equal((await (await request('/api/lessons')).json()).length,3)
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
