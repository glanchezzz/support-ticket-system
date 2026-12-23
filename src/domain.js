export const STATUSES=Object.freeze(['open','in_progress','waiting','resolved']);
export const PRIORITIES=Object.freeze(['low','normal','high','urgent']);
const id=v=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(v))throw new Error('Invalid ID.');return v;};
const text=(v,max,optional=false)=>{if(typeof v!=='string'||v.length>max||(!optional&&!v.trim()))throw new Error('Invalid text field.');return v.trim();};
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)throw new Error('Use a canonical four-digit-year UTC timestamp.');return v;};
const choice=(v,list)=>{if(!list.includes(v))throw new Error('Unknown status or priority.');return v;};
const workflow=v=>({status:choice(v.status,STATUSES),priority:choice(v.priority,PRIORITIES),assignee:text(v.assignee,80,true)});
const context=v=>{if(!v||typeof v!=='object')throw new Error('Ticket context is required.');return {title:text(v.title,120),description:text(v.description,10000),requester:text(v.requester,120)};};
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const transition=(a,b)=>a===b|| (a==='resolved'?b==='open':STATUSES.includes(b));
export function emptyDesk(){return {version:1,tickets:[]};}
export function validateDesk(input){
 if(!input||input.version!==1||!Array.isArray(input.tickets)||input.tickets.length>500)throw new Error('A desk supports up to 500 tickets.');
 const tickets=input.tickets.map(t=>{
  if(!t||!Array.isArray(t.events)||!t.events.length||t.events.length>200)throw new Error('A ticket needs 1–200 events.');
  const createdAt=date(t.createdAt),updatedAt=date(t.updatedAt);let previous=createdAt,state,contextState;
  const eventIds=new Set();
  const events=t.events.map((e,index)=>{
   if(!e||eventIds.has(id(e.id)))throw new Error('Duplicate event ID.');eventIds.add(e.id);const at=date(e.at);
   if(at<previous||at<createdAt)throw new Error('Events must be chronological.');previous=at;
   if(index===0){if(e.type!=='created'||at!==createdAt)throw new Error('First event must create the ticket.');state={status:'open',priority:choice(e.priority,PRIORITIES),assignee:''};return {id:e.id,at,type:'created',priority:state.priority};}
   if(e.type==='comment')return {id:e.id,at,type:'comment',body:text(e.body,4000)};
   if(e.type==='context'){
    const before=context(e.before),after=context(e.after);
    if(equal(before,after)||(contextState&&!equal(contextState,before)))throw new Error('Context history is inconsistent.');
    contextState=after;return {id:e.id,at,type:'context',before,after};
   }
   if(e.type!=='workflow')throw new Error('Unknown timeline event.');
   const before=workflow(e.before),after=workflow(e.after);
   if(!equal(before,state)||equal(before,after)||!transition(before.status,after.status))throw new Error('Workflow history is inconsistent.');
   state=after;return {id:e.id,at,type:'workflow',before,after};
  });
  if(contextState&&!equal(contextState,context(t)))throw new Error('Ticket context and timeline do not match.');
  const current=workflow(t);if(!equal(state,current)||updatedAt!==previous)throw new Error('Ticket and timeline do not match.');
  return {id:id(t.id),title:text(t.title,120),description:text(t.description,10000),requester:text(t.requester,120),...current,createdAt,updatedAt,events};
 });
 if(new Set(tickets.map(t=>t.id)).size!==tickets.length)throw new Error('Duplicate ticket IDs.');return {version:1,tickets};
}
export function createTicket(input,fields,ticketId,eventId,at){const desk=validateDesk(input);const priority=choice(fields.priority??'normal',PRIORITIES);return validateDesk({...desk,tickets:[...desk.tickets,{id:ticketId,title:fields.title,description:fields.description,requester:fields.requester,status:'open',priority,assignee:'',createdAt:at,updatedAt:at,events:[{id:eventId,at,type:'created',priority}]}]});}
function append(input,ticketId,eventId,at,make){const desk=validateDesk(input);if(!desk.tickets.some(t=>t.id===ticketId))throw new Error('Ticket not found.');return validateDesk({...desk,tickets:desk.tickets.map(t=>{if(t.id!==ticketId)return t;const result=make(t);return {...t,...result.fields,updatedAt:at,events:[...t.events,{id:eventId,at,...result.event}]};})});}
export function updateWorkflow(input,ticketId,changes,eventId,at){return append(input,ticketId,eventId,at,t=>{const before=workflow(t),after=workflow({...before,...changes});return {fields:after,event:{type:'workflow',before,after}};});}
export function addComment(input,ticketId,body,eventId,at){return append(input,ticketId,eventId,at,()=>({fields:{},event:{type:'comment',body}}));}
export function selectTickets(input,{query='',status='all',priority='all',sort='updated'}={}){
 const desk=validateDesk(input);if(typeof query!=='string'||!['all',...STATUSES].includes(status)||!['all',...PRIORITIES].includes(priority)||!['updated','priority'].includes(sort))throw new Error('Invalid ticket filters.');
 const q=query.trim().toLowerCase(),compare=(a,b)=>a<b?-1:a>b?1:0;
 return desk.tickets.filter(t=>(status==='all'||t.status===status)&&(priority==='all'||t.priority===priority)&&[t.title,t.requester,t.description,t.id].some(v=>v.toLowerCase().includes(q))).sort((a,b)=>(sort==='priority'?PRIORITIES.indexOf(b.priority)-PRIORITIES.indexOf(a.priority):0)||compare(b.updatedAt,a.updatedAt)||compare(a.id,b.id));
}
export function editTicket(input,ticketId,changes,original,eventId,at){
 return append(input,ticketId,eventId,at,t=>{
  const before=context(t);
  if(!equal(before,context(original)))throw new Error('Ticket context changed since editing began. Copy your draft and reopen the current ticket.');
  const after=context({...before,...changes});
  if(equal(before,after))throw new Error('Change at least one context field.');
  return {fields:after,event:{type:'context',before,after}};
 });
}
