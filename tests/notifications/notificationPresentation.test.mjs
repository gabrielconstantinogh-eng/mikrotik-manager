import {test} from 'node:test'
import assert from 'node:assert/strict'
import {expiryState,remainingLabel,notificationError,isDefiniteRejection} from '../../src/renderer/src/features/notifications/shared/notificationPresentation.mjs'
test('expiry is exact at boundary and does not invent absent expiry',()=>{
 const at=Date.parse('2026-12-30T03:00:00Z'),end=new Date(at+600000).toISOString()
 assert.deepEqual(expiryState(end,at),{known:true,expired:false,seconds:600})
 assert.equal(remainingLabel(600),'10:00')
 assert.equal(expiryState(end,at+599999).seconds,1)
 assert.equal(expiryState(end,at+600000).expired,true)
 assert.equal(expiryState(null,at).known,false)
})
test('errors never expose server text; ambiguous failures are not definite',()=>{
 assert.equal(isDefiniteRejection({statusCode:429}),true)
 assert.equal(isDefiniteRejection({statusCode:503}),false)
 assert.equal(isDefiniteRejection({code:'request_failed'}),false)
 assert.ok(!notificationError({statusCode:503,message:'secret'}).includes('secret'))
})
