// Each event names a source and destination, a moving item, and the state changes it causes.
const scenes={}
function scene(id,labels,initial,...routes){scenes[id]={labels,initial,routes}}
scene('plan',['Planner','Estimate','B-tree','Heap','Executor','Result'],['Query','100 heap pages','3 levels','Cold','Idle','—'],
['One ticket',
[0,1,'id = 42','Statistics suggest one matching ticket. Compare touching a few index pages with scanning all 100 heap pages.',{1:'1 matching row'}],
[1,2,'Index scan','The planner chooses a point lookup in this example. Follow three levels to the leaf.',{2:'3 pages read'}],
[2,3,'Block 8','The index points directly to the ticket’s heap page.',{3:'1 page read'}],
[3,5,'Ticket 42','The executor checks the row. Four page visits were enough in this simplified cold lookup.',{4:'Visibility checked',5:'1 ticket'}]],
['Whole season',
[0,1,'All dates','The date range covers almost every ticket. Matching rows are scattered across all 100 pages.',{1:'95% of rows'}],
[1,3,'Seq scan','The planner chooses a sequential scan. Walking a secondary index would add page visits here.',{2:'Unused',3:'100 pages'}],
[3,4,'Rows','Test each visible row against the date filter.',{4:'Filter by date'}],
[4,5,'Matches','The executor emits the matching tickets. A sequential scan can be the cheaper choice even with an index.',{5:'95% returned'}]])
scene('tree',['Lookup','Root separator','Left leaf','Right leaf','Heap block 2','Heap block 8'],['Ticket ID','50','12 · 37','62 · 84','Slot 3','Slot 1'],
...[12,84].map((k,i)=>['Ticket '+k,
[0,1,'ID '+k,'The root separates keys below 50 from those at or above 50. Compare your key with 50.',{0:'Find '+k}],
[1,2+i,i?'≥ 50':'< 50','Follow the child link to the leaf covering this range. Find the matching entry in sorted order.',{[2+i]:k+' · '+(i?'(8,1)':'(2,3)')}],
[2+i,4+i,i?'(8,1)':'(2,3)','The first number selects the heap block. The second selects its line pointer. Check the tuple against your snapshot.',{[4+i]:i?'84 · Lin':'12 · Ada'}],
[4+i,0,i?'Lin':'Ada','This row is visible. Return the passenger name from the heap.',{0:i?'Lin':'Ada'}]]))
scene('locks',['Session A','Session B','Seat 12','Seat 13'],['Ready','Ready','Free','Free'],
['Opposite order',
[0,2,'Lock','Session A updates seat 12 and keeps its lock until the transaction ends.',{0:'Holds 12',2:'Owner A'}],
[1,3,'Lock','Session B updates seat 13. Neither session has waited yet.',{1:'Holds 13',3:'Owner B'}],
[0,3,'Wait','A requests seat 13. B owns it, so A waits.',{0:'Waiting for B'}],
[1,2,'Wait','B now requests seat 12. A waits for B and B waits for A. Neither can finish.',{1:'Waiting for A'}],
[3,0,'Release','After deadlock detection PostgreSQL aborts B in this run. A acquires seat 13. B must retry its transaction.',{0:'Holds 12 + 13',1:'Aborted',3:'Owner A'}]],
['Same order',
[0,2,'Lock','Both sessions request the lower seat first. A gets there first.',{0:'Holds 12',2:'Owner A'}],
[1,2,'Wait','B waits without holding seat 13. There is no cycle.',{1:'Waiting for A'}],
[0,3,'Lock','A can obtain seat 13 and complete its work.',{0:'Holds both',3:'Owner A'}],
[2,1,'Wake B','A commits and releases both locks. B can proceed and recheck its conditions.',{0:'Committed',1:'Holds 12',2:'Owner B',3:'Free'}]])
scene('vacuum',['Older snapshot','Heap page','Vacuum','Free space'],['Stock 8','8 · 7','Idle','No room'],
...['Reader open','Reader finished'].map((name,i)=>[name,
[0,1,i?'Close':'Read 8',i?'End the old transaction. No other snapshot in this example can see 8.':'A writer committed 7. The older snapshot still needs the version showing 8.',{0:i?'Closed':'Still active'}],
[2,1,'Inspect','Vacuum checks whether the old version is removable. Committing an update alone is not enough.',{2:'Checking 8'}],
...(i?[]:[[1,0,'Keep 8','The old version is protected. Close the reader so a subsequent vacuum can reclaim it.',{2:'Skipped 8'}],[0,2,'Close','The old snapshot is gone. Run another cleanup pass.',{0:'Closed',2:'Rescan'}]]),
[1,3,'Reclaim','Once safe, vacuum reclaims space after any required index cleanup. The file can stay the same size.',{1:'Free · 7',2:'Done',3:'Space available'}],
[3,1,'Insert','A new row fits into the reclaimed space without extending the file.',{1:'New row · 7',3:'Reused'}]]))
scene('checkpoint',['Checkpointer','WAL','Page C','Page D','Data files','Control file'],['Idle','100','Dirty','Clean','Older data','Previous start'],
['During writes',
[0,1,'Start 100','Record a redo position. The checkpoint must cover changes before this point.',{0:'In progress',1:'Redo 100'}],
[2,4,'Write C','After the required WAL flush, write page C. Its bytes may still be in the OS cache.',{2:'Written',4:'C in OS cache'}],
[1,3,'Update D','A new transaction modifies D during the checkpoint. Its WAL is newer than the redo position.',{1:'Update 120',3:'Dirty · 120'}],
[0,4,'Sync','Ensure required data writes are durable. This later change to D can remain dirty.',{4:'C durable'}],
[1,5,'Checkpoint','Flush the checkpoint record and update control information. Its redo point still precedes the change to D.',{0:'Complete',1:'Record 160',5:'Redo from 100'}]],
['Checkpoint then crash',
[0,1,'Start 100','A new checkpoint begins, but the previous completed checkpoint still protects recovery.',{0:'In progress'}],
[2,4,'Write C','Some pages reach the OS before the new checkpoint finishes.',{4:'C in OS cache'}],
[4,5,'Power loss','The new checkpoint was incomplete. Recovery can use the last valid checkpoint and replay from its earlier redo position.',{0:'Interrupted',5:'Previous start'}]])
scene('stream',['Primary','Client','WAL sender','WAL receiver','Standby WAL','Standby query'],['Stock 7','Waiting','Ready','Ready','Older WAL','Stock 8'],
...['Async','Remote apply'].map((label,i)=>[label,
[0,2,'Commit','Local commit WAL is durable. '+(i?'The client waits for the designated standby to apply it.':'The primary can already confirm the sale.'),{1:i?'Waiting':'Success',2:'LSN 140'}],
[2,3,'WAL 140','Send the records over the replication connection. The standby query still sees 8.',{3:'Received'}],
[3,4,'Flush','The receiver flushes WAL to standby storage. Receipt and durability alone do not apply the update.',{4:'Durable 140'}],
[4,5,'Replay','Replay through the commit. A new standby query can now see the sale.',{5:'Stock 7'}],
[5,1,'Applied',i?'After confirmation reaches the primary, it can return success to the client.':'The standby has caught up. The client already received success before replay.',{1:'Success'}]]))
scene('pg14',['Outer keys','Inner scan','Memoize','Join output'],['A · B · A','0 lookups','Empty','Empty'],
...['Memoize on','Memoize off'].map((name,i)=>[name,...['A','B','A'].flatMap((k,j)=>{
const hit=!i&&j===2
return [[0,hit?2:1,k,hit?'The repeated key hits the cached inner result. No new lookup is needed.':'A fresh lookup finds the matching customer for '+k+'.',{0:['B · A','A','Done'][j],1:(hit?2:j+1)+' lookups'}],
[hit?2:1,3,k+' row',i?'The inner result is emitted without caching.':'Emit the match and keep the result by parameter for this query.',{2:i?'Disabled':j?'A · B':'A',3:(j+1)+' rows'}]]
})]))
scene('pg15',['Booking 1','Booking 2','Unique index','Table'],['Seat NULL','Seat NULL','Empty','0 rows'],
...['Default','Nulls not distinct'].map((name,i)=>[name,
[0,2,'NULL','Check the first unassigned seat. No conflicting entry exists.',{2:'NULL'}],
[2,3,'Insert','The first booking commits.',{3:'1 row'}],
[1,2,'NULL',i?'The index treats the second NULL as conflicting with the first.':'Under the default rule the two nulls are distinct for uniqueness.',{2:i?'Conflict':'NULL · NULL'}],
[2,i?1:3,i?'Reject':'Insert',i?'The second statement fails its unique check.':'Both bookings can remain unassigned.',{1:i?'Rejected':'Accepted',3:i?'1 row':'2 rows'}]]))
scene('pg16',['Tickets','Payments','Worker A','Worker B','Hash table','Full join'],['1 · 2','2 · 3','Idle','Idle','Empty','Empty'],
...['Serial','Parallel'].map((name,i)=>[name,
[1,4,'Build','Build a hash table for payment keys 2 and 3. '+(i?'Both workers can access it.':'One execution path handles all probes.'),{4:'2 · 3'}],
[0,2,'Key 1','Ticket 1 has no matching payment. Preserve it in the full join.',{2:'1 unmatched',5:'1 only'}],
[0,i?3:2,'Key 2','Ticket 2 matches payment 2. Mark that build entry as matched.',{[i?3:2]:'2 matched',4:'2 ✓ · 3',5:'1 · 2'}],
[4,5,'Key 3','Once probing finishes, add the unmatched payment. The same three keys survive in either plan.',{5:'1 · 2 · 3'}]]))
scene('pg17',['Heap block 8','Dead tuple IDs','Vacuum memory','Index cleanup'],['Slots 1, 3, 6','Empty','Available','Waiting'],
...['Flat list','Grouped store'].map((name,i)=>[name,
[0,1,'8 / 1','The scan identifies an obsolete tuple at block 8, offset 1.',{1:'(8,1)'}],
[1,2,'8 / 3',i?'Add offset 3 under the existing block key.':'Keep the block and offset for each dead tuple.',{1:'Slot 3',2:i?'8 → 1,3':'8/1 · 8/3'}],
[0,2,'8 / 6',i?'The third offset also belongs to block 8. The store can share block metadata.':'The flat list repeats the same block number for the third tuple.',{2:i?'8 → 1,3,6':'8/1 8/3 8/6'}],
[2,3,'3 IDs','Vacuum uses the identifiers to find obsolete index entries. Both representations describe exactly the same tuples.',{3:'3 candidates'}]]))
scene('pg18',['Scan','I/O queue','Block A','Block B','Shared buffers','Executor'],['A then B','Empty','On disk','On disk','Empty','Waiting'],
...['Serial','Overlapped'].map((name,i)=>{
const b=[1,3,'Read B',i?'Submit B while A is still outstanding. Both requests can be in flight.':'Only after A returns does this baseline start B.',{1:i?'A + B':'B',3:'In flight'}]
const a=[2,4,'A ready','The first page is available in shared memory.',{1:i?'B':'Empty',2:'Done',4:'A'}]
return [name,[0,1,'Read A','Submit the first read for the scan.',{1:'A',2:'In flight'}],...(i?[b,a]:[a,b]),[4,5,'Scan A','Process the first page while waiting for the second.',{5:'Reading A'}],[3,4,'B ready','The second page arrives. Both pages still need ordinary tuple checks.',{3:'Done',1:'Empty',4:'A · B'}]]
}))
