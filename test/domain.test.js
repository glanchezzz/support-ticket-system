import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDesk,validateDesk,createTicket,updateWorkflow,addComment,selectTickets} from '../src/domain.js';
const at='2026-12-20T12:00:00.000Z',later='2026-12-20T13:00:00.000Z';
const fields={title:' Help ',description:'Plain <script>inert</script>',requester:' Alice ',priority:'high',secret:'discard'};
const initial=()=>createTicket(emptyDesk(),fields,'one','event1',at);

test('creation projects inert trimmed fields and independent desks without mutation',()=>{
 const desk=emptyDesk(),before=structuredClone(desk),result=createTicket(desk,fields,'one','e1',at);
 assert.deepEqual(desk,before);assert.equal(result.tickets[0].title,'Help');assert.equal(result.tickets[0].secret,undefined);assert.equal(result.tickets[0].description,fields.description);
 assert.equal(result.tickets[0].assignee,'');assert.equal(result.tickets[0].status,'open');assert.equal(emptyDesk().tickets.length,0);
});
test('workflow comments resolve and reopen replay exactly',()=>{
 let desk=initial();const before=structuredClone(desk);
 desk=updateWorkflow(desk,'one',{status:'in_progress',assignee:'Pat'},'e2',later);
 desk=addComment(desk,'one','  Investigating.  ','e3',later);
 desk=updateWorkflow(desk,'one',{status:'resolved'},'e4',later);
 assert.throws(()=>updateWorkflow(desk,'one',{status:'waiting'},'e5',later));
 desk=updateWorkflow(desk,'one',{status:'open'},'e5',later);
 assert.equal(desk.tickets[0].events[2].body,'Investigating.');assert.equal(desk.tickets[0].events[1].before.assignee,'');
 assert.deepEqual(initial(),before);assert.deepEqual(validateDesk(desk),desk);
});
test('malformed history state mismatch repeated IDs no-ops and chronology reject',()=>{
 const desk=updateWorkflow(initial(),'one',{status:'waiting'},'e2',later);
 for(const mutate of [d=>{d.tickets[0].events[1].before.priority='low';},d=>{d.tickets[0].status='resolved';},d=>{d.tickets[0].events[0].at=later;},d=>{d.tickets[0].events[1].id='event1';},d=>{d.tickets[0].updatedAt=at;}]){const bad=structuredClone(desk);mutate(bad);assert.throws(()=>validateDesk(bad));}
 assert.throws(()=>updateWorkflow(initial(),'one',{},'e2',later));assert.throws(()=>addComment(desk,'one','note','e3',at));
 assert.throws(()=>addComment(desk,'missing','note','e3',later));
 for(const date of ['2026-12-20','invalid','2026-12-20T12:00:00+00:00'])assert.throws(()=>createTicket(emptyDesk(),fields,'one','e1',date));
});
test('bounded text tickets and events reject overflows and invalid enums',()=>{
 for(const patch of [{title:'x'.repeat(121)},{description:''},{requester:' '},{priority:'critical'}])assert.throws(()=>createTicket(emptyDesk(),{...fields,...patch},'a','e',at));
 assert.throws(()=>addComment(initial(),'one','x'.repeat(4001),'e2',later));
 const desk=initial();for(let i=2;i<=200;i++)desk.tickets[0].events.push({id:`e${i}`,at,type:'comment',body:'note'});
 assert.equal(validateDesk(desk).tickets[0].events.length,200);assert.throws(()=>addComment(desk,'one','note','e201',later));
 const many={version:1,tickets:Array.from({length:501},(_,i)=>({...initial().tickets[0],id:`t${i}`}))};assert.throws(()=>validateDesk(many));
});
test('search exact filters and sorting return independent projected records',()=>{
 let desk=initial();desk=createTicket(desk,{...fields,title:'Other',requester:'Bob',priority:'urgent'},'two','e1',later);
 assert.deepEqual(selectTickets(desk,{query:'alice',priority:'high',status:'open'}).map(t=>t.id),['one']);
 assert.deepEqual(selectTickets(desk,{query:'script'}).map(t=>t.id),['two','one']);
 assert.deepEqual(selectTickets(desk,{sort:'priority'}).map(t=>t.id),['two','one']);
 const rows=selectTickets(desk);rows[0].events[0].priority='low';assert.equal(desk.tickets[1].events[0].priority,'urgent');
 assert.throws(()=>selectTickets(desk,{status:'anything'}));
});
