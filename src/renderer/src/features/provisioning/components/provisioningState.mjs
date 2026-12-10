const statuses = {
  reserved: ['Aguardando importação',0], claimed: ['Chave recebida — aguardando peer',0], key_received: ['Chave recebida — aguardando peer',0],
  peer_installed: ['Peer instalado',1], tunnel_proven: ['Túnel comprovado',2],
  csr_pending: ['Aguardando emissão do certificado',2], certificate_ready: ['Certificado emitido',3],
  rest_reported: ['REST informado — pronto para verificar',4], active: ['Ativado',5],
  expired: ['Expirado',-1], cancelled: ['Cancelado',-1], aborted: ['Abortado',-1],
  csr_rejected: ['CSR rejeitada',-1], retired: ['Desprovisionado',-1], isolating: ['Isolamento solicitado',-1],
  peer_issue: ['Peer exige revisão',-1], unknown: ['Estado indisponível',-1]
}
const terminal = new Set(['active','expired','cancelled','aborted','csr_rejected','retired'])
export function describeProvisioning(row, detail) {
  let state = detail?.status ?? (row.state === 'reserved' ? 'reserved' : 'unknown')
  if (row.state === 'retired' || detail?.state === 'retired') state = 'retired'
  else if (detail?.desired_state === 'absent' && ['active','isolating'].includes(state)) state = 'isolating'
  else if (row.status === 'cancelled' || row.state === 'cancelled') state = 'cancelled'
  else if (row.status === 'expired' && row.state === 'reserved') state = 'expired'
  else if (detail?.desired_state === 'absent') state = 'aborted'
  else if (state !== 'active' && ['conflict','blocked','error'].includes(detail?.observed_state)) state = 'peer_issue'
  if (!Object.hasOwn(statuses,state)) state = 'unknown'
  const [label,step] = statuses[state]
  return {state,label,step,canActivate:state === 'rest_reported' && detail?.desired_state === 'present' && detail?.observed_state === 'installed',pending:!terminal.has(state)}
}
// A terminal receipt is refreshed explicitly; pending and unread states rotate oldest first.
export function chooseStatusBatch(rows, cache, max = 2) {
  return rows.filter(row => {
    if (row.state === 'cancelled' || (row.state === 'reserved' && row.status === 'expired')) return false
    const entry=cache.get(row.id)
    // Read retired receipts once to distinguish an abandoned reservation from archived inventory.
    if (row.state === 'retired') return !entry?.detail || entry.version !== row.updated_at
    return !entry || entry.version !== row.updated_at || describeProvisioning(row,entry.detail).pending
  }).sort((a,b)=>(cache.get(a.id)?.checkedAt ?? -Infinity)-(cache.get(b.id)?.checkedAt ?? -Infinity)).slice(0,max)
}
export function mergeDetails(rows,cache) {
  return rows.map(row=>{
    const entry=cache.get(row.id)
    return {...row,detail:entry?.version===row.updated_at?entry?.detail??null:null,checkedAt:entry?.version===row.updated_at?entry?.checkedAt??null:null}
  })
}
