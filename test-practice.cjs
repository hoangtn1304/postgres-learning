const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const cx=vm.createContext({})
for(const f of ['course','generate','practice'])vm.runInContext(fs.readFileSync(__dirname+'/public/'+f+'.js','utf8'),cx)
const ids=vm.runInContext('course.map(l=>l.id)',cx)
let count=0
for(const id of ids)for(let level=0;level<3;level++)for(let seed=0;seed<100;seed++){
 const r={seed:seed*234751,topics:[{id,level}]}
 const result=cx.buildRun(r)
 assert.equal(result.length,1)
 const [lab]=result
 assert.equal(lab.labels.length,lab.initial.length)
 assert(lab.steps.length>=2)
 for(const step of lab.steps){
 assert(step.options.includes(step.answer))
 assert(step.options.length>1)
 assert(step.from<lab.labels.length&&step.to<lab.labels.length)
 assert(Object.keys(step.changes).every(i=>i<lab.labels.length))
 }
 if(['buffer-clock','page-read'].includes(id))assert.match(lab.steps.at(-1).answer,/^Replace/)
 if(seed===0)assert.deepEqual(cx.buildRun(r),result)
 count++
}
const a=cx.setupLearning({})
cx.recordAnswer(a,'wal-recovery',false)
assert.equal(cx.recommend(a,[]).topics[0].id,'wal-recovery')
for(let i=0;i<6;i++)cx.recordAnswer(a,'wal-recovery',true)
assert.equal(cx.recommend(a,[], 'wal-recovery').topics.length,3)
console.log(count,'generated lab cases passed')
