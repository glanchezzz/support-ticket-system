import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDesk,createTicket,updateWorkflow,addComment} from '../src/domain.js';
import {KEY} from '../src/store.js';
import {readForReload,workflowBase,contextBase} from '../src/recovery.js';
const at='2026-12-23T17:00:00.000Z';
const original=createTicket(emptyDesk(),{title:'Demo issue',requester:'Demo',description:'Example',priority:'normal'},'a','created',at);
function source(raw){let writes=0;return {getItem:key=>key===KEY?raw:null,setItem(){writes++;},get writes(){return writes;}};}
test('reload keeps compatible draft bases across unrelated notes without writing',()=>{
 const desk=addComment(original,'a','New stored context','note','2026-12-23T17:01:00.000Z'),storage=source(JSON.stringify(desk));
 const drafts={workflows:[{ticketId:'a',original:workflowBase(original.tickets[0])}],contexts:[{ticketId:'a',original:contextBase(original.tickets[0])}],notes:['a']};
 const before=structuredClone(drafts);assert.deepEqual(readForReload(storage,drafts).desk,desk);assert.deepEqual(drafts,before);assert.equal(storage.writes,0);
});
test('changed workflow/context or removed draft ticket blocks reload with saved source untouched',()=>{
 const changed=updateWorkflow(original,'a',{status:'waiting'},'wait','2026-12-23T17:01:00.000Z');const storage=source(JSON.stringify(changed));
 assert.throws(()=>readForReload(storage,{workflows:[{ticketId:'a',original:workflowBase(original.tickets[0])}]}),/workflow changed/);
 const contextChanged=structuredClone(original);contextChanged.tickets[0].title='New title';
 assert.throws(()=>readForReload(source(JSON.stringify(contextChanged)),{contexts:[{ticketId:'a',original:contextBase(original.tickets[0])}]}),/context changed/);
 for(const drafts of [{notes:['a']},{workflows:[{ticketId:'a',original:workflowBase(original.tickets[0])}]}])assert.throws(()=>readForReload(source(JSON.stringify(emptyDesk())),drafts),/removed/);
 assert.equal(storage.writes,0);assert.equal(storage.getItem(KEY),JSON.stringify(changed));
});
test('corrupt and inaccessible source stays read-only; repaired source reloads without writes',()=>{
 const corrupt=source('{broken');const result=readForReload(corrupt,{});assert.ok(result.error);assert.equal(result.snapshot,'{broken');assert.equal(corrupt.writes,0);
 const inaccessible={getItem(){throw new Error('Access denied');},setItem(){throw new Error('Must not write');}};assert.ok(readForReload(inaccessible,{}).error);
 const repaired=source(JSON.stringify(original));assert.deepEqual(readForReload(repaired,{}).desk,original);assert.equal(repaired.writes,0);
});
