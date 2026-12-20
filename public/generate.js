// Deterministic simulations. Rebuilding a saved run reproduces its decisions and layout.
function buildRun(run){
 let seed=run.seed
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)}
 const pick=a=>a[rand(a.length)],num=(a,b)=>a+rand(b-a+1)
 const mix=a=>{for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
 const cases=[]
 for(const topic of run.topics){
 const {id,level}=topic
 const add=(title,labels,initial,steps)=>cases.push({id,level,title,labels,initial,steps})
 // Mutations and feedback are computed from the same state as the correct answer.
 function ask(prompt,answer,others,hint,why,from,to,item,changes){
  return {prompt,answer,options:mix([...new Set([answer,...others])]),hint,why,from,to,item,changes}
 }
 const row=num(12,89),price=num(15,70),block=num(3,25)
 if(id==='architecture'){
  const connected=level>0&&rand(2),second=rand(2)?block:block+1
  const steps=[]
  if(!connected)steps.push(ask('A new ticketing client opens a connection. Which process accepts it?','Postmaster',['Planner','Executor'],'The listener exists before a session has its own backend.','After authentication the connection has a dedicated backend. Later statements go straight to it.',0,1,'Connect',{0:'Connected',2:'Ready'}))
  steps.push(ask('Ticket '+row+' is on block '+block+'. This session sends a SELECT. Which process handles its SQL?','Session backend',['Postmaster','Background writer'],'Follow the established connection.','The backend parses and plans the statement, then its executor requests a page.',0,2,'SELECT',{2:'Need block '+block}))
  steps.push(ask('Block '+block+' is absent from shared buffers. Where can the backend obtain it?','Table file via OS',['Postmaster','Another query’s result'],'The file may already be cached by the operating system.','Reading the file puts a copy of the entire block in shared memory.',4,3,'8 KiB',{3:'Block '+block,2:'Row returned'}))
  steps.push(ask('Another session needs block '+second+'. Is it resident in the pool shown?',second===block?'Hit':'Miss',['Hit','Miss'],'Compare its block number with the cached page.','Shared buffers can serve different sessions. The second executor still evaluates its own query.',5,3,'Lookup',{5:second===block?'Page found':'Read needed'}))
  add('Trace ticket '+row,['Client','Postmaster','Session backend','Shared buffers','Table file','Second session'],[connected?'Connected':'Offline','Listening',connected?'Ready':'Not started','Empty','Block '+block,'Idle'],steps)
 }else if(['page-read','buffer-clock'].includes(id)){
  const n=id==='buffer-clock'?4:3,letters=mix('ABCDEFGH'.split('')).slice(0,n+2)
  const frames=letters.slice(0,n).map((k,i)=>({k,u:num(0,level+1),pin:false}))
  let hand=rand(n)
  if(level||id==='buffer-clock')frames[hand].pin=true
  frames[(hand+1)%n].u=1
  const show=f=>f.k+' · '+(f.pin?'pinned · ':'')+'use '+f.u
  const labels=['Backend','Clock hand',...frames.map((_,i)=>'Frame '+(i+1))]
  const initial=['Need '+letters[n],'F'+(hand+1),...frames.map(show)],steps=[]
  if(id!=='buffer-clock'){
   const hot=pick(frames.filter(f=>!f.pin)),delta=rand(2),requests=delta?[hot.k,letters[n]]:[letters[n],hot.k]
   initial[0]='Need '+requests[0]
   for(const [j,k] of requests.entries()){
    const i=frames.findIndex(f=>f.k===k),hit=i!==-1
    const changes={0:j?'Need '+letters[n+1]:'Need '+requests[1]}
    if(hit){frames[i].u++;changes[i+2]=show(frames[i])}
    steps.push(ask('A query requests block '+k+'. What does the buffer lookup report?',hit?'Hit':'Miss',[hit?'Miss':'Hit'],'Compare the requested block with every resident block.','A '+(hit?'hit reuses a cached page and raises its usage.':'miss needs a frame. For this probe we cancel the read before loading it.'),0,hit?i+2:1,k,changes))
   }
  }
  const incoming=id==='buffer-clock'?letters[n]:letters[n+1]
  for(let turn=0;turn<30;turn++){
   const i=hand,f=frames[i],victim=!f.pin&&!f.u
   const answer=f.pin?'Skip pinned frame':f.u?'Lower usage':'Replace '+f.k
   const options=['Skip pinned frame','Lower usage','Replace '+f.k]
   const why=f.pin?'A pin protects this frame. Its usage stays unchanged.':f.u?'The hand reduces usage by one, then advances. Zero only qualifies on a later visit.':'This page was already at zero and unpinned. Replace its clean copy with '+incoming+'.'
   if(victim){f.k=incoming;f.u=1}else if(!f.pin)f.u--
   hand=(i+1)%n
   steps.push(ask('The pool is full. To load '+incoming+', what should the hand do at F'+(i+1)+'?',answer,options,'Check the pin first, then look at the current usage count.',why,1,i+2,victim?incoming:f.pin?'Skip':'−1',{1:'F'+(hand+1),[i+2]:show(f),0:victim?'Loaded '+incoming:'Need '+incoming}))
   if(victim)break
  }
  add('Make room for block '+incoming,labels,initial,steps)
 }else if(['wal-recovery','dirty-eviction','checkpoint','stream'].includes(id)){
  const base=num(10,60)*10,u=base+20,c=u+10,updated=price-num(1,5),steps=[]
  const flush=pick([base,u,c]),disk=flush>=u&&level&&rand(2)?u:base
  if(id==='stream'){
   const remote=rand(2),mode=remote?'remote_apply':'async'
   const state=['Committed '+updated,mode,'Received '+c,'Replay '+base]
   const labels=['Primary stock','Client mode','Standby WAL','Standby replay']
   steps.push(ask('Stock was '+price+'. The standby received the sale through commit '+c+'. What can a fresh standby query see before replay?',String(price),[String(updated)],'Receipt and replay have different positions.','The standby still shows its earlier snapshot. Even flushing the WAL bytes is insufficient.',2,3,'Flush',{2:'Flushed '+c}))
   steps.push(ask('Local commit is durable. With '+mode+' and one designated synchronous standby, can the primary confirm before replay?',remote?'Wait for replay':'Confirm now',['Confirm now','Wait for replay'],'Which mode waits for the standby to apply the transaction?',remote?'remote_apply waits for confirmation of replay.':'Async replication does not delay the local commit response for the standby.',0,1,remote?'Wait':'OK',{1:remote?'Waiting':'Confirmed'}))
   steps.push(ask('Replay now advances to '+c+'. What stock does a new standby transaction see?',String(updated),[String(price)],'The commit record is included.','A fresh snapshot sees the replayed sale.',2,3,'Apply',{3:'Stock '+updated,1:'Confirmed'}))
   add('Read from a lagging replica',labels,state,steps)
  }else if(id==='dirty-eviction'){
   const actor=rand(2)?'Background writer':'Query backend',safe=flush>=u
   const initial=['Dirty · '+u,'Flushed '+flush,'Stock '+price,'Stock '+updated]
   steps.push(ask(actor+' wants to clean an unpinned page. What must happen next?',safe?'Write permitted':'Flush WAL first',['Write permitted','Flush WAL first'],'Compare page LSN with the durable log position.',safe?'WAL covers the page. No extra WAL flush is required.':'The log must be durable through '+u+' before the page write.',0,1,safe?'Covered':'Flush',{1:'Flushed '+Math.max(u,flush)}))
   steps.push(ask('The file write succeeds without another modification. What is the buffer state before reuse?','Clean, still resident',['Discarded immediately','Still dirty'],'Writing and replacing are separate operations.','A clean copy can stay cached. An OS write is separate from a durable file sync.',3,2,'8 KiB',{2:'Stock '+updated,0:'Clean · '+u}))
   steps.push(ask('A waiting query can now reuse that clean frame. How many page writes did the query backend perform?',actor==='Background writer'?'0':'1',['0','1'],'The writer for this run was the '+actor.toLowerCase()+'.','The '+actor.toLowerCase()+' wrote the page. Loading a replacement is a separate read.',2,0,'Reuse',{0:'New block'}))
   add(actor+' · clean a dirty page',['Page LSN','WAL file','Table file',actor],initial,steps)
  }else{
   const complete=id!=='checkpoint'||rand(2)
   const start=complete?base:base-30
   const redo=flush>=u&&disk<u
   const initial=['Previous '+(base-30),complete?'Redo '+base:'Incomplete','Page LSN '+disk,'Through '+flush]
   if(id==='checkpoint')steps.push(ask('The previous redo point was '+(base-30)+'. A new checkpoint started at '+base+'. Which redo point survives the crash?',String(start),[String(base),String(base-30)],'Use the latest completed checkpoint.','An incomplete checkpoint cannot replace the previous recovery anchor.',1,0,'Restart',{0:'Start '+start}))
   steps.push(ask('Power failed. UPDATE ends at '+u+' and COMMIT at '+c+'. Does this ordinary page update need redo?',redo?'Replay update':'Skip update',['Replay update','Skip update'],'First check whether UPDATE survived, then compare page LSN with '+u+'.',redo?'The update survived and the page is behind. Redo restores its physical change.':flush<u?'The update was lost before it became durable.':'The page already reflects the logged update.',3,2,redo?'Redo':'Skip',{2:'Page LSN '+(redo?u:disk)}))
   const visible=flush>=c?updated:price
   steps.push(ask('Stock changed from '+price+' to '+updated+'. COMMIT ends at '+c+'. Which value is visible after restart?',String(visible),[String(price),String(updated)],'Find the commit record in the surviving log. Physical changes alone do not commit a transaction.',flush>=c?'The durable commit makes the new version visible.':'No commit survived. A replayed change may exist physically but remain invisible.',3,0,'SELECT',{0:'Stock '+visible}))
   add('Recover sale '+row,['Recovery','Checkpoint','Page in recovery','Durable WAL'],initial,steps)
  }
 }else if(['isolation','vacuum','locks'].includes(id)){
  const repeat=id==='vacuum'||rand(2),after=price-num(1,6),seat=row+1
  if(id==='locks'){
   const cycle=rand(2),second=cycle?seat:row
   add('Reserve seats '+row+' and '+seat,['Session A','Session B','Seat '+row,'Seat '+seat],['Holds '+row,'Ready','Owner A','Free'],[
   ask('B asks for seat '+second+'. Can it obtain the exclusive row lock immediately?',cycle?'Granted':'Wait',['Wait','Granted'],'Only one writer can hold the conflicting lock.',cycle?'The seat is free. B can lock it.':'A holds that seat, so B waits.',1,cycle?3:2,'Lock',cycle?{1:'Holds '+seat,3:'Owner B'}:{1:'Wait for A'}),
   ask('A requests '+seat+'. '+(cycle?'Then B requests '+row+'.':'B is still waiting.')+' What happens?',cycle?'Deadlock':'A can proceed',['Deadlock','A can proceed'],'Follow the direction of each wait. Is there a cycle?',cycle?'Each transaction needs a seat held by the other. One transaction must abort.':'B holds no lock that A needs. A can commit and release both seats.',0,3,cycle?'Cycle':'Lock',{0:cycle?'Wait for B':'Holds both',1:'Wait for A'})])
  }else{
   const mode=repeat?'Repeatable Read':'Read Committed'
   add('Revisit an older snapshot',['Reader','Writer','Old version','New version'],[mode,'Committed',String(price),String(after)],[
   ask('A transaction read '+price+' before the writer committed '+after+'. What does its next plain SELECT see?',String(repeat?price:after),[String(price),String(after)],'Does this isolation level take a fresh snapshot for each statement?',repeat?'The transaction keeps its original snapshot.':'The next statement obtains a fresh snapshot.',repeat?2:3,0,'Read',{0:'Sees '+(repeat?price:after)}),
   ask('The reader now ends. No snapshot or cleanup horizon needs the old version. Can ordinary vacuum reclaim its space?','Yes',['No'],'Consider whether any transaction still needs the old value.','Once safe and after required index cleanup, the space can be reused inside the table.',0,2,'Vacuum',{0:'Closed',2:'Reusable'})])
  }
 }else if(id==='pg15'){
  const strict=rand(2),value=rand(2)?'NULL':String(row),conflict=strict||value!=='NULL'
  add('Seat assignment conflicts',['Unique index','Booking A','Booking B','Table'],[strict?'NULLS NOT DISTINCT':'Default',value,value,'One booking'],[
  ask('Booking A is committed. Does B conflict with its seat code?',conflict?'Conflict':'Allowed',['Conflict','Allowed'],'Ordinary equal non-null values always conflict. For nulls check the index rule.',conflict?'This index rejects the duplicate.':'By default multiple nulls are allowed.',2,0,'Check',{2:conflict?'Rejected':'Inserted',3:conflict?'One booking':'Two bookings'}),
  ask('A new booking requests unused seat '+(row+1)+'. Can it be inserted?','Yes',['No'],'The code is distinct from existing assignments.','Uniqueness only prevents conflicting keys.',0,3,'Insert',{3:conflict?'2 bookings':'3 bookings'})])
 }else if(id==='pg16'){
  const m=num(1,3),a=num(1,5),b=num(1,4)
  add('Merge unmatched bookings',['Ticket keys','Payment keys','Matched pairs','Full join'],[a+m,b+m,m,'Collecting'],[
  ask('Keys are unique on each side. How many tickets lack a payment?',String(a),[String(a+m),String(a+m+1)],'Subtract matched pairs from all tickets.','Each match accounts for exactly one ticket.',0,3,'Unmatched',{3:a+' tickets only'}),
  ask('Include the matched pairs and all unmatched payments. How many output rows?',String(a+b+m),[String(m),String(a+b+m*2)],'Count each matched pair once.','A full outer join preserves unmatched rows on both sides. Parallel workers must agree on which keys matched.',1,3,'Merge',{3:(a+b+m)+' rows'})])
 }else if(id==='pg17'){
  const n=num(2,6)
  add('Group dead tuple IDs',['Heap block '+block,'Heap block '+(block+1),'TID store','Index cleanup'],[n+' offsets','1 offset','Empty','Waiting'],[
  ask('How many distinct heap blocks are represented?', '2',[String(n+1),'1'],'Count blocks, not rows.','PostgreSQL 17 can group multiple offsets under one block identifier.',0,2,'Group',{2:'2 block keys'}),
  ask('How many tuple IDs still need to be represented?',String(n+1),['2',String(n)],'Grouping does not discard offsets.','The compact representation preserves every candidate for index cleanup.',2,3,'Visit',{3:(n+1)+' IDs'})])
 }else if(id==='pg18'){
  const n=num(3,8),cap=num(2,3),left=n-cap
  add('Schedule overlapping reads',['Pending pages','Queue limit','In flight','Completed'],[n,cap,0,0],[
  ask('Each request reads one page. Fill the empty queue. How many pages still await submission?',String(left),[String(left+1),String(n)],'Subtract the queue capacity from the pending count.','Overlapping reads can be submitted before earlier reads finish.',0,2,'Submit',{0:left,2:cap}),
  ask('One read completes. Before submitting another, how many requests remain in flight?',String(cap-1),[String(cap),'0'],'Only a completed request releases its place here.','The queue has one open position. Actual concurrency depends on configuration and storage.',2,3,'Finish',{2:cap-1,3:1})])
 }else if(id==='pg14'){
  const a=num(2,8),b=a+1,n=num(2,5)
  add('Cache an inner lookup',['Outer keys','Memoize','Inner scans','Rows joined'],[a+' · '+b+' · '+a,'Empty','0','0'],[
  ask('Each parameter has one match. After the first two distinct keys, how many inner scans ran?', '2',['1','3'],'The cache starts empty.','Each new key requires an inner scan.',0,1,'Cache',{1:a+' and '+b,2:2,3:2}),
  ask('The next '+n+' keys are all '+a+'. Nothing is evicted. How many inner scans in total?','2',[String(2+n),'1'],'Repeated parameters reuse a cached result in this plan.','Each hit still emits a row, without repeating the inner scan.',1,3,'Reuse',{0:'Done',3:2+n})])
 }else{
  const pivot=num(25,75),key=rand(2)?pivot+num(1,16):pivot-num(1,17),right=key>pivot
  const pages=num(12,60),selected=rand(2)?pages-1:num(1,5),index=selected+3
  const steps=[ask('Find ticket '+key+'. The right child starts at '+pivot+'. Which leaf contains the key?',right?'Right':'Left',['Left','Right'],'Compare the key with the separator.',right?'The key belongs to the upper range.':'The key belongs to the lower range.',0,right?2:1,String(key),{[right?2:1]:'Block '+block})]
  steps.push(ask('A batch now needs '+selected+' distinct heap pages plus 3 index pages. A full scan reads '+pages+' pages. Which reads fewer in this cold model?',index<pages?'Index scan':'Full scan',['Index scan','Full scan'],'Count both index and heap pages.','The index path visits '+index+' pages versus '+pages+' for the full scan. Actual plans also weigh CPU and random access.',right?2:1,3,'Fetch',{3:Math.min(index,pages)+' pages'}))
  add('Choose a path for ticket '+key,['Root separator','Left leaf','Right leaf','Heap'],[pivot,'Below '+pivot,'From '+pivot,pages+' pages'],steps)
 }
 }
 return cases
}
