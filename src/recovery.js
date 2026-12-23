import {validateDesk} from './domain.js';
import {readDesk} from './store.js';

export const workflowBase=ticket=>({status:ticket.status,priority:ticket.priority,assignee:ticket.assignee});
export const contextBase=ticket=>({title:ticket.title,description:ticket.description,requester:ticket.requester});
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function guardDrafts(input,{workflows=[],contexts=[],notes=[]}={}){
 const desk=validateDesk(input);
 const find=id=>{const ticket=desk.tickets.find(t=>t.id===id);if(!ticket)throw new Error('A ticket with an unsaved draft was removed. Copy or clear that draft before reloading.');return ticket;};
 for(const {ticketId,original} of workflows)if(!equal(workflowBase(find(ticketId)),original))throw new Error('A ticket workflow changed while you had a draft. Copy or clear that workflow draft before reloading.');
 for(const {ticketId,original} of contexts)if(!equal(contextBase(find(ticketId)),original))throw new Error('Ticket context changed while you had an edit draft. Copy or cancel that edit before reloading.');
 for(const id of notes)find(id);
 return desk;
}
export function readForReload(storage,drafts){const result=readDesk(storage);if(!result.error)guardDrafts(result.desk,drafts);return result;}
