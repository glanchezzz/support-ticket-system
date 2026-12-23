import {selectTickets} from './domain.js';
const names={all:'All',open:'Open',in_progress:'In progress',waiting:'Waiting',resolved:'Resolved',low:'Low',normal:'Normal',high:'High',urgent:'Urgent',updated:'Recently updated',priority:'Priority first'};
const textCell=value=>{
 let text=String(value);
 if(/^[\s\u0000-\u001f]*[=+@-]/.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
};
export function queueCsv(input,filters={}){
 const tickets=selectTickets(input,filters);
 const rows=[['ID','Title','Requester','Priority','Status','Assignee','Created UTC','Updated UTC','Internal note count']];
 for(const t of tickets)rows.push([t.id,t.title,t.requester,names[t.priority],names[t.status],t.assignee,t.createdAt,t.updatedAt,String(t.events.filter(e=>e.type==='comment').length)]);
 return rows.map(row=>row.map(textCell).join(',')).join('\r\n')+'\r\n';
}
export function queueText(input,filters={}){
 const tickets=selectTickets(input,filters),{query='',status='all',priority='all',sort='updated'}=filters;
 const lines=['Relay Desk — filtered queue',`Status: ${names[status]} | Priority: ${names[priority]} | Sort: ${names[sort]}`,`Search: ${query.trim()||'(none)'}`,`Tickets: ${tickets.length}`,''];
 for(const [index,t] of tickets.entries())lines.push(`${index+1}. ${t.title}`,`ID: ${t.id}`,`Requester: ${t.requester}`,`Status: ${names[t.status]} | Priority: ${names[t.priority]} | Assignee: ${t.assignee||'Unassigned'}`,`Created UTC: ${t.createdAt} | Updated UTC: ${t.updatedAt}`,`Internal notes: ${t.events.filter(e=>e.type==='comment').length}`,'');
 lines.push('Queue summary only. Use a full JSON backup to preserve descriptions and complete history.');return lines.join('\n')+'\n';
}
