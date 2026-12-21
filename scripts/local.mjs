import {readFileSync,existsSync} from 'node:fs'
import {createServer} from 'node:http'
import {request} from '../test-worker.mjs'
createServer(async(req,res)=>{
 if(/^\/manuals\/1[4-9]$/.test(req.url)){
  const file=process.argv[2]+'/'+req.url.slice(-2)+'.gz'
  if(!existsSync(file)){res.writeHead(404);res.end();return}
  res.end(readFileSync(file));return
 }
 const chunks=[]
 for await(const chunk of req)chunks.push(chunk)
 const r=await request(req.url, chunks.length?JSON.parse(Buffer.concat(chunks).toString()):null)
 res.writeHead(r.status,Object.fromEntries(r.headers))
 res.end(Buffer.from(await r.arrayBuffer()))
}).listen(8092,'127.0.0.1',()=>console.log('http://127.0.0.1:8092/'))
