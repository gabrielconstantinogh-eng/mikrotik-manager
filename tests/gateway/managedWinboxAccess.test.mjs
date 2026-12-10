import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createManagedWinboxAccess} from '../../src/main/modules/gateway/managedWinboxAccess.mjs'

function fixture() {
  const owner=new EventEmitter()
  owner.id=1;owner.isDestroyed=()=>false
  const sent=[],calls=[]
  owner.send=(...args)=>sent.push(args)
  const event={sender:owner,senderFrame:{parent:null,url:'http://localhost:5173/#/connections'}}
  let enabled=true
  const access=createManagedWinboxAccess({
    enabled:()=>enabled,
    async launch(id,signal,onClose) {
      calls.push({id,signal,onClose})
      return {sessionId:'fixture',close:()=>onClose({sessionId:'fixture',reason:'cancelled'})}
    }
  })
  access.registerWindow(owner,'http://localhost:5173/')
  return {owner,event,access,sent,calls,disable:()=>{enabled=false}}
}

test('lab WinBox rejects unauthorized, foreign frames, wrong equipment and disabled flag',async()=>{
  const f=fixture()
  await assert.rejects(f.access.open(f.event,'3'))
  f.access.authorization(f.event)({id:'1'})
  for(const id of ['4',3,'03'])await assert.rejects(f.access.open(f.event,id))
  for(const senderFrame of [{parent:{},url:f.event.senderFrame.url},{parent:null,url:'https://external.invalid/'}]){
    await assert.rejects(f.access.open({...f.event,senderFrame},'3'))
  }
  f.disable()
  await assert.rejects(f.access.open(f.event,'3'))
  assert.equal(f.calls.length,0)
})

test('lab WinBox allows one launch and revokes it on navigation or logout',async()=>{
  const f=fixture()
  f.access.authorization(f.event)({id:'1'})
  assert.deepEqual(await f.access.open(f.event,'3'),{success:true,sessionId:'fixture'})
  await assert.rejects(f.access.open(f.event,'3'))
  f.owner.emit('did-start-navigation',{isMainFrame:true,isSameDocument:true})
  assert.equal(f.calls[0].signal.aborted,false)
  f.owner.emit('did-start-navigation',{isMainFrame:true,isSameDocument:false})
  assert.equal(f.calls[0].signal.aborted,true)
  await assert.rejects(f.access.open(f.event,'3'))
  f.access.authorization(f.event)({id:'1'})
  await f.access.open(f.event,'3')
  f.access.revokeAll()
  assert.equal(f.calls[1].signal.aborted,true)
})

test('logout invalidates pending login authorization and closes late launch',async()=>{
  const f=fixture()
  const stale=f.access.authorization(f.event)
  f.access.revokeAll()
  stale({id:'1'})
  await assert.rejects(f.access.open(f.event,'3'))
  f.access.authorization(f.event)({id:'1'})
  const pending=f.access.open(f.event,'3')
  f.access.revokeAll()
  await assert.rejects(pending)
  assert.equal(f.calls[0].signal.aborted,true)
  assert.deepEqual(f.sent,[])
})

test('WinBox capability is read-only and authenticated; stale guards are revoked on logout',()=>{
  const f=fixture()
  assert.throws(()=>f.access.available(f.event))
  f.access.authorization(f.event)({id:'1'})
  assert.equal(f.access.available(f.event),true)
  assert.equal(f.calls.length,0)
  const guard=f.access.requireAuthorization(f.event)
  assert.doesNotThrow(guard)
  f.disable()
  assert.equal(f.access.available(f.event),false)
  f.access.revokeAll()
  assert.throws(guard)
  f.access.authorization(f.event)({id:'1'})
  assert.throws(guard)
  assert.throws(()=>f.access.available({...f.event,senderFrame:{parent:{},url:f.event.senderFrame.url}}))
})
