import {createTicket,selectTickets,updateWorkflow,addComment,editTicket,PRIORITIES,STATUSES} from './domain.js';
import {KEY,readDesk,saveDesk,readOriginalDesk} from './store.js';
import {createBackup,parseBackup,MAX_BACKUP_BYTES} from './backup.js';
import {readForReload,workflowBase,contextBase} from './recovery.js';
import {queueCsv,queueText} from './reports.js';

const $=id=>document.getElementById(id);
const labels={open:'Open',in_progress:'In progress',waiting:'Waiting',resolved:'Resolved',low:'Low',normal:'Normal',high:'High',urgent:'Urgent'};
let storage;try{storage=window.localStorage;}catch{}
let {desk,snapshot,error}=readDesk(storage);
let selectedId=null,readOnly=Boolean(error);
const workflowDrafts=new Map(),noteDrafts=new Map(),contextDrafts=new Map();
const message=(text,failed=false)=>{$('message').textContent=text;$('message').classList.toggle('error',failed);};
const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
const formatDate=value=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
const identity=()=>crypto.randomUUID();
const queueFilters=()=>({query:$('search').value,status:$('statusFilter').value,priority:$('priorityFilter').value,sort:$('sort').value});
function assertFresh(){
 if(readOnly)throw new Error('Writes are paused. Download the original text before attempting recovery.');
 if(storage.getItem(KEY)!==snapshot)throw new Error('Saved tickets changed in another tab. Use Reload saved tickets; your drafts will be checked first.');
}
function persist(next){assertFresh();const result=saveDesk(storage,next,snapshot);desk=result.desk;snapshot=result.snapshot;}
function download(text,filename,type='text/plain;charset=utf-8'){
 const url=URL.createObjectURL(new Blob([text],{type}));const link=el('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderQueue(){
 const rows=selectTickets(desk,queueFilters());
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
 const detail=$('detail'),ticket=desk.tickets.find(t=>t.id===selectedId);
 if(!ticket){detail.replaceChildren();detail.append(el('p','READY WHEN YOU ARE','eyebrow'));const heading=el('h2','Make room for the next step.');heading.id='detailHeading';heading.tabIndex=-1;detail.append(heading,el('p','Create a ticket, or select one from the queue. Its context and activity stay together here.','muted'),el('div','↗','empty-mark'));return;}
 detail.replaceChildren();detail.append(el('p',ticket.id,'ticket-id'));
 const heading=el('h2',ticket.title);heading.id='detailHeading';heading.tabIndex=-1;detail.append(heading);
 const meta=el('div',undefined,'detail-meta');meta.append(el('span',labels[ticket.status],'pill'),el('span',labels[ticket.priority],`pill priority-${ticket.priority}`),el('span',`From ${ticket.requester}`));detail.append(meta);
 detail.append(el('p',ticket.description,'description'),el('p',`Created ${formatDate(ticket.createdAt)} · Updated ${formatDate(ticket.updatedAt)}`,'muted'));
 renderContext(detail,ticket);
 renderWorkflow(detail,ticket);
 const historyHeading=el('h3','Activity');detail.append(historyHeading);
 const timeline=el('ol',undefined,'timeline');
 for(const event of ticket.events){
  const li=el('li'),time=el('time',formatDate(event.at));time.dateTime=event.at;li.append(time);
  if(event.type==='created')li.append(el('p',`Ticket created · ${labels[event.priority]} priority · Unassigned`));
  else if(event.type==='comment')li.append(el('strong','Internal note'),el('p',event.body));
  else if(event.type==='context'){
   const changes=el('details');changes.append(el('summary','Ticket context updated'));
   for(const key of ['title','requester','description'])if(event.before[key]!==event.after[key])changes.append(el('strong',key==='title'?'Title':key==='requester'?'Requester':'Description'),el('p',`Before: ${event.before[key]}`),el('p',`After: ${event.after[key]}`));
   li.append(changes);
  }
  else{
   const changes=[];
   for(const key of ['status','priority','assignee'])if(event.before[key]!==event.after[key]){
    const display=value=>key==='assignee'?(value||'Unassigned'):labels[value];
    changes.push(`${key==='assignee'?'Assignee':key==='status'?'Status':'Priority'}: ${display(event.before[key])} → ${display(event.after[key])}`);
   }
   li.append(el('p',changes.join(' · ')));
  }
  timeline.append(li);
 }
 detail.append(timeline);renderNote(detail,ticket);
 if(focus)heading.focus();
}
function field(form,id,labelText,control){const label=el('label',labelText);control.id=id;label.htmlFor=id;label.append(control);form.append(label);return control;}
function choice(values,current){const select=el('select');for(const value of values){const option=el('option',labels[value]??value);option.value=value;option.selected=value===current;select.append(option);}return select;}
function renderContext(detail,ticket){
 const draft=contextDrafts.get(ticket.id);
 if(!draft){const edit=el('button','Edit ticket context','secondary');edit.type='button';edit.addEventListener('click',()=>{const original=contextBase(ticket);contextDrafts.set(ticket.id,{values:{...original},original});renderDetail();$('editTitle').focus();});detail.append(edit);return;}
 const form=el('form',undefined,'context-form');form.append(el('h3','Edit ticket context'));
 const title=el('input');title.required=true;title.maxLength=120;title.value=draft.values.title;field(form,'editTitle','Title',title);
 const requester=el('input');requester.required=true;requester.maxLength=120;requester.value=draft.values.requester;field(form,'editRequester','Requester label',requester);
 const description=el('textarea');description.required=true;description.maxLength=10000;description.rows=5;description.value=draft.values.description;field(form,'editDescription','Description',description);
 for(const control of [title,requester,description])control.addEventListener('input',()=>{draft.values={title:title.value,requester:requester.value,description:description.value};});
 const failure=el('p',undefined,'error');failure.setAttribute('role','alert');
 const actions=el('div',undefined,'form-actions'),save=el('button','Save context'),cancel=el('button','Cancel edit','secondary');save.type='submit';save.disabled=readOnly;cancel.type='button';
 cancel.addEventListener('click',()=>{if(confirm('Discard this unsaved context edit?')){contextDrafts.delete(ticket.id);renderDetail(true);}});actions.append(save,cancel);form.append(failure,actions);
 form.addEventListener('submit',event=>{
  event.preventDefault();failure.textContent='';
  try{persist(editTicket(desk,ticket.id,{title:title.value,requester:requester.value,description:description.value},draft.original,identity(),new Date().toISOString()));contextDrafts.delete(ticket.id);renderQueue();renderDetail(true);message('Ticket context saved. Its ID, workflow and previous activity were kept.');}
  catch(error){failure.textContent=`${error.message} Your context draft was kept.`;}
 });detail.append(form);
}
function renderWorkflow(detail,ticket){
 const form=el('form',undefined,'workflow');form.append(el('h3','Next step'));
 const values=workflowDrafts.get(ticket.id)?.values??workflowBase(ticket);
 const grid=el('div',undefined,'workflow-grid');
 const status=field(grid,'workflowStatus','Status',choice(ticket.status==='resolved'?['resolved','open']:STATUSES,values.status));
 const priority=field(grid,'workflowPriority','Priority',choice(PRIORITIES,values.priority));
 const assignee=el('input');assignee.type='text';assignee.maxLength=80;assignee.value=values.assignee;assignee.placeholder='Unassigned';field(grid,'workflowAssignee','Assignee label',assignee);
 form.append(grid,el('p','Assignment is a label only. Resolving or reopening sends no notification.','muted'));
 const failure=el('p',undefined,'error');failure.setAttribute('role','alert');
 const save=el('button','Save next step');save.type='submit';save.disabled=readOnly;
 const clear=el('button','Clear workflow draft','secondary');clear.type='button';clear.addEventListener('click',()=>{if(confirm('Discard this workflow draft and show the currently loaded values?')){workflowDrafts.delete(ticket.id);renderDetail();$('workflowStatus').focus();}});
 const actions=el('div',undefined,'form-actions');actions.append(save,clear);form.append(failure,actions);
 const remember=()=>workflowDrafts.set(ticket.id,{values:{status:status.value,priority:priority.value,assignee:assignee.value},original:workflowDrafts.get(ticket.id)?.original??workflowBase(ticket)});
 status.addEventListener('change',remember);priority.addEventListener('change',remember);assignee.addEventListener('input',remember);
 form.addEventListener('submit',event=>{
  event.preventDefault();failure.textContent='';
  try{
   const original=workflowDrafts.get(ticket.id)?.original??workflowBase(ticket),current=desk.tickets.find(t=>t.id===ticket.id);
   if(!current||JSON.stringify(workflowBase(current))!==JSON.stringify(original))throw new Error('Workflow changed. Copy or clear this draft before trying again.');
   persist(updateWorkflow(desk,ticket.id,{status:status.value,priority:priority.value,assignee:assignee.value},identity(),new Date().toISOString()));workflowDrafts.delete(ticket.id);renderQueue();renderDetail(true);message('Next step saved with its activity record.');
  }
  catch(error){failure.textContent=`${error.message} Your workflow draft was kept.`;}
 });detail.append(form);
}
function renderNote(detail,ticket){
 const form=el('form',undefined,'note-form'),body=el('textarea');body.rows=4;body.maxLength=4000;body.required=true;body.value=noteDrafts.get(ticket.id)??'';body.placeholder='Leave context for your next visit…';
 field(form,'internalNote','Internal note',body);form.append(el('p','Private to this browser workspace. This does not send a reply.','muted'));
 body.addEventListener('input',()=>noteDrafts.set(ticket.id,body.value));
 const failure=el('p',undefined,'error');failure.setAttribute('role','alert');const save=el('button','Add internal note');save.type='submit';save.disabled=readOnly;
 const clear=el('button','Clear note draft','secondary');clear.type='button';clear.addEventListener('click',()=>{if(confirm('Discard this unsaved note?')){noteDrafts.delete(ticket.id);renderDetail();$('internalNote').focus();}});
 const actions=el('div',undefined,'form-actions');actions.append(save,clear);form.append(failure,actions);
 form.addEventListener('submit',event=>{
  event.preventDefault();failure.textContent='';
  try{persist(addComment(desk,ticket.id,body.value,identity(),new Date().toISOString()));noteDrafts.delete(ticket.id);renderQueue();renderDetail();$('internalNote').focus();message('Internal note saved. No reply was sent.');}
  catch(error){failure.textContent=`${error.message} Your note draft was kept.`;}
 });detail.append(form);
}
function selectTicket(id,focus=false){selectedId=id;renderQueue();renderDetail(focus);}
function render(){
 $('sourceProblem').hidden=!readOnly;
 $('newTicket').disabled=false;
 $('ticketForm').querySelector('button[type="submit"]').disabled=readOnly;
 $('backupDownload').disabled=readOnly;$('backupFile').disabled=readOnly;
 $('csvDownload').disabled=readOnly;$('textDownload').disabled=readOnly;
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
 try{const raw=readOriginalDesk(storage);if(raw===null)throw new Error('No original text is stored.');download(raw,'relay-desk-original.txt');}
 catch(failure){message(failure.message,true);}
});
$('backupDownload').addEventListener('click',()=>{try{assertFresh();download(createBackup(desk),'relay-desk-backup.json','application/json');message('Full ticket backup downloaded. Keep it somewhere safe.');}catch(failure){message(failure.message,true);}});
for(const [id,report,extension,type] of [['csvDownload',queueCsv,'csv','text/csv;charset=utf-8'],['textDownload',queueText,'txt','text/plain;charset=utf-8']])$(id).addEventListener('click',()=>{
 try{assertFresh();download(report(desk,queueFilters()),`relay-desk-queue.${extension}`,type);message('Filtered queue summary downloaded. Complete descriptions and history remain in full JSON backups.');}
 catch(failure){message(failure.message,true);}
});
$('backupFile').addEventListener('change',async()=>{
 const file=$('backupFile').files[0];if(!file)return;
 try{
  if(file.size>MAX_BACKUP_BYTES)throw new Error('Backup exceeds the 4 MiB limit.');
  const text=await file.text();assertFresh();const preview=parseBackup(text,desk);
  if(!preview.addedTickets){message(`No tickets added. ${preview.skippedTickets} matching IDs kept their saved versions; ${preview.conflicts.length} differ from this backup.`);return;}
  if(!confirm(`Add ${preview.addedTickets} tickets? Keep ${preview.skippedTickets} saved tickets with matching IDs, including ${preview.conflicts.length} conflicting versions. Histories are not combined. Your drafts will be kept.`))return;
  persist(preview.desk);render();message(`Imported ${preview.addedTickets} tickets. Saved versions and unsaved drafts were kept.`);
 }catch(failure){message(`${failure.message} Saved tickets and drafts were kept.`,true);}
 finally{$('backupFile').value='';}
});
$('reloadSaved').addEventListener('click',()=>{
 try{storage=window.localStorage;}catch{readOnly=true;render();message('Saved storage is inaccessible. Writes are paused; drafts and the last readable view were kept.',true);return;}
 try{
  const drafts={workflows:[...workflowDrafts].map(([ticketId,draft])=>({ticketId,original:draft.original})),contexts:[...contextDrafts].map(([ticketId,draft])=>({ticketId,original:draft.original})),notes:[...noteDrafts].filter(([,body])=>body.length>0).map(([id])=>id)};
  const next=readForReload(storage,drafts);
  if(next.error){readOnly=true;render();message(`${next.error} Current drafts and the last readable view were kept.`,true);return;}
  desk=next.desk;snapshot=next.snapshot;readOnly=false;if(!desk.tickets.some(t=>t.id===selectedId))selectedId=null;render();message('Saved tickets reloaded. Intake, context, workflow and note drafts were kept.');
 }catch(failure){message(failure.message,true);}
});
window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null)message('Saved tickets changed in another tab. Drafts were kept. Use Reload saved tickets to check them before refreshing.',true);});
render();if(error)message(error,true);
