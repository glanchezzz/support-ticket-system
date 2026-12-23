import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDesk,createTicket,updateWorkflow,addComment} from '../src/domain.js';
import {queueCsv,queueText} from '../src/reports.js';
const at='2026-12-23T17:00:00.000Z';
function fixture(){let desk=createTicket(emptyDesk(),{title:'Demo, "export"',description:'Full description stays in JSON',requester:'Demo customer',priority:'high'},'a','created-a',at);desk=addComment(desk,'a','Private note stays in JSON','note-a','2026-12-23T17:01:00.000Z');desk=createTicket(desk,{title:'Demo inbox',description:'Example',requester:'Other',priority:'urgent'},'b','created-b',at);return updateWorkflow(desk,'b',{status:'resolved'},'resolve-b','2026-12-23T17:02:00.000Z');}
test('queue reports share combined filters and ordering without exporting internal note bodies',()=>{
 const desk=fixture(),before=structuredClone(desk),filters={status:'open',priority:'high',query:'export',sort:'priority'};
 const csv=queueCsv(desk,filters),text=queueText(desk,filters);
 assert.match(csv,/"a","Demo, ""export"""/);assert.doesNotMatch(csv,/Demo inbox/);assert.match(csv,/"1"\r\n$/);
 assert.match(text,/Tickets: 1/);assert.match(text,/Search: export/);assert.match(text,/Internal notes: 1/);assert.doesNotMatch(text,/Private note stays in JSON|Full description stays in JSON/);assert.doesNotMatch(csv,/Private note stays in JSON|Full description stays in JSON/);assert.deepEqual(desk,before);
 const all=queueText(desk,{sort:'priority'});assert.ok(all.indexOf('1. Demo inbox')<all.indexOf('2. Demo, "export"'));
});
test('CSV quotes multiline text and neutralizes formula prefixes in every user text column',()=>{
 const desk=createTicket(emptyDesk(),{title:'=SUM(1,2)\nnext',requester:'@demo',description:'Example',priority:'normal'},'a','created',at);
 const assigned=updateWorkflow(desk,'a',{assignee:'-operator'},'assign','2026-12-23T17:01:00.000Z');
 const csv=queueCsv(assigned);assert.match(csv,/"'=SUM\(1,2\)\nnext"/);assert.match(csv,/"'@demo"/);assert.match(csv,/"'-operator"/);assert.ok(csv.endsWith('\r\n'));
 for(const title of [' +cmd','\t=cmd','\r=cmd']){const input=createTicket(emptyDesk(),{title,requester:'Demo',description:'Example'},'b','c',at);assert.match(queueCsv(input),/"'[+=]/);}
});
test('empty report remains informative and invalid filters or malformed histories reject',()=>{
 assert.equal(queueCsv(emptyDesk()).split('\r\n').length,2);assert.match(queueText(emptyDesk()),/Tickets: 0/);
 assert.throws(()=>queueCsv(fixture(),{status:'archived'}));assert.throws(()=>queueText(fixture(),{sort:'oldest'}));const invalid=fixture();invalid.tickets[0].status='resolved';assert.throws(()=>queueCsv(invalid));
});
