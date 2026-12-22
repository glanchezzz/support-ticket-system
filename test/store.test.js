import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDesk,createTicket} from '../src/domain.js';
import {KEY,readDesk,saveDesk,readOriginalDesk} from '../src/store.js';
function memory(initial=null){let writes=0;const map=new Map(initial===null?[]:[[KEY,initial]]);return {map,getItem:key=>map.get(key)??null,setItem:(key,value)=>{writes++;map.set(key,value);},get writes(){return writes;}};}

test('empty desk reads without writes and round trips projected state',()=>{
 const storage=memory(),initial=readDesk(storage);
 assert.deepEqual(initial,{desk:emptyDesk(),snapshot:null,error:null});assert.equal(storage.writes,0);
 const input={...emptyDesk(),ignored:'not persisted'};
 const saved=saveDesk(storage,input,initial.snapshot);
 assert.deepEqual(saved.desk,emptyDesk());assert.equal(saved.error,null);assert.equal(storage.writes,1);
 assert.deepEqual(readDesk(storage),saved);assert.equal(JSON.parse(saved.snapshot).ignored,undefined);
 assert.equal(input.ignored,'not persisted');assert.equal(readOriginalDesk(storage),saved.snapshot);
});

test('corrupt sources remain verbatim, read-only and recoverable',()=>{
 for(const raw of ['{broken','null','[]','{}','{"version":99,"tickets":[]}','{"version":1,"tickets":[null]}']){
  const storage=memory(raw),loaded=readDesk(storage);
  assert.ok(loaded.error);assert.deepEqual(loaded.desk,emptyDesk());assert.equal(loaded.snapshot,raw);
  assert.equal(storage.writes,0);assert.equal(readOriginalDesk(storage),raw);
  assert.throws(()=>saveDesk(storage,emptyDesk(),raw));assert.equal(storage.writes,0);assert.equal(storage.getItem(KEY),raw);
 }
});

test('stale snapshots do not overwrite externally changed sources',()=>{
 const storage=memory(),initial=readDesk(storage);const saved=saveDesk(storage,emptyDesk(),initial.snapshot);
 assert.throws(()=>saveDesk(storage,emptyDesk(),initial.snapshot),/another tab/);
 assert.equal(storage.getItem(KEY),saved.snapshot);assert.equal(storage.writes,1);
 const changed=' {"version":1,"tickets":[]} ';storage.map.set(KEY,changed);
 assert.throws(()=>saveDesk(storage,emptyDesk(),saved.snapshot),/another tab/);assert.equal(storage.getItem(KEY),changed);
});

test('quota failures and invalid state leave the complete saved source intact',()=>{
 const storage=memory(),saved=saveDesk(storage,emptyDesk(),null),before=storage.writes;
 assert.throws(()=>saveDesk(storage,{version:1,tickets:[null]},saved.snapshot));
 assert.equal(storage.writes,before);assert.equal(storage.getItem(KEY),saved.snapshot);
 storage.setItem=()=>{throw new Error('quota exceeded');};
 assert.throws(()=>saveDesk(storage,emptyDesk(),saved.snapshot),/quota exceeded/);
 assert.equal(storage.getItem(KEY),saved.snapshot);
});

test('inaccessible storage blocks reads and writes without hiding raw-access failures',()=>{
 const storage={getItem:()=>{throw new Error('blocked');},setItem:()=>{throw new Error('must not write');}};
 const loaded=readDesk(storage);assert.ok(loaded.error);assert.equal(loaded.snapshot,null);assert.deepEqual(loaded.desk,emptyDesk());
 assert.throws(()=>saveDesk(storage,emptyDesk(),null),/cannot be read/);assert.throws(()=>readOriginalDesk(storage),/blocked/);
 assert.ok(readDesk(undefined).error);assert.throws(()=>saveDesk(undefined,emptyDesk(),null));
});

test('real ticket audit history reloads with extra ticket fields projected away',()=>{
 const original=createTicket(emptyDesk(),{title:'Example',description:'<script>inert()</script>',requester:'Demo',priority:'high'},'ticket','created','2026-12-20T12:00:00.000Z');
 const input={...original,tickets:original.tickets.map(ticket=>({...ticket,ignored:'extra'}))};
 const storage=memory(),saved=saveDesk(storage,input,null);
 assert.deepEqual(saved.desk,original);assert.deepEqual(readDesk(storage).desk,original);
 assert.equal(input.tickets[0].ignored,'extra');assert.equal(JSON.parse(saved.snapshot).tickets[0].ignored,undefined);
});
