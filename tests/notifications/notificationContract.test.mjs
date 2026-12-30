import {test} from 'node:test'
import assert from 'node:assert/strict'
import {operations,publicResult,identifier} from '../../src/main/modules/notifications/notificationContract.mjs'
test('IDs and cursor cannot inject paths or exceed bigint',()=>{
 for(const v of ['0','01','1/../../auth','9223372036854775808',1])assert.throws(()=>identifier(v))
 assert.equal(operations.history('5',{before:'8',limit:10}).path,'/notifications/recipients/5/history?limit=10&before=8')
 assert.throws(()=>operations.recipients({limit:101}))
 assert.throws(()=>operations.recipients({actorUserId:'1'}))
})
test('thirteen explicit operations with fixed methods',()=>{
 assert.equal(Object.keys(operations).length,13)
 assert.equal(operations.grant('1','2').method,'PUT')
 assert.equal(operations.remove('1','2').method,'DELETE')
 assert.throws(()=>operations.state('1','false'))
 assert.throws(()=>operations.enroll({channel:'telegram',destination:'-123'}))
 assert.throws(()=>operations.enroll({channel:'email',destination:'a@example.org',actorUserId:'2'}))
})
test('response projection strips all secrets',()=>{
 const row={id:'1',channel:'email',status:'verified',enabled:false,destination_ciphertext:'secret',challenge:'secret'}
 assert.deepEqual(publicResult('recipients',{items:[row],nextCursor:null}),{items:[{id:'1',channel:'email',status:'verified',enabled:false}],nextCursor:null})
 assert.deepEqual(publicResult('enrollment',{status:'challenge_sent',recipientId:'1',challenge:'secret'}),{status:'challenge_sent',recipientId:'1'})
 assert.throws(()=>publicResult('recipients',{items:[{...row,enabled:'false'}],nextCursor:null}))
})
test('preferences refuse empty digest and injected fields',()=>{
 const v={urgentEnabled:true,digestEnabled:true,sendEmpty:false,localTime:'18:00',timezone:'UTC'}
 assert.deepEqual(operations.updatePreferences('1',v).body,v)
 assert.throws(()=>operations.updatePreferences('1',{...v,sendEmpty:true}))
 assert.throws(()=>operations.updatePreferences('1',{...v,timezone:'invalid'}))
})

test('preferences projection fails closed on unexpected empty digest',()=>{
 const row={urgent_enabled:true,digest_enabled:true,send_empty:false,local_time:'18:00',timezone:'UTC'}
 assert.equal(publicResult('preferences',row).send_empty,false)
 assert.throws(()=>publicResult('preferences',{...row,send_empty:true}))
 assert.throws(()=>publicResult('preferences',{...row,send_empty:undefined}))
})
