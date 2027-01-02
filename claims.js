// Filtering and totals. No page code here, so it can be tested with `node --test`.
export const STATUSES=['Not checked','Pending bill','UNDER PROCESS','CLEARED FOR PAYMENT','CHEQUE GENERATED','KNOCK-OFF','REJECTED','Not found'];
const DONE=['CHEQUE GENERATED','KNOCK-OFF','REJECTED'];

export const join=(claims,statuses)=>{
  const by=new Map(statuses.map(s=>[s.claim_no,s]));
  return claims.map(c=>{const p=by.get(c.claim_no)||{};return{...c,p,stage:p.portal_status||'Not checked',amount:Number(c.amount||0),paid:Number(p.paid_amount||0)}})
    .sort((a,b)=>b.claim_date.localeCompare(a.claim_date)||b.claim_no.localeCompare(a.claim_no));
};

const given=v=>v!==undefined&&v!=='';
export function filterClaims(claims,f){
  const q=(f.q||'').trim().toLowerCase();
  return claims.filter(c=>
    (!f.branch||c.branch_id===f.branch)&&
    (!f.month||c.claim_date.startsWith(f.month))&&
    (!f.stage||c.stage===f.stage)&&
    (!f.from||c.claim_date>=f.from)&&(!f.to||c.claim_date<=f.to)&&
    (!given(f.min)||c.amount>=Number(f.min))&&(!given(f.max)||c.amount<=Number(f.max))&&
    (!q||[c.claim_no,c.folio,c.patient_name,c.employee_name,c.p?.cheque_no].filter(Boolean).join('\n').toLowerCase().includes(q)));
}

const sum=a=>a.reduce((t,c)=>t+c.amount,0);
export function stageTotals(claims){
  const stages=[...new Set([...STATUSES,...claims.map(c=>c.stage)])];
  return stages.map(stage=>{const a=claims.filter(c=>c.stage===stage);return{stage,count:a.length,amount:sum(a)}});
}
export function totals(claims){
  return{count:claims.length,amount:sum(claims),paid:claims.reduce((t,c)=>t+c.paid,0),
    rejected:sum(claims.filter(c=>c.stage==='REJECTED')),unpaid:sum(claims.filter(c=>!DONE.includes(c.stage)))};
}
// Width of a status tile's bar, in percent. Any money at all shows at least a sliver.
export const share=(amount,total)=>amount>0&&total>0?Math.max(2,Math.round(amount*100/total)):0;
// The portal export can hold several rows per claim: a payment, its reversal and the new cheque.
export function fromPortal(rows){
  const byClaim={};
  for(const r of rows){const no=String(r['GOP / CLAIM NO']??'').trim();if(/^\d{6}HI\d{6}$/.test(no))(byClaim[no]??=[]).push(r)}
  const n=v=>Number(v)||0;
  return Object.entries(byClaim).map(([claim_no,a])=>{
    const money=Math.round(a.reduce((t,r)=>t+n(r['CHQ AMT']),0)*100)/100;
    const chq=a.filter(r=>n(r['CHQ AMT'])>0&&r['CHQ NO']).map(r=>String(r['CHQ NO'])).sort((x,y)=>Number(y)-Number(x))[0];
    const has=k=>a.some(r=>r[k]!=null&&r[k]!=='');
    const st=a.map(r=>String(r.STATUS||'').toUpperCase()).find(Boolean)||'';
    const portal_status=money>0?'CHEQUE GENERATED':st==='REJECTED'?'REJECTED':st==='KNOCK-OFF'?'KNOCK-OFF':st||has('BUNCH_NO')||has('INVOICE_NO')?'UNDER PROCESS':'Pending bill';
    return{claim_no,portal_status,status_raw:st||null,approved_amount:Math.max(...a.map(r=>n(r.HPD_PAID_AMOUNT))),bill_amount:Math.max(...a.map(r=>n(r.HPD_BILL_AMOUNT))),paid_amount:money>0?money:null,cheque_no:money>0?chq||null:null,bunch_no:String(a.find(r=>r.BUNCH_NO)?.BUNCH_NO??'')||null};
  });
}
