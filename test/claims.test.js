import test from 'node:test';
import assert from 'node:assert/strict';
import {STATUSES,join,filterClaims,stageTotals,totals,share} from '../claims.js';

const raw=[
  {claim_no:'A1',branch_id:1,claim_date:'2026-12-30',amount:'100',patient_name:'SAMINA'},
  {claim_no:'A2',branch_id:1,claim_date:'2026-11-05',amount:'200',patient_name:null,folio:'F-9'},
  {claim_no:'A3',branch_id:6,claim_date:'2026-12-01',amount:null},
  {claim_no:'A4',branch_id:6,claim_date:'2026-12-02',amount:'50'},
];
const all=join(raw,[{claim_no:'A2',portal_status:'CHEQUE GENERATED'},{claim_no:'A3',portal_status:'REJECTED'},{claim_no:'A4',portal_status:'ON HOLD'}]);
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
