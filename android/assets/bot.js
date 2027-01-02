(function(){
if(window.__bot)return;window.__bot=1;
var A=window.Android,want=false,done=false,sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
var make=URL.createObjectURL;
URL.createObjectURL=function(b){if(want&&!done&&b instanceof Blob){done=true;send(b)}return make.apply(URL,arguments)};
async function send(b){try{A.log('Reading the Excel file');var w=XLSX.read(await b.arrayBuffer());var rows=fromPortal(XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{defval:null}));A.done(JSON.stringify(rows))}catch(e){A.fail('Could not read the Excel: '+e.message)}}
function find(text){return [].slice.call(document.querySelectorAll('button,a,[role=button]')).filter(function(e){return e.offsetParent!==null||e.getClientRects().length}).filter(function(e){return e.textContent.trim().indexOf(text)===0})[0]}
async function until(fn,what){for(var i=0;i<180;i++){var v=fn();if(v)return v;await sleep(500)}throw new Error('Timed out waiting for '+what)}
function put(el,v){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}
async function run(){
 await until(function(){return document.querySelector('input[type=password]')||find('Apply dates')},'the sign-in page');
 var p=document.querySelector('input[type=password]');
 if(p){var u=[].slice.call(document.querySelectorAll('input')).filter(function(e){return e.type==='text'||e.type==='email'})[0];
  if(!u)throw new Error('User ID box not found');
  A.log('Signing in');put(u,A.user());put(p,A.pass());await sleep(500);
  (await until(function(){return find('Sign in')},'the Sign in button')).click()}
 var apply=await until(function(){return find('Apply dates')},'the dashboard (check user ID and password)');
 var d=document.querySelectorAll('input[type=date]');if(d.length<2)throw new Error('Date boxes not found');
 var n=new Date(),two=function(x){return('0'+x).slice(-2)};
 A.log('Applying dates');put(d[0],'2024-01-01');put(d[1],n.getFullYear()+'-'+two(n.getMonth()+1)+'-'+two(n.getDate()));
 await sleep(500);apply.click();
 await until(function(){return document.body.innerText.indexOf('01/01/2024\u2013')>=0&&find('View matching records')},'the summary');
 await sleep(2000);A.log('Opening records');find('View matching records').click();
 var x=await until(function(){var b=find('Export to Excel');return b&&!b.disabled&&b},'Export to Excel');
 await sleep(3000);A.log('Exporting');want=true;x.click();
 await until(function(){return done},'the Excel file');
}
run().catch(function(e){A.fail(e.message)});
})();
