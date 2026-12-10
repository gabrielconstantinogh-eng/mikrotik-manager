import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSessionGate} from '../../src/main/modules/auth/sessionGate.mjs'

function deferred() {
  let resolve
  const promise=new Promise(r=>{resolve=r})
  return {promise,resolve}
}

test('logout waits for in-flight rotation, rejects old callers and clears rotated session',async()=>{
  const gate=createSessionGate()
  const started=deferred(),finish=deferred()
  let store='old',revoked
  const epoch=gate.current()
  const refresh=gate.run(epoch,async()=>{
    started.resolve()
    await finish.promise
    store='rotated'
    return store
  })
  const stale=assert.rejects(refresh,/Sessão substituída/)
  await started.promise
  const logout=gate.replace(async()=>{revoked=store;store=null})
  await assert.rejects(gate.run(gate.current(),async()=>store))
  finish.resolve()
  await stale
  await logout
  assert.equal(revoked,'rotated')
  assert.equal(await gate.run(gate.current(),async()=>store),null)
  await assert.rejects(gate.run(epoch,async()=>assert.fail('old request retried')))
})

test('queued work from previous identity cannot run under a new login',async()=>{
  const gate=createSessionGate()
  const started=deferred(),finish=deferred()
  const epoch=gate.current()
  const running=gate.run(epoch,async()=>{started.resolve();await finish.promise})
  const r=assert.rejects(running)
  await started.promise
  const queued=gate.run(epoch,async()=>assert.fail('old work ran'))
  const q=assert.rejects(queued)
  const login=gate.replace(async()=>({user:'new'}))
  finish.resolve()
  await Promise.all([r,q])
  assert.deepEqual(await login,{user:'new'})
  assert.throws(()=>gate.check(epoch))
})

test('failed identity transition does not wedge the serialized queue',async()=>{
  const gate=createSessionGate()
  await assert.rejects(gate.replace(async()=>{throw Error('network')}))
  assert.equal(await gate.run(gate.current(),async()=>42),42)
})
