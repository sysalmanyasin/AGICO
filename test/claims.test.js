import test from 'node:test';
import assert from 'node:assert/strict';
import {STATUSES,join,filterClaims,stageTotals,totals,share,fromPortal} from '../claims.js';

const raw=[
  {claim_no:'A1',branch_id:1,claim_date:'2026-12-30',amount:'100',patient_name:'SAMINA'},
  {claim_no:'A2',branch_id:1,claim_date:'2026-11-05',amount:'200',patient_name:null,folio:'F-9'},
  {claim_no:'A3',branch_id:6,claim_date:'2026-12-01',amount:null},
  {claim_no:'A4',branch_id:6,claim_date:'2026-12-02',amount:'50'},
];
const all=join(raw,[{claim_no:'A2',portal_status:'CHEQUE GENERATED',paid_amount:'200'},{claim_no:'A3',portal_status:'REJECTED'},{claim_no:'A4',portal_status:'ON HOLD'}]);
const ids=f=>filterClaims(all,f).map(c=>c.claim_no).sort();

test('join sets stage and sorts newest first',()=>{
  assert.deepEqual(all.map(c=>c.claim_no),['A1','A4','A3','A2']);
  assert.equal(all[0].stage,'Not checked');
});
test('filters combine',()=>{
  assert.deepEqual(ids({}),['A1','A2','A3','A4']);
  assert.deepEqual(ids({branch:6,month:'2026-12',stage:'REJECTED'}),['A3']);
  assert.deepEqual(ids({q:'f-9'}),['A2']);
  assert.deepEqual(ids({q:'null'}),[]);
  assert.deepEqual(ids({from:'2026-12-01',to:'2026-12-02'}),['A3','A4']);
});
test('blank amount limit is no limit, zero is a limit',()=>{
  assert.equal(ids({min:'',max:''}).length,4);
  assert.deepEqual(ids({max:'0'}),['A3']);
  assert.deepEqual(ids({min:'100',max:'200'}),['A1','A2']);
});
test('every known status is listed, unknown ones are added',()=>{
  const s=stageTotals(all);
  assert.deepEqual(s.map(x=>x.stage),[...STATUSES,'ON HOLD']);
  assert.deepEqual(s.find(x=>x.stage==='Pending bill'),{stage:'Pending bill',count:0,amount:0});
});
test('totals',()=>{
  assert.deepEqual(totals(all),{count:4,amount:350,paid:200,rejected:0,unpaid:150});
});
test('share of money is a percentage with a visible minimum',()=>{
  assert.equal(share(0,0),0);
  assert.equal(share(0,100),0);
  assert.equal(share(50,200),25);
  assert.equal(share(1,1000000),2);
});
const row=(no,more)=>({'GOP / CLAIM NO':no,'CHQ AMT':null,'CHQ NO':null,STATUS:null,...more});
test('portal file: payment, reversal and new cheque become one payment',()=>{
  const[r]=fromPortal([row('100000HI000001',{'CHQ AMT':500,'CHQ NO':11}),row('100000HI000001',{'CHQ AMT':-500,'CHQ NO':11}),row('100000HI000001',{'CHQ AMT':500,'CHQ NO':12}),row('junk')]);
  assert.equal(r.paid_amount,500);
  assert.equal(r.cheque_no,'12');
  assert.equal(r.portal_status,'CHEQUE GENERATED');
});
test('portal file: status without money',()=>{
  const got=fromPortal([row('100000HI000002',{STATUS:'Knock-off'}),row('100000HI000003',{BUNCH_NO:7}),row('100000HI000004')]).map(r=>r.portal_status);
  assert.deepEqual(got,['KNOCK-OFF','UNDER PROCESS','Pending bill']);
});
test('payments are counted; knock-off and rejected are not waiting',()=>{
  const a=join([{claim_no:'K',claim_date:'2026-12-01',amount:'100'},{claim_no:'P',claim_date:'2026-12-01',amount:'300'}],[{claim_no:'K',portal_status:'KNOCK-OFF'},{claim_no:'P',portal_status:'CHEQUE GENERATED',paid_amount:'250',cheque_no:'C77'}]);
  assert.deepEqual(totals(a),{count:2,amount:400,paid:250,rejected:0,unpaid:0});
  assert.equal(filterClaims(a,{q:'c77'}).length,1);
});
