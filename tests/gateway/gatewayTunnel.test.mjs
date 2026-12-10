import { test } from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import WebSocket, { WebSocketServer } from 'ws'
import { gatewayStreamUrl, createLoopbackTunnel } from '../../src/main/modules/gateway/gatewayTunnel.mjs'

const environment = { name: 'lab', baseUrl: 'http://127.0.0.1:13001' }
const token = () => ({ accessToken: 'a.b.c', ticket: randomBytes(32).toString('base64url'),
  expiresAt: new Date(Date.now()+60000).toISOString() })

async function waitFor(fn) {
  const end = Date.now()+3000
  while (Date.now()<end) {
    if (fn()) return
    await delay(10)
  }
  assert.fail('timeout')
}

async function fixture(t, respond, options = {}) {
  const server = new WebSocketServer({ host:'127.0.0.1', port:0, perMessageDeflate:false,
    maxPayload:65536 })
  await once(server,'listening')
  const peers = new Set(), locals = new Set(), requests = []
  let acquisitions = 0
  server.on('connection',(ws,req)=>{
    peers.add(ws)
    requests.push(req)
    ws.on('error',()=>{})
    ws.once('close',()=>peers.delete(ws))
    respond(ws)
  })
  const credentials = token()
  let tunnel
  t.after(async()=>{
    tunnel?.close()
    for (const s of locals) s.destroy()
    for (const ws of peers) ws.terminate()
    await new Promise(resolve=>server.close(resolve))
  })
  tunnel = await createLoopbackTunnel({
    environment, acceptMs:1000, setupMs:2000,
    acquire:async()=>{acquisitions++;return credentials},
    connectWebSocket:(url,protocol,config)=>{
      assert.equal(url,'ws://127.0.0.1:13001/gateway/stream')
      assert.equal(protocol,'mkm-gateway-v1')
      assert.equal(config.rejectUnauthorized,true)
      assert.equal(config.followRedirects,false)
      return new WebSocket('ws://127.0.0.1:'+server.address().port+'/gateway/stream',protocol,config)
    },
    ...options
  })
  async function local() {
    const s=net.connect(tunnel.port,tunnel.host)
    locals.add(s)
    s.on('error',()=>{})
    s.once('close',()=>locals.delete(s))
    await once(s,'connect')
    return s
  }
  return {tunnel,local,requests,peers,credentials,acquisitions:()=>acquisitions}
}

test('gateway endpoint derives only from selected API environment; production uses WSS',()=>{
  assert.equal(gatewayStreamUrl(environment),'ws://127.0.0.1:13001/gateway/stream')
  assert.equal(gatewayStreamUrl({name:'production',baseUrl:'https://example.test'}),
    'wss://example.test/gateway/stream')
  for(const bad of [
    {name:'production',baseUrl:'http://example.test'},
    {name:'lab',baseUrl:'http://127.0.0.1:13002'},
    {name:'lab',baseUrl:'http://example.test:13001'},
    {name:'production',baseUrl:'https://user:pass@example.test'},
    {name:'production',baseUrl:'https://example.test/?ticket=x'},
    {name:'unknown',baseUrl:'https://example.test'}
  ]) assert.throws(()=>gatewayStreamUrl(bad))
})

test('loopback tunnel acquires one ticket, waits for READY and preserves binary stream',async t=>{
  const received=[]
  const f=await fixture(t,ws=>{
    setTimeout(()=>{
      if(ws.readyState===WebSocket.OPEN) ws.send('READY')
    },50)
    ws.on('message',(data,binary)=>{
      assert.equal(binary,true)
      assert.ok(data.length<=65536)
      received.push(data)
      ws.send(data,{binary:true})
    })
  })
  assert.equal(f.tunnel.host,'127.0.0.1')
  assert.equal(f.acquisitions(),0)
  const s=await f.local()
  const output=[]
  s.on('data',data=>output.push(data))
  const payload=randomBytes(150000)
  s.write(payload)
  await waitFor(()=>Buffer.concat(output).length===payload.length)
  assert.deepEqual(Buffer.concat(output),payload)
  assert.deepEqual(Buffer.concat(received),payload)
  assert.equal(f.acquisitions(),1)
  assert.equal(f.requests[0].headers.authorization,'Bearer '+f.credentials.accessToken)
  assert.equal(f.requests[0].headers['x-mkm-gateway-ticket'],f.credentials.ticket)
  assert.equal(f.requests[0].url,'/gateway/stream')
  assert.equal(f.requests[0].headers.origin,undefined)
  const extra=net.connect(f.tunnel.port,'127.0.0.1')
  extra.on('error',()=>{})
  await new Promise(resolve=>extra.once('close',resolve))
  assert.equal(f.acquisitions(),1)
  s.destroy()
  assert.equal(await f.tunnel.closed,'closed')
  await waitFor(()=>f.peers.size===0)
})

test('tunnel closes on binary before READY, unexpected text and oversized frames',async t=>{
  for(const respond of [
    ws=>ws.send(Buffer.from([1])),
    ws=>{ws.send('READY');ws.send('not binary')},
    ws=>{ws.send('READY');ws.send(Buffer.alloc(65537))}
  ]){
    const f=await fixture(t,respond)
    await f.local()
    assert.equal(await f.tunnel.closed,'transport_error')
    await waitFor(()=>f.peers.size===0)
  }
})

test('unused local listener expires without creating a ticket',async t=>{
  const f=await fixture(t,()=>assert.fail('unexpected WebSocket'),{acceptMs:50})
  assert.equal(await f.tunnel.closed,'accept_timeout')
  assert.equal(f.acquisitions(),0)
})

test('cancel during credential acquisition aborts without dialing or retrying',async t=>{
  const controller=new AbortController()
  let began=false,aborted=false
  const f=await fixture(t,()=>assert.fail('unexpected WebSocket'),{
    signal:controller.signal,
    acquire:({signal})=>new Promise(resolve=>{
      began=true
      signal.addEventListener('abort',()=>{aborted=true;resolve(token())},{once:true})
    })
  })
  await f.local()
  await waitFor(()=>began)
  controller.abort()
  assert.equal(await f.tunnel.closed,'cancelled')
  assert.equal(aborted,true)
  assert.equal(f.requests.length,0)
})

test('expired ticket and broker disconnect fail closed',async t=>{
  const expired=await fixture(t,()=>assert.fail('unexpected WebSocket'),{
    acquire:async()=>({...token(),expiresAt:new Date(0).toISOString()})
  })
  await expired.local()
  assert.equal(await expired.tunnel.closed,'transport_error')
  assert.equal(expired.requests.length,0)
  const f=await fixture(t,ws=>{ws.send('READY');ws.close()})
  await f.local()
  assert.equal(await f.tunnel.closed,'closed')
})

test('setup timeout closes an unresponsive gateway',async t=>{
  const f=await fixture(t,()=>{}, {setupMs:150})
  await f.local()
  assert.equal(await f.tunnel.closed,'setup_timeout')
  await waitFor(()=>f.peers.size===0)
})
