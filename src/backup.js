import {validateDesk} from './domain.js';
export const MAX_BACKUP_BYTES=4*1024*1024;
function checkSize(text){
 if(typeof text!=='string')throw new Error('Backup must be JSON text.');
 if(new TextEncoder().encode(text).byteLength>MAX_BACKUP_BYTES)throw new Error('Backup exceeds the 4 MiB limit.');
}
export function createBackup(input){
 const text=JSON.stringify({version:1,desk:validateDesk(input)},null,2);
 checkSize(text);return text;
}
export function parseBackup(text,currentDesk){
 checkSize(text);let data;
 try{data=JSON.parse(text);}catch{throw new Error('Backup is not valid JSON.');}
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1)throw new Error('Unsupported backup format or version.');
 const incoming=validateDesk(data.desk),current=validateDesk(currentDesk);
 const tickets=[...current.tickets],byId=new Map(tickets.map(ticket=>[ticket.id,ticket]));
 let addedTickets=0,skippedTickets=0;const conflicts=[];
 for(const ticket of incoming.tickets){
  const previous=byId.get(ticket.id);
  if(previous){skippedTickets++;if(JSON.stringify(previous)!==JSON.stringify(ticket))conflicts.push(ticket.id);}
  else{tickets.push(ticket);byId.set(ticket.id,ticket);addedTickets++;}
 }
 return {desk:validateDesk({version:1,tickets}),addedTickets,skippedTickets,conflicts};
}
