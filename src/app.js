import {createTicket,selectTickets} from './domain.js';
import {KEY,readDesk,saveDesk,readOriginalDesk} from './store.js';

const $=id=>document.getElementById(id);
const labels={open:'Open',in_progress:'In progress',waiting:'Waiting',resolved:'Resolved',low:'Low',normal:'Normal',high:'High',urgent:'Urgent'};
let storage;try{storage=window.localStorage;}catch{}
let {desk,snapshot,error}=readDesk(storage);
let selectedId=null,readOnly=Boolean(error);
const message=(text,failed=false)=>{$('message').textContent=text;$('message').classList.toggle('error',failed);};
const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
const formatDate=value=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
const identity=()=>crypto.randomUUID();
function assertFresh(){
 if(readOnly)throw new Error('Writes are paused. Download the original text before attempting recovery.');
 if(storage.getItem(KEY)!==snapshot)throw new Error('Saved tickets changed in another tab. Copy your draft before reloading this page.');
}
function persist(next){assertFresh();const result=saveDesk(storage,next,snapshot);desk=result.desk;snapshot=result.snapshot;}
function renderQueue(){
 const rows=selectTickets(desk,{query:$('search').value,status:$('statusFilter').value,priority:$('priorityFilter').value,sort:$('sort').value});
 $('resultCount').textContent=`${rows.length} / ${desk.tickets.length}`;
 $('queueSummary').textContent=`${desk.tickets.filter(t=>t.status!=='resolved').length} active · ${desk.tickets.filter(t=>t.status==='resolved').length} resolved`;
 const list=$('ticketList');list.replaceChildren();
 if(!rows.length){list.append(el('li',desk.tickets.length?'No tickets match these filters. Try another search or status.':'A clear queue. Capture your first issue with New ticket.','empty-queue'));return;}
 for(const ticket of rows){
  const li=el('li'),button=el('button',undefined,'ticket-row');button.type='button';button.setAttribute('aria-pressed',String(ticket.id===selectedId));
  const meta=el('span',undefined,'ticket-meta');meta.append(el('span',labels[ticket.status]),el('span',labels[ticket.priority],`pill priority-${ticket.priority}`));
  const byline=el('span',undefined,'ticket-byline');byline.append(el('span',ticket.requester),el('span',new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(new Date(ticket.updatedAt))));
  button.append(meta,el('strong',ticket.title),byline);button.addEventListener('click',()=>selectTicket(ticket.id,true));li.append(button);list.append(li);
 }
}
function renderDetail(focus=false){
 const detail=$('detail'),ticket=desk.tickets.find(t=>t.id===selectedId);if(!ticket)return;
 detail.replaceChildren();detail.append(el('p',ticket.id,'ticket-id'));
 const heading=el('h2',ticket.title);heading.id='detailHeading';heading.tabIndex=-1;detail.append(heading);
 const meta=el('div',undefined,'detail-meta');meta.append(el('span',labels[ticket.status],'pill'),el('span',labels[ticket.priority],`pill priority-${ticket.priority}`),el('span',`From ${ticket.requester}`));detail.append(meta);
 detail.append(el('p',ticket.description,'description'),el('p',`Created ${formatDate(ticket.createdAt)} · Updated ${formatDate(ticket.updatedAt)}`,'muted'));
 detail.append(el('p','Workflow and internal activity are being added next.','muted'));
 if(focus)heading.focus();
}
function selectTicket(id,focus=false){selectedId=id;renderQueue();renderDetail(focus);}
function render(){
 $('sourceProblem').hidden=!readOnly;
 $('newTicket').disabled=readOnly;
 $('ticketForm').querySelector('button[type="submit"]').disabled=readOnly;
 renderQueue();renderDetail();
}
for(const id of ['search','statusFilter','priorityFilter','sort'])$(id).addEventListener(id==='search'?'input':'change',renderQueue);
$('newTicket').addEventListener('click',()=>{$('intakeError').textContent='';$('intake').showModal();$('title').focus();});
$('closeIntake').addEventListener('click',()=>$('intake').close());
$('clearIntake').addEventListener('click',()=>{if(confirm('Clear this unsaved ticket draft?')){$('ticketForm').reset();$('intakeError').textContent='';$('title').focus();}});
$('ticketForm').addEventListener('submit',event=>{
 event.preventDefault();$('intakeError').textContent='';
 try{
  const id=identity();const next=createTicket(desk,{title:$('title').value,requester:$('requester').value,description:$('description').value,priority:$('priority').value},id,identity(),new Date().toISOString());
  persist(next);selectedId=id;$('ticketForm').reset();$('intake').close();render();renderDetail(true);message('Ticket saved on this device. No message was sent.');
 }catch(failure){$('intakeError').textContent=`${failure.message} Your draft is still here.`;}
});
$('rawDownload').addEventListener('click',()=>{
 try{const raw=readOriginalDesk(storage);if(raw===null)throw new Error('No original text is stored.');const url=URL.createObjectURL(new Blob([raw],{type:'text/plain;charset=utf-8'}));const link=el('a');link.href=url;link.download='relay-desk-original.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 catch(failure){message(failure.message,true);}
});
window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null)message('Saved tickets changed in another tab. Drafts were kept; copy them before reloading this page.',true);});
render();if(error)message(error,true);
