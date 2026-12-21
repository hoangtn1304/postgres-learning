import topics from './catalog.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync,cpSync,readdirSync} from 'node:fs'
import vm from 'node:vm'
const assets={}
for(const file of readdirSync('public',{recursive:true,withFileTypes:true})){
 if(!file.isFile())continue
 const path=file.parentPath+'/'+file.name
 assets[path.slice('public'.length)]=read(path,'utf8')
}
const core=vm.runInNewContext(assets['/course.js']+';course.map(({id,name,title,question})=>({id,name,title,question}))')
mkdirSync('dist/server',{recursive:true})
cpSync('.openai/hosting.json','dist/.openai/hosting.json')
cpSync('drizzle','dist/drizzle',{recursive:true})
write('dist/server/index.js','const topics='+JSON.stringify(topics)+', manuals='+read('manuals.json','utf8')+', hotLesson='+read('examples/hot.json','utf8')+', assets='+JSON.stringify(assets)+', core='+JSON.stringify(core)+';\n'+read('worker/index.js','utf8'))
