import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDesk,createTicket,updateWorkflow,addComment,validateDesk,selectTickets} from '../src/domain.js';
import {KEY,readDesk,saveDesk} from '../src/store.js';
const fields={title:'Demo: export unavailable',description:'The fictional report button does not respond.',requester:'Demo customer',priority:'high'};
const at='2026-12-22T17:00:00.000Z';
test('intake, assignment, internal context, resolution and reopening persist as one replayable lifecycle',()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
 let saved=saveDesk(storage,createTicket(emptyDesk(),fields,'ticket-a','created-a',at),null);
 saved=saveDesk(storage,updateWorkflow(saved.desk,'ticket-a',{status:'in_progress',assignee:'Demo operator'},'assign-a','2026-12-22T17:01:00.000Z'),saved.snapshot);
 const note='Tried a fresh fictional report; reproduced the issue.';
 saved=saveDesk(storage,addComment(saved.desk,'ticket-a',note,'note-a','2026-12-22T17:02:00.000Z'),saved.snapshot);
 saved=saveDesk(storage,updateWorkflow(saved.desk,'ticket-a',{status:'resolved'},'resolve-a','2026-12-22T17:03:00.000Z'),saved.snapshot);
 assert.equal(selectTickets(readDesk(storage).desk,{status:'resolved',query:'export'}).length,1);
 assert.throws(()=>updateWorkflow(saved.desk,'ticket-a',{status:'waiting'},'bad-a','2026-12-22T17:04:00.000Z'));
 const failedSource=memory.get(KEY);
 const blocked={getItem:storage.getItem,setItem(){throw new Error('Storage full');}};
 assert.throws(()=>saveDesk(blocked,updateWorkflow(saved.desk,'ticket-a',{status:'open'},'reopen-a','2026-12-22T17:04:00.000Z'),saved.snapshot),/Storage full/);
 assert.equal(memory.get(KEY),failedSource);
 saved=saveDesk(storage,updateWorkflow(saved.desk,'ticket-a',{status:'open'},'reopen-a','2026-12-22T17:04:00.000Z'),saved.snapshot);
 const ticket=readDesk(storage).desk.tickets[0];assert.equal(ticket.status,'open');assert.equal(ticket.assignee,'Demo operator');assert.equal(ticket.events[2].body,note);assert.equal(ticket.events.length,5);assert.deepEqual(validateDesk(saved.desk),saved.desk);
});
test('extended-year and backwards timestamps cannot forge lexicographic event chronology',()=>{
 for(const invalid of ['+010000-01-01T00:00:00.000Z','-000001-01-01T00:00:00.000Z','2026-02-30T00:00:00.000Z','2026-12-22T17:00:00Z'])assert.throws(()=>createTicket(emptyDesk(),fields,'a','c',invalid));
 const desk=createTicket(emptyDesk(),fields,'a','c',at);
 assert.throws(()=>addComment(desk,'a','Earlier','earlier','2026-12-21T17:00:00.000Z'));
 assert.throws(()=>addComment(desk,'a','Extended','extended','+010000-01-01T00:00:00.000Z'));
 assert.equal(desk.tickets[0].events.length,1);
});
