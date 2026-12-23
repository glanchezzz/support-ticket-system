import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDesk,createTicket,updateWorkflow,addComment,editTicket,validateDesk} from '../src/domain.js';
const a='2026-12-23T12:00:00.000Z',b='2026-12-23T13:00:00.000Z',c='2026-12-23T14:00:00.000Z';
const initial=()=>createTicket(emptyDesk(),{title:'Original',description:'Original details',requester:'Alice',priority:'normal'},'ticket','created',a);

test('legacy state edits preserve IDs workflow comments and input snapshots',()=>{
 const legacy=initial(),baseline=legacy.tickets[0];assert.deepEqual(validateDesk(legacy),legacy);
 let desk=updateWorkflow(legacy,'ticket',{status:'in_progress',assignee:'Pat'},'workflow',b);
 desk=addComment(desk,'ticket','Existing note','note',b);const before=structuredClone(desk);
 const result=editTicket(desk,'ticket',{title:' Revised ',id:'forced',status:'resolved',events:[]},baseline,'edit',c);
 const ticket=result.tickets[0];assert.equal(ticket.id,'ticket');assert.equal(ticket.title,'Revised');assert.equal(ticket.status,'in_progress');assert.equal(ticket.assignee,'Pat');
 assert.equal(ticket.createdAt,a);assert.equal(ticket.updatedAt,c);assert.deepEqual(ticket.events.slice(0,3),desk.tickets[0].events);assert.equal(ticket.events[3].type,'context');assert.equal(ticket.events[3].after.status,undefined);assert.deepEqual(desk,before);
});
test('context replay requires linked edits and final ticket context',()=>{
 let desk=initial();desk=editTicket(desk,'ticket',{title:'Second'},desk.tickets[0],'edit1',b);desk=editTicket(desk,'ticket',{description:'Third details'},desk.tickets[0],'edit2',c);
 assert.deepEqual(validateDesk(desk),desk);
 for(const mutate of [d=>{d.tickets[0].events[2].before.title='Broken';},d=>{d.tickets[0].title='Wrong final';},d=>{d.tickets[0].events[1].after={...d.tickets[0].events[1].before};},d=>{d.tickets[0].events[1].before.requester='';}]){const bad=structuredClone(desk);mutate(bad);assert.throws(()=>validateDesk(bad));}
});
test('missing stale no-op malformed and oversized context edits reject',()=>{
 const desk=initial(),original=desk.tickets[0];
 assert.throws(()=>editTicket(desk,'missing',{title:'New'},original,'e',b));
 assert.throws(()=>editTicket(desk,'ticket',{title:'New'},undefined,'e',b));
 assert.throws(()=>editTicket(desk,'ticket',{title:'New'},{...original,title:'Other'},'e',b));
 assert.throws(()=>editTicket(desk,'ticket',{title:' Original '},original,'e',b));
 for(const changes of [{title:''},{title:'x'.repeat(121)},{description:'x'.repeat(10001)},{requester:'x'.repeat(121)},{description:null}])assert.throws(()=>editTicket(desk,'ticket',changes,original,'e',b));
});
test('context events obey chronology IDs and shared event cap',()=>{
 let desk=editTicket(initial(),'ticket',{title:'New'},initial().tickets[0],'edit',b);
 assert.throws(()=>editTicket(desk,'ticket',{title:'Next'},desk.tickets[0],'next',a));
 assert.throws(()=>editTicket(desk,'ticket',{title:'Next'},desk.tickets[0],'edit',c));
 const full=initial();for(let i=1;i<200;i++)full.tickets[0].events.push({id:`n${i}`,at:a,type:'comment',body:'Note'});
 assert.throws(()=>editTicket(full,'ticket',{title:'Next'},full.tickets[0],'overflow',b));
});
