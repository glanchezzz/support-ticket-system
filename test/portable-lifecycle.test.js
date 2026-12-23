import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emptyDesk,editTicket,addComment,updateWorkflow} from '../src/domain.js';
import {parseBackup,createBackup} from '../src/backup.js';
import {readDesk,saveDesk} from '../src/store.js';
const fixture=readFileSync(new URL('../docs/demo-backup.json',import.meta.url),'utf8');
const at='2026-12-23T12:00:00.000Z';
function memory(){const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};}

test('portable desk lifecycle preserves exact ticket IDs and complete event histories',()=>{
 const source=JSON.parse(fixture),before=structuredClone(source),storage=memory();
 let saved=saveDesk(storage,parseBackup(fixture,emptyDesk()).desk,null);
 const original=saved.desk.tickets.find(t=>t.id==='demo-export');
 let desk=editTicket(saved.desk,original.id,{description:'Revised fictional export details'},original,'lifecycle-edit',at);
 desk=addComment(desk,original.id,'A fictional sample arrived.','lifecycle-note',at);
 desk=updateWorkflow(desk,original.id,{status:'resolved'},'lifecycle-resolve',at);
 desk=updateWorkflow(desk,original.id,{status:'open'},'lifecycle-reopen',at);
 saved=saveDesk(storage,desk,saved.snapshot);
 assert.deepEqual(saved.desk.tickets.map(t=>t.id),source.desk.tickets.map(t=>t.id));
 const edited=saved.desk.tickets.find(t=>t.id===original.id);
 assert.deepEqual(edited.events.slice(0,original.events.length),original.events);
 assert.deepEqual(edited.events.slice(-4).map(e=>e.id),['lifecycle-edit','lifecycle-note','lifecycle-resolve','lifecycle-reopen']);
 assert.equal(edited.status,'open');assert.equal(edited.assignee,original.assignee);
 const backup=createBackup(saved.desk),fresh=memory();
 saveDesk(fresh,parseBackup(backup,emptyDesk()).desk,null);
 assert.deepEqual(readDesk(fresh).desk,saved.desk);
 const repeat=parseBackup(backup,readDesk(fresh).desk);
 assert.equal(repeat.addedTickets,0);assert.equal(repeat.skippedTickets,2);assert.deepEqual(repeat.conflicts,[]);
 assert.deepEqual(repeat.desk,saved.desk);assert.deepEqual(source,before);
 const older=parseBackup(fixture,saved.desk);assert.deepEqual(older.conflicts,['demo-export']);assert.deepEqual(older.desk,saved.desk);
});
test('stale context and stale storage reject without overwriting newer records',()=>{
 const storage=memory(),first=saveDesk(storage,parseBackup(fixture,emptyDesk()).desk,null),original=first.desk.tickets[0];
 const newer=editTicket(first.desk,original.id,{title:'A newer fictional title'},original,'newer-edit',at);
 const saved=saveDesk(storage,newer,first.snapshot);
 assert.throws(()=>editTicket(saved.desk,original.id,{title:'Stale edit'},original,'stale-edit',at),/changed since editing/);
 const stale=addComment(first.desk,original.id,'Unsaved stale note','stale-note',at);
 assert.throws(()=>saveDesk(storage,stale,first.snapshot),/changed in another tab/);
 assert.deepEqual(readDesk(storage).desk,newer);
 assert.equal(stale.tickets[0].events.at(-1).body,'Unsaved stale note');
});
