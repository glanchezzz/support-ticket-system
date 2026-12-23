import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDesk,createTicket,addComment,updateWorkflow} from '../src/domain.js';
import {MAX_BACKUP_BYTES,createBackup,parseBackup} from '../src/backup.js';
import {KEY,readDesk,saveDesk} from '../src/store.js';
const at='2026-12-23T12:00:00.000Z';
function ticket(id='ticket') {return createTicket(emptyDesk(),{title:'Demo',requester:'Fictional requester',description:'<script>inert()</script>',priority:'high'},id,`created-${id}`,at);}
function memory(){const map=new Map();return {map,getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};}

test('fresh restore preserves full histories and repeats are idempotent and immutable',()=>{
 const source=addComment(updateWorkflow(ticket(),'ticket',{status:'in_progress',assignee:'Demo'},'workflow',at),'ticket','Quoted "text"\nand another line','note',at);
 const before=structuredClone(source),restored=parseBackup(createBackup(source),emptyDesk());
 assert.deepEqual(restored.desk,source);assert.equal(restored.addedTickets,1);assert.deepEqual(restored.conflicts,[]);
 const repeat=parseBackup(createBackup(source),restored.desk);assert.equal(repeat.addedTickets,0);assert.equal(repeat.skippedTickets,1);assert.deepEqual(repeat.conflicts,[]);
 assert.deepEqual(source,before);
});

test('conflicting IDs keep complete saved history without event merging or ID reassignment',()=>{
 const saved=addComment(ticket(),'ticket','Saved note','saved-note',at);
 const incoming=addComment(ticket(),'ticket','Incoming note','incoming-note',at);
 const extra=ticket('new').tickets[0];
 const result=parseBackup(createBackup({version:1,tickets:[...incoming.tickets,extra]}),saved);
 assert.deepEqual(result.conflicts,['ticket']);assert.equal(result.skippedTickets,1);assert.equal(result.addedTickets,1);
 assert.deepEqual(result.desk.tickets[0],saved.tickets[0]);assert.deepEqual(result.desk.tickets[1],extra);
});

test('wrong JSON shapes versions duplicate IDs and malformed histories reject',()=>{
 const source=ticket();
 for(const text of ['broken','null','[]','{}',JSON.stringify({version:2,desk:source}),JSON.stringify({version:'1',desk:source}),JSON.stringify({version:1,desk:{version:1,tickets:[null]}}),JSON.stringify({version:1,desk:{version:1,tickets:[source.tickets[0],source.tickets[0]]}})])assert.throws(()=>parseBackup(text,emptyDesk()));
 assert.throws(()=>parseBackup({},emptyDesk()));
 assert.throws(()=>parseBackup(createBackup(source),{version:1,tickets:[null]}));
 const malformed=structuredClone(source);malformed.tickets[0].events=[];assert.throws(()=>createBackup(malformed));
});

test('UTF8 byte bounds apply before parsing and to generated backups',()=>{
 const oversized='ñ'.repeat(MAX_BACKUP_BYTES/2+1);assert.ok(oversized.length<MAX_BACKUP_BYTES);assert.throws(()=>parseBackup(oversized,emptyDesk()),/4 MiB/);
 let source=ticket();for(let i=0;i<199;i++)source=addComment(source,'ticket','x'.repeat(4000),`note-${i}`,at);
 assert.throws(()=>addComment(source,'ticket','Extra','too-many',at),/200/);
 const full={version:1,tickets:Array.from({length:6},(_,i)=>({...source.tickets[0],id:`large-${i}`}))};
 assert.throws(()=>createBackup(full),/4 MiB/);
});

test('merged desk cap rejects instead of dropping tickets',()=>{
 const template=ticket().tickets[0];
 const full={version:1,tickets:Array.from({length:500},(_,i)=>({...template,id:`existing-${i}`}))};
 assert.throws(()=>parseBackup(createBackup(ticket('new')),full),/500/);
 assert.equal(full.tickets.length,500);
});

test('restore persists with raw snapshots and stale quota or corrupt failures preserve source',()=>{
 const storage=memory(),result=parseBackup(createBackup(ticket()),emptyDesk());
 const saved=saveDesk(storage,result.desk,readDesk(storage).snapshot);assert.deepEqual(readDesk(storage).desk,result.desk);
 assert.throws(()=>saveDesk(storage,result.desk,null),/another tab/);assert.equal(storage.getItem(KEY),saved.snapshot);
 storage.setItem=()=>{throw new Error('quota');};assert.throws(()=>saveDesk(storage,result.desk,saved.snapshot),/quota/);assert.equal(storage.getItem(KEY),saved.snapshot);
 storage.map.set(KEY,'{corrupt');assert.throws(()=>saveDesk(storage,result.desk,'{corrupt'));assert.equal(storage.getItem(KEY),'{corrupt');
});
