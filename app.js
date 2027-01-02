import {join,filterClaims,stageTotals,totals,share,fromPortal} from './claims.js';

const db=supabase.createClient('https://andbutnjkymspktcwgft.supabase.co','sb_publishable_51GhhV5b_ikNt2oV-10sBw_BSVB6a54');
// DUA's own PDF writer, pinned to one commit.
const PDF_LIB='https://cdn.jsdelivr.net/gh/sysalmanyasin/dua@0b3b98588780b67083688ed3955002793effc6a0/js/shared/pdf.js';
const app=document.getElementById('app'),$=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=n=>Math.round(n).toLocaleString('en-PK');
const rs=n=>'Rs '+num(n);
const plural=n=>`${num(n)} claim${n===1?'':'s'}`;
const day=d=>new Date(d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const when=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Karachi'});
const monthName=m=>new Date(m+'-15').toLocaleString('en-GB',{month:'long',year:'numeric'});
const label=s=>s?s[0]+s.slice(1).toLowerCase():'';
const COLOURS={'Not checked':'none','Pending bill':'pending','UNDER PROCESS':'process','CLEARED FOR PAYMENT':'cleared','CHEQUE GENERATED':'cheque','KNOCK-OFF':'none',REJECTED:'rejected','Not found':'lost'};
const colour=s=>`--c:var(--s-${COLOURS[s]||'none'})`;
const PAGE=100;

const WARN={enhancement_does_not_add_up:'The enhancement amounts do not add up',original_approval_missing:'The first approval is missing',previous_amount_differs:'The earlier amount in the enhancement differs',two_different_approvals:'Two approvals show different amounts'};

let held=[],me,branches,claims,boxes=[],members=[],codes=[],view='claims',limit=PAGE,showMore=false,note='';
const blank={q:'',stage:'',from:'',to:'',min:'',max:''};
const filter={branch:0,month:'',...blank};

const code=new URLSearchParams(location.search).get('join');
if(code)sessionStorage.setItem('join',code);

// Ordered by a unique column, so paging past 1000 rows never repeats or skips one.
async function all(table,cols,key){let out=[];for(let i=0;;i+=1000){const{data,error}=await db.from(table).select(cols).order(key).range(i,i+999);if(error)throw error;out=out.concat(data);if(data.length<1000)return out}}

const signOut=async()=>{await db.auth.signOut();location.reload()};
function notice(title,body,signedIn=true){
  app.innerHTML=`<section class="card-page"><h1>${esc(title)}</h1>${body}${signedIn?'<button id="out">Sign out</button>':''}</section>`;
  if($('out'))$('out').onclick=signOut;
}

// The address is sent back without any "#": Google's answer is added after it, and "##" cannot be read.
function signInScreen(){
  const failed=new URLSearchParams(location.hash.replace(/^#+/,'')).get('error_description');
  app.innerHTML=`<main class="signin"><section class="signin-card">
    <div class="signin-side"><h1>AGICO Claims</h1><p>See your branch’s claims and where each payment has reached.</p>
      <ol><li>Claim arrives by e-mail</li><li>Checked on the AGICO portal</li><li>Cheque generated</li></ol></div>
    <div class="signin-form"><h2>Sign in</h2><p>Use your branch’s Google account.</p>
      ${failed?`<p class="bad" role="alert">Sign-in did not finish: ${esc(failed)}. Try again.</p>`:''}
      <button class="primary" id="in">Continue with Google</button>
      <p class="small">New here? Open the invite link from your admin first.</p></div>
  </section></main>`;
  $('in').onclick=async()=>{const{error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)alert('Could not start sign-in. '+error.message)};
}

async function start(){
  const{data:{session}}=await db.auth.getSession();
  if(!session)return signInScreen();
  const invite=sessionStorage.getItem('join');
  if(invite){const{error}=await db.rpc('join_branch',{p_code:invite});sessionStorage.removeItem('join');if(error)return notice('Could not join',`<p>${esc(error.message)}</p>`)}
  branches=await all('branches','*','id');
  me=(await all('members','*','user_id')).find(m=>m.user_id===session.user.id);
  if(!me)return notice('No branch yet',`<p>Open the invite link your admin sent for your branch. You are signed in as ${esc(session.user.email)}.</p>`);
  if(!me.approved)return notice('Waiting for approval',`<p>Your admin needs to approve ${esc(me.email)}. Reload this page after that.</p>`);
  await loadClaims();
  if(me.is_admin)await loadUsers();
  shell();
}
async function loadClaims(){
  const[c,s,m]=await Promise.all([all('claims','*','id'),all('portal_status','*','claim_no'),all('mailboxes','branch_id,email,last_synced_at,error','branch_id')]);
  boxes=m;claims=join(c,s);
  // Mails the sync could not turn into a claim. A person has to read these.
  const r=await db.from('emails').select('branch_id,subject,sent_at').eq('status','review').order('sent_at',{ascending:false}).limit(1000);
  if(r.error)throw r.error;held=r.data;
}
async function loadUsers(){[members,codes]=await Promise.all([all('members','*','user_id'),db.rpc('invite_codes').then(r=>r.data||[])])}
const bname=id=>branches.find(b=>b.id===id)?.name||'';
const shown=()=>filterClaims(claims,filter);

// A mailbox link shows only when there is something to fix: not connected yet, or stopped syncing.
function mailLine(){
  const box=boxes.find(b=>b.branch_id===me.branch_id);
  if(!box)return me.branch_id?'<p class="mail"><a href="connect.html">Connect Gmail</a> to bring in your claims.</p>':'';
  if(box.error)return '<p class="mail bad">Your mail stopped syncing. <a href="connect.html">Reconnect Gmail</a></p>';
  if(!box.last_synced_at)return '';
  const min=Math.round((Date.now()-new Date(box.last_synced_at))/60000);
  return `<p class="mail">Mail checked ${min<1?'just now':min<60?min+' min ago':when(box.last_synced_at)}</p>`;
}

function shell(){
  const months=[...new Set(claims.map(c=>c.claim_date.slice(0,7)))];
  const waiting=members.filter(m=>!m.approved).length;
  const tabs=[['claims','Claims'],['reports','Reports'],...(held.length?[['check','To check']]:[]),...(me.is_admin?[['branches','Branches']]:[])];
  app.innerHTML=`<header class="top"><div class="wrap">
    <div class="brand"><h1>AGICO Claims</h1><p>${me.is_admin?'Admin':esc(bname(me.branch_id))}</p></div>
    <nav aria-label="Views">${tabs.map(([v,t])=>`<button data-view="${v}">${t}${v==='branches'&&waiting?`<span class="badge" title="Waiting for approval">${waiting}</span>`:''}</button>`).join('')}</nav>
    <button id="out">Sign out</button>
  </div></header>
  <div class="wrap choose">
    ${me.is_admin?`<select id="b" aria-label="Branch"><option value="0">All branches</option>${branches.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select>`:''}
    <select id="m" aria-label="Month"><option value="">All months</option>${months.map(m=>`<option value="${m}">${monthName(m)}</option>`).join('')}</select>
    ${mailLine()}
    ${me.is_admin?`<label class="upload">Upload portal file<input type="file" id="up" accept=".xlsx,.xls,.csv"></label><p class="note" role="status" id="note">${esc(note)}</p>`:''}
  </div><main class="wrap" id="main"></main>`;
  $('out').onclick=signOut;
  if($('up'))$('up').onchange=e=>e.target.files[0]&&upload(e.target.files[0]);
  $('m').value=filter.month;$('m').onchange=e=>{filter.month=e.target.value;limit=PAGE;draw()};
  if($('b')){$('b').value=filter.branch;$('b').onchange=e=>{filter.branch=+e.target.value;limit=PAGE;say('');draw()}}
  app.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>{view=el.dataset.view;draw()});
  draw();
}

const say=text=>{note=text;if($('note'))$('note').textContent=text};
// The admin's portal export. It is matched to the chosen branch, or to all of them.
async function upload(file){
  const branch=filter.branch||null;
  try{
    say(`Reading the file for ${bname(branch)||'all branches'}…`);
    const book=XLSX.read(await file.arrayBuffer());
    const rows=fromPortal(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{defval:null}));
    if(!rows.length)throw new Error('No claim numbers found. Use the portal’s payments export.');
    let saved=0;
    for(let i=0;i<rows.length;i+=500){
      const{data,error}=await db.rpc('import_portal',{p_rows:rows.slice(i,i+500),p_branch:branch});
      if(error)throw error;saved+=data;
    }
    await loadClaims();
    note=`${plural(rows.length)} in the file, ${num(saved)} matched and updated.`;
  }catch(e){note='Upload failed: '+e.message}
  shell();
}

function draw(){
  app.querySelectorAll('[data-view]').forEach(el=>el.dataset.view===view?el.setAttribute('aria-current','page'):el.removeAttribute('aria-current'));
  ({claims:claimsView,check:checkView,reports:reportsView,branches:branchesView})[view]();
}

function claimsView(){
  const field=(id,text,type)=>`<label>${text}<input id="${id}" type="${type}" value="${esc(filter[id])}"${type==='number'?' min="0" inputmode="numeric"':''}></label>`;
  $('main').innerHTML=`<section class="summary" id="summary"></section>
  <div class="stages" id="stages" role="group" aria-label="Filter by status"></div>
  <div class="tools"><input id="q" type="search" placeholder="Patient, employee, folio, claim or cheque number" aria-label="Search claims" value="${esc(filter.q)}">
    <button id="more" aria-expanded="${showMore}">More filters</button><button id="xl">Download Excel</button><button id="pdf">Download PDF</button></div>
  <div class="more" id="extra" ${showMore?'':'hidden'}>${field('from','From date','date')}${field('to','To date','date')}${field('min','Amount from','number')}${field('max','Amount up to','number')}<button class="quiet" id="clear">Clear filters</button></div>
  <div id="list"></div>`;
  ['q','from','to','min','max'].forEach(k=>$(k).oninput=e=>{filter[k]=e.target.value;limit=PAGE;update()});
  $('more').onclick=()=>{showMore=!showMore;$('extra').hidden=!showMore;$('more').setAttribute('aria-expanded',showMore)};
  $('clear').onclick=()=>{Object.assign(filter,blank);limit=PAGE;claimsView()};
  $('xl').onclick=excel;
  $('pdf').onclick=()=>pdf().catch(()=>alert('Could not make the PDF. Check the connection and try again.'));
  update();
}

// Redraws the parts that follow the filters, leaving the inputs (and the cursor) alone.
function update(){
  const base=filterClaims(claims,{...filter,stage:''}),stages=stageTotals(base),t=totals(base);
  const unknown=t.count>0&&base.every(c=>c.stage==='Not checked');
  $('summary').innerHTML=`<button class="total" data-s="" aria-pressed="${!filter.stage}"><span class="figure">${rs(t.unpaid)}</span>
    <span>${unknown?`in ${plural(t.count)}. None has been checked on the AGICO portal yet, so what has been paid is not known.`:`not yet paid, from ${plural(t.count)} worth ${rs(t.amount)}`}</span></button>`;
  $('stages').innerHTML=stages.map(s=>`<button class="${s.count?'':'none'}" style="${colour(s.stage)}" data-s="${esc(s.stage)}" aria-pressed="${filter.stage===s.stage}"><span>${esc(label(s.stage))}</span><b>${rs(s.amount)}</b><small>${plural(s.count)}</small><i aria-hidden="true"><i style="width:${share(s.amount,t.amount)}%"></i></i></button>`).join('');
  $('main').querySelectorAll('[data-s]').forEach(el=>el.onclick=()=>{const s=el.dataset.s;filter.stage=filter.stage===s?'':s;limit=PAGE;update();$('main').querySelector(`[data-s="${CSS.escape(s)}"]`).focus()});
  list();
}

function list(){
  const a=shown(),box=$('list');
  box.innerHTML=`<p class="count" role="status">${plural(a.length)}, ${rs(totals(a).amount)}</p>
  <div class="sheet">${a.length?a.slice(0,limit).map((c,i)=>`<div class="claim"><button data-i="${i}" aria-expanded="false">
    <strong>${esc(c.patient_name||'Patient not read')}</strong><span class="amount">${rs(c.amount)}</span>
    <small><span>${day(c.claim_date)}</span><span>${esc(c.claim_no)}</span>${me.is_admin?`<span>${esc(bname(c.branch_id))}</span>`:''}${c.paid?`<span>Paid ${rs(c.paid)}</span>`:''}${c.p.cheque_no?`<span>Cheque ${esc(c.p.cheque_no)}</span>`:''}${c.warnings?.length?'<span style="color:var(--s-rejected)">Check this claim</span>':''}</small>
    <span class="status" style="${colour(c.stage)}">${esc(label(c.stage))}</span></button></div>`).join(''):`<p class="empty">No claims match. Clear the search or filters, or choose another month.</p>`}</div>
  ${a.length>limit?`<button class="load" id="load">Show ${Math.min(PAGE,a.length-limit)} more of ${num(a.length-limit)}</button>`:''}`;
  box.querySelectorAll('[data-i]').forEach(el=>el.onclick=()=>details(el,a[el.dataset.i]));
  if($('load'))$('load').onclick=()=>{limit+=PAGE;list()};
}

async function details(button,c){
  if(button.nextElementSibling){button.nextElementSibling.remove();button.setAttribute('aria-expanded','false');return}
  button.setAttribute('aria-expanded','true');
  const info=document.createElement('div');info.className='info';info.textContent='Loading…';button.after(info);
  const[e,h]=await Promise.all([db.from('emails').select('sent_at,kind,subject').eq('claim_id',c.id).order('sent_at'),db.from('revisions').select('changed_at,field,old_value,new_value').eq('claim_id',c.id).order('changed_at')]);
  const fields=[['On portal',c.p.checked_at?`${label(c.stage)}, ${c.p.portal_list==='file'?'from the portal file':'account '+(c.p.portal_account??'-')}, checked ${when(c.p.checked_at)}`:'Not checked'],['Claim number',c.claim_no],['Folio',c.folio],['Employee',c.employee_name],['Patient',c.patient_name],['Employee CNIC',c.employee_cnic],['Patient CNIC',c.patient_cnic]];
  if(c.paid)fields.push(['Payment',rs(c.paid)],['Cheque',c.p.cheque_no]);
  if(c.warnings?.length)fields.push(['Please check',c.warnings.map(w=>WARN[w]||w).join('. ')]);
  const items=(a,fn)=>a?.length?`<ul>${a.map(fn).join('')}</ul>`:'<p class="count">None yet.</p>';
  info.innerHTML=`<dl>${fields.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v||'Not available')}</dd>`).join('')}</dl>
  <h3>E-mails</h3>${items(e.data,m=>`<li>${when(m.sent_at)}, ${esc(m.kind)}: ${esc(m.subject)}</li>`)}
  <h3>History</h3>${items(h.data,r=>`<li>${when(r.changed_at)}: ${esc(r.field.replace(/_/g,' '))} ${esc(r.old_value??'empty')} → ${esc(r.new_value??'empty')}</li>`)}${e.error||h.error?'<p>Some details could not load.</p>':''}`;
}

// Report rows. By month follows the branch choice; by branch follows the month choice.
const row=a=>{const t=totals(a);return{Claims:t.count,Amount:t.amount,Payment:t.paid,Rejected:t.rejected,'Not yet paid':t.unpaid}};
function byMonth(){const a=filterClaims(claims,{branch:filter.branch});return[...new Set(a.map(c=>c.claim_date.slice(0,7)))].map(m=>({Month:monthName(m),...row(filterClaims(a,{month:m}))}))}
const byBranch=()=>branches.map(b=>({Branch:b.name,...row(filterClaims(claims,{branch:b.id,month:filter.month}))}));

function table(title,rows){
  const keys=rows.length?Object.keys(rows[0]):[];
  const total=rows.length>1?Object.fromEntries(keys.map((k,i)=>[k,i?rows.reduce((n,r)=>n+r[k],0):'Total'])):null;
  return `<h2>${title}</h2><div class="sheet">${rows.length?`<table><tr>${keys.map(k=>`<th>${k}</th>`).join('')}</tr>${[...rows,...(total?[total]:[])].map(r=>`<tr class="${r===total?'total':r.Claims?'':'none'}">${keys.map((k,i)=>`<td data-label="${k}">${!i?esc(r[k]):k==='Claims'?num(r[k]):rs(r[k])}</td>`).join('')}</tr>`).join('')}</table>`:'<p class="empty">No claims yet.</p>'}</div>`;
}
function reportsView(){
  $('main').innerHTML=(me.is_admin&&!filter.branch?table(`By branch${filter.month?', '+monthName(filter.month):''}`,byBranch()):'')+table(`By month${me.is_admin&&filter.branch?', '+esc(bname(filter.branch)):''}`,byMonth());
}

function checkView(){
  const a=held.filter(m=>(!filter.branch||m.branch_id===filter.branch)&&(!filter.month||m.sent_at.startsWith(filter.month)));
  $('main').innerHTML=`<h2>E-mails to check</h2><p class="count">${num(a.length)} not added to any claim. Open them in the branch mailbox.</p><div class="sheet">${a.length?`<table><tr><th>Received</th><th>Subject</th><th>Branch</th></tr>${a.map(m=>`<tr><td data-label="Received">${when(m.sent_at)}</td><td data-label="Subject">${esc(m.subject)}</td><td data-label="Branch">${esc(bname(m.branch_id))}</td></tr>`).join('')}</table>`:'<p class="empty">None for this choice.</p>'}</div>`;
}

function branchesView(){
  const list=branches.filter(b=>!filter.branch||b.id===filter.branch);
  $('main').innerHTML=`<h2>Branches</h2><div class="sheet">${list.map(b=>{
    const m=members.find(x=>x.branch_id===b.id),box=boxes.find(x=>x.branch_id===b.id),t=totals(filterClaims(claims,{branch:b.id,month:filter.month}));
    return `<div class="branch${t.count?'':' none'}"><div><strong>${esc(b.name)}</strong><p>${m?esc(m.email):'No user yet'}</p><p class="${box?.error?'bad':''}">${box?(box.error?esc(box.error):'Mail connected'):'Mail not connected'}</p></div>
    <div><strong>${rs(t.unpaid)}</strong><p>not yet paid, ${plural(t.count)}</p></div>
    <div class="actions">${!m?`<button data-copy="${esc(codes.find(c=>c.branch_id===b.id)?.code)}">Copy invite link</button>`:m.approved?'':`<button class="primary" data-ok="${m.user_id}">Approve</button><button data-no="${m.user_id}">Reject</button>`}<button class="quiet" data-see="${b.id}">View claims</button></div></div>`}).join('')}</div>`;
  const main=$('main');
  main.querySelectorAll('[data-see]').forEach(el=>el.onclick=()=>{filter.branch=+el.dataset.see;$('b').value=filter.branch;say('');view='claims';limit=PAGE;draw();scrollTo(0,0)});
  main.querySelectorAll('[data-copy]').forEach(el=>el.onclick=async()=>{const url=location.origin+location.pathname+'?join='+el.dataset.copy;try{await navigator.clipboard.writeText(url);el.textContent='Link copied'}catch{prompt('Copy this invite link',url)}});
  main.querySelectorAll('[data-ok],[data-no]').forEach(el=>el.onclick=async()=>{const{error}=await db.rpc('review_member',{p_user:el.dataset.ok||el.dataset.no,p_approve:!!el.dataset.ok});if(error)return alert('Could not save that. '+error.message);await loadUsers();shell()});
}

function excel(){
  const rows=shown().map(c=>({Date:c.claim_date,Claim:c.claim_no,Folio:c.folio||'',Employee:c.employee_name||'',Patient:c.patient_name||'','Employee CNIC':c.employee_cnic||'','Patient CNIC':c.patient_cnic||'',Branch:bname(c.branch_id),Amount:c.amount,Payment:c.paid||'',Status:label(c.stage),Cheque:c.p.cheque_no||''}));
  const book=XLSX.utils.book_new();
  const add=(name,data,widths)=>{const sheet=XLSX.utils.json_to_sheet(data);sheet['!cols']=widths.map(wch=>({wch}));XLSX.utils.book_append_sheet(book,sheet,name)};
  add('Claims',rows,[11,18,8,24,28,17,17,20,11,11,20,14]);
  add('By month',byMonth(),[18,8,12,12,12,14]);
  if(me.is_admin&&!filter.branch)add('By branch',byBranch(),[22,8,12,12,12,14]);
  XLSX.writeFile(book,`agico-claims-${filter.month||'all'}.xlsx`);
}
// Same A4 landscape layout as DUA. CNICs are left out; the Excel file has them.
async function pdf(){
  const{Pdf}=await import(PDF_LIB);
  const a=shown(),doc=new Pdf({title:'AGICO claims'}),cols=[10,28,62,78,134,198,220,242];
  const line=(p,y,cells)=>cells.forEach((t,i)=>p.text(String(t),cols[i],y,{font:'helv',size:8}));
  const name=bname(me.is_admin?filter.branch:me.branch_id);
  for(let start=0;start===0||start<a.length;start+=32){
    const p=doc.addPage(297,210);
    p.text(`AGICO claims${name?', '+name:''}: ${a.length}, claimed ${num(totals(a).amount)}, paid ${num(totals(a).paid)}`,10,12,{size:11});
    line(p,20,['Date','Claim number','Folio','Employee','Patient','Amount','Payment','Status']);
    a.slice(start,start+32).forEach((c,i)=>line(p,26+i*5.5,[c.claim_date,c.claim_no,c.folio||'-',(c.employee_name||'-').slice(0,30),(c.patient_name||'-').slice(0,36),num(c.amount),c.paid?num(c.paid):'-',label(c.stage)]));
  }
  const link=document.createElement('a');
  link.href=URL.createObjectURL(doc.toBlob());
  link.download=`agico-claims-${filter.month||'all'}.pdf`;
  document.body.append(link);link.click();link.remove();
}

start().catch(e=>notice('Could not load',`<p>${esc(e.message)}. Reload the page to try again.</p>`,false));
