import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const topics=JSON.parse(readFileSync('topics.json'))
const links=JSON.parse(readFileSync('mappings.json'))
for(const [lab,keys] of Object.entries(links)){
 for(const k of keys){
 const [doc,title]=k.split('|')
 let row=topics.find(t=>t.doc===doc&&t.title===title)
 if(!row){
 const page=topics.find(t=>t.doc===doc&&t.kind==='Page')
 if(!page||!['buffer-clock','wal-recovery','pg14','pg15','pg16','pg17','pg18'].includes(lab))throw Error(k)
 row={...page,title,kind:'Lab concept',id:createHash('sha256').update(k).digest('hex').slice(0,10)}
 topics.push(row)
 }
 const version=lab.startsWith('pg')?Number(lab.slice(2)):17
 if(!row.versions.includes(version))throw Error('Version mismatch '+k)
 row.lab=lab
 }
}
const priority=['storage-toast','indexes-partial','indexes-bitmap-scans','tutorial-transactions','ddl-constraints','queries-table-expressions','datatype-json','functions-window','indexes-expressional','ddl-partitioning','ddl-rowsecurity','queries-with','sql-insert','transaction-iso','wal-configuration','indexes-multicolumn','storage-vm','sql-copy']
const rank=t=>priority.includes(t.doc)?priority.indexOf(t.doc):priority.length
topics.sort((a,b)=>rank(a)-rank(b))
export default topics
