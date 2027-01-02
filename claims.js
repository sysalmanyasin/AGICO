// Filtering and totals. No page code here, so it can be tested with `node --test`.
export const STATUSES=['Not checked','Pending bill','UNDER PROCESS','CLEARED FOR PAYMENT','CHEQUE GENERATED','REJECTED','Not found'];

export const join=(claims,statuses)=>{
  const by=new Map(statuses.map(s=>[s.claim_no,s]));
  return claims.map(c=>{const p=by.get(c.claim_no)||{};return{...c,p,stage:p.portal_status||'Not checked',amount:Number(c.amount||0)}})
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
    (!q||[c.claim_no,c.folio,c.patient_name,c.employee_name].filter(Boolean).join('\n').toLowerCase().includes(q)));
}

const sum=a=>a.reduce((t,c)=>t+c.amount,0);
export function stageTotals(claims){
  const stages=[...new Set([...STATUSES,...claims.map(c=>c.stage)])];
  return stages.map(stage=>{const a=claims.filter(c=>c.stage===stage);return{stage,count:a.length,amount:sum(a)}});
}
export function totals(claims){
  const of=s=>sum(claims.filter(c=>c.stage===s)),amount=sum(claims),paid=of('CHEQUE GENERATED'),rejected=of('REJECTED');
  return{count:claims.length,amount,paid,rejected,unpaid:amount-paid-rejected};
}
// Width of a status tile's bar, in percent. Any money at all shows at least a sliver.
export const share=(amount,total)=>amount>0&&total>0?Math.max(2,Math.round(amount*100/total)):0;
