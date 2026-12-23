import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from '../server.mjs';
test('loopback serves only workspace assets and blocks source data and non-read methods',async()=>{
 const server=createServer().listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const origin=`http://127.0.0.1:${server.address().port}`;
  const page=await fetch(origin);assert.equal(page.status,200);assert.match(await page.text(),/Relay Desk/);
  for(const file of ['/style.css','/src/app.js','/src/domain.js','/src/store.js','/src/backup.js','/src/recovery.js','/src/reports.js'])assert.equal((await fetch(origin+file)).status,200);
  for(const file of ['/.git/config','/README.md','/test/store.test.js','/tmp/data.json','/%2e%2e%2fREADME.md'])assert.equal((await fetch(origin+file)).status,404);
  assert.equal((await fetch(origin,{method:'POST'})).status,405);
  const head=await fetch(origin,{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
 }finally{await new Promise(resolve=>server.close(resolve));}
});
