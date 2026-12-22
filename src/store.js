import {emptyDesk,validateDesk} from './domain.js';
export const KEY='supportTicketDesk.v1';
export function readDesk(storage){
 let snapshot=null;
 try{
  snapshot=storage.getItem(KEY);
  return {desk:snapshot===null?emptyDesk():validateDesk(JSON.parse(snapshot)),snapshot,error:null};
 }catch{return {desk:emptyDesk(),snapshot,error:'Saved tickets cannot be read. Original data was preserved; changes are blocked.'};}
}
export function saveDesk(storage,input,expectedSnapshot){
 const desk=validateDesk(input);
 const current=readDesk(storage);
 if(current.error)throw new Error(current.error);
 if(current.snapshot!==expectedSnapshot)throw new Error('The ticket desk changed in another tab. Preserve your draft and reload before saving.');
 const snapshot=JSON.stringify(desk);
 storage.setItem(KEY,snapshot);
 return {desk,snapshot,error:null};
}
export function readOriginalDesk(storage){return storage.getItem(KEY);}
