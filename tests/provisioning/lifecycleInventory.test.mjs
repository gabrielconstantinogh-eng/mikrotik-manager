import test from 'node:test'
import assert from 'node:assert/strict'
import {equipmentState,inventoryRows} from '../../src/renderer/src/features/equipments/services/equipmentLifecycle.mjs'
import {describeProvisioning} from '../../src/renderer/src/features/provisioning/components/provisioningState.mjs'
test('operational inventory excludes archived and isolating, history filter restores them',()=>{
 const rows=[{id:'1',name:'old',lifecycleStatus:'archived'},{id:'2',name:'new',lifecycleStatus:'managed'},{id:'3',name:'pending',lifecycleStatus:'isolating'},{id:'4',name:'legacy',lifecycleStatus:'legacy'}]
 assert.deepEqual(inventoryRows(rows,'',false).map(x=>x.id),['2','4']);assert.equal(inventoryRows(rows,'old',true)[0].id,'1');assert.equal(inventoryRows(rows,'old',false).length,0)
})
test('old API managed response is not classified operational without lifecycle status',()=>{assert.equal(equipmentState({transport:'isolated'}).inactive,true);assert.equal(equipmentState({}).inactive,false)})
test('isolation is not final; retired takes precedence over active receipt',()=>{assert.equal(describeProvisioning({state:'key_received'},{status:'isolating',desired_state:'absent'}).pending,true);assert.equal(describeProvisioning({state:'retired'},{status:'active'}).state,'retired')})
