import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseLifecycleBatch, lifecyclePresentation, filterReservations } from '../../src/renderer/src/features/provisioning/components/lifecyclePresentation.mjs'
const active = {id:'4',name:'LAB-FINAL',address:'10.10.0.4',state:'key_received',detail:{status:'active',equipment_id:'3'}}
const retired = {id:'3',name:'LAB-FINAL',address:'10.10.0.4',state:'retired',detail:{status:'retired',equipment_id:null}}
const entry = (row,status,extra={})=>({...row,lifecycle:{job:{status,...extra},checkedAt:1000,enrollment:'ssh_enrolled'}})
test('pending wins over active and retired receipt; no cleanup before confirmation',()=>{
 for(const row of [active,retired]){const v=lifecyclePresentation(entry(row,'isolating'),1001);assert.equal(v.inFlight,true);assert.equal(v.group,'pending');assert.equal(v.canCleanup,false);assert.equal(v.canPurge,false);assert.equal(v.canDecommission,false);assert.equal(v.enrollment,null)}
})
test('terminal job wins over earlier isolating receipt',()=>{
 const row={...active,detail:{status:'isolating',desired_state:'absent'}}
 for(const status of ['archived','purged']){const v=lifecyclePresentation(entry(row,status,{address_released:true}),1001);assert.equal(v.group,'history');assert.equal(v.inFlight,false);assert.equal(v.canCleanup,true);assert.equal(v.canPurge,status==='archived')}
})
test('abandoned receipt allows only cleanup, legacy archived receipt permits purge',()=>{
 const row=entry(retired,'not_requested');assert.equal(lifecyclePresentation(row,1001).canCleanup,true);assert.equal(lifecyclePresentation(row,1001).canPurge,false)
 assert.equal(lifecyclePresentation({...row,detail:{...retired.detail,equipment_id:'7'}},1001).canPurge,true)
})
test('unknown or stale states never authorize mutations or claim enrollment',()=>{
 for(const row of [active,entry(active,'not_requested')]){const v=lifecyclePresentation(row,92000);assert.equal(v.canDecommission,false);assert.equal(v.enrollment,null)}
 assert.equal(lifecyclePresentation(entry(active,'not_requested'),1001).canDecommission,true)
 assert.equal(lifecyclePresentation(entry(active,'not_requested'),1001).enrollment,'ssh_enrolled')
})
test('bounded round robin prioritizes explicit refresh without starving older rows',()=>{
 const rows=[active,retired,{...retired,id:'2'},{...active,id:'1'}];const cache=new Map([['4',{checkedAt:10}],['3',{checkedAt:30}],['2',{checkedAt:20}],['1',{checkedAt:40}]])
 assert.deepEqual(chooseLifecycleBatch(rows,cache).map(r=>r.id),['4','2']);assert.deepEqual(chooseLifecycleBatch(rows,cache,'1').map(r=>r.id),['1','4']);assert.equal(chooseLifecycleBatch([{id:'9',state:'reserved'}],cache).length,0)
})
test('filter uses reservation identity, not IP uniqueness',()=>{
 assert.deepEqual(filterReservations([active,retired],'active','10.10.0.4').map(r=>r.id),['4']);assert.deepEqual(filterReservations([active,retired],'history','LAB-FINAL').map(r=>r.id),['3'])
})
