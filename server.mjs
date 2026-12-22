import http from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=await realpath(path.dirname(fileURLToPath(import.meta.url)));
export function createServer(){
 return http.createServer(async(req,res)=>{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   if(pathname!=='/' && pathname!=='/index.html' && pathname!=='/style.css' && !/^\/src\/[a-z-]+\.js$/.test(pathname)){res.writeHead(404);res.end();return;}
   const file=await realpath(path.join(root,pathname==='/'?'index.html':pathname.slice(1)));
   if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
   const content=await readFile(file);
   res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
   res.end(req.method==='HEAD'?undefined:content);
  }catch{res.writeHead(404);res.end();}
 });
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||3116);
 if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Use a port between 1024 and 65535.');
 createServer().listen(port,'127.0.0.1',()=>console.log(`Relay Desk: http://127.0.0.1:${port}`));
}
