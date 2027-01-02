// Admin only: when the portal status was last updated. Warns if a night was missed.
const db=supabase.createClient('https://andbutnjkymspktcwgft.supabase.co','sb_publishable_51GhhV5b_ikNt2oV-10sBw_BSVB6a54');
const line=document.createElement('p');
line.style.cssText='margin:0;padding:6px 16px;text-align:center;font:14px sans-serif';
line.hidden=true;
document.getElementById('app').before(line);

async function show(){
  const{data:{session}}=await db.auth.getSession();
  if(!session)return line.hidden=true;
  const me=await db.from('members').select('is_admin').eq('user_id',session.user.id).maybeSingle();
  if(!me.data?.is_admin)return line.hidden=true;
  const{data,error}=await db.from('portal_status').select('checked_at').order('checked_at',{ascending:false}).limit(1);
  if(error)return;
  const at=data[0]&&new Date(data[0].checked_at);
  const old=!at||Date.now()-at>26*36e5;
  line.textContent=at?`Last portal sync: ${at.toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Karachi'})}${old?'. More than a day old: check the phone.':''}`:'Portal not synced yet';
  line.style.background=old?'#fde8e6':'#e8f4ee';
  line.style.color=old?'#8a1c12':'#14532d';
  line.hidden=false;
}
db.auth.onAuthStateChange(()=>setTimeout(show));
setInterval(show,300000);
