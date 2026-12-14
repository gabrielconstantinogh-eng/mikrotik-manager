// Per-window authorization for the physical WinBox lab. No Electron
// dependency so navigation, logout and pending launches can be tested.
function withoutHash(url) {
  try { const parsed = new URL(url); parsed.hash = ''; return parsed.href } catch { return null }
}

export function createManagedWinboxAccess({ launch, enabled, eligible = id => id === '3' } = {}) {
  if (typeof launch !== 'function' || typeof enabled !== 'function' || typeof eligible !== 'function') throw new Error('GATEWAY_ACCESS_CONFIG')
  const windows = new Map()
  function trusted(event) {
    const owner = event?.sender
    const state = windows.get(owner?.id)
    const frame = event?.senderFrame
    if (!state || state.owner !== owner || owner.isDestroyed() || !frame ||
        frame.parent !== null || withoutHash(frame.url) !== state.url) {
      throw new Error('Origem do WinBox não autorizada.')
    }
    return state
  }
  function revoke(state) {
    state.allowed = false
    state.epoch++
    for (const entry of [...state.entries]) entry.controller.abort()
    state.entries.clear()
  }
  function registerWindow(owner, url) {
    if (windows.has(owner.id) || !withoutHash(url)) throw new Error('GATEWAY_WINDOW_CONFIG')
    const state = {owner, url:withoutHash(url), allowed:false, epoch:0, entries:new Set()}
    const ownerId=owner.id
    windows.set(ownerId,state)
    owner.on('did-start-navigation',(event,_url,isInPlace,isMainFrame)=>{
      if ((event.isMainFrame??isMainFrame) && !(event.isSameDocument??isInPlace)) revoke(state)
    })
    owner.on('render-process-gone',()=>revoke(state))
    owner.once('destroyed',()=>{revoke(state);windows.delete(ownerId)})
  }
  function authorization(event) {
    const state=trusted(event)
    const epoch=state.epoch
    return user=>{
      if (state.epoch!==epoch || state.owner.isDestroyed()) return
      if (!user) revoke(state)
      else state.allowed=true
    }
  }
  async function open(event,equipmentId) {
    const state=trusted(event)
    // Lab retains its fixed scope; primary delegates equipment authorization to API.
    if (!enabled() || !state.allowed || typeof equipmentId !== 'string' || !/^[1-9][0-9]{0,18}$/.test(equipmentId) || BigInt(equipmentId)>9223372036854775807n || !eligible(equipmentId) || state.entries.size!==0) {
      throw new Error('Acesso WinBox gerenciado não autorizado.')
    }
    const epoch=state.epoch
    const controller=new AbortController()
    const entry={controller}
    state.entries.add(entry)
    let session
    try {
      session=await launch(equipmentId,controller.signal,({sessionId,reason})=>{
        state.entries.delete(entry)
        if (!state.owner.isDestroyed() && state.epoch===epoch) {
          state.owner.send('winbox:closed',{sessionId,reason})
        }
      })
      if (controller.signal.aborted || state.epoch!==epoch ||
          !state.entries.has(entry) || trusted(event)!==state) {
        session.close()
        throw new Error('Sessão encerrada.')
      }
      return {success:true,sessionId:session.sessionId}
    } catch {
      controller.abort()
      session?.close()
      state.entries.delete(entry)
      throw new Error('Não foi possível abrir o WinBox gerenciado.')
    }
  }
  function requireAuthorization(event) {
    const state=trusted(event)
    const epoch=state.epoch
    const check=()=>{
      if (trusted(event)!==state || !state.allowed || state.epoch!==epoch) throw new Error('Sessão WinBox não autorizada.')
    }
    check()
    return check
  }
  function available(event) {
    requireAuthorization(event)
    return enabled() === true
  }
  return {registerWindow,authorization,open,available,requireAuthorization,revokeAll(){
    for(const state of windows.values()) revoke(state)
  }}
}
