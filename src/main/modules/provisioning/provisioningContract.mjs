export function reservationId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) throw new Error('Reserva inválida.')
  return value
}
export function newReservation(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some(k => !['name', 'description'].includes(k))) throw new Error('Dados inválidos.')
  const {name, description = ''} = data
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 150 || /[\x00-\x1f\x7f]/.test(name) || typeof description !== 'string' || description.length > 2000 || description.includes('\x00')) throw new Error('Nome ou descrição inválidos.')
  return {name: name.trim(), description}
}
export function pageOffset(value) {
  if (!Number.isInteger(value) || value < 0 || value > 10000) throw new Error('Página inválida.')
  return value
}
export function publicReservation(row) {
  if (!row || typeof row !== 'object') throw new Error('Resposta inválida.')
  reservationId(row.id)
  const fields = ['id','name','description','address','state','status','token_expires_at','created_at','updated_at','cancelled_at','key_received_at','desired_state','observed_state','expires_at','proven_at','aborted_at','reported_at','equipment_id','activated_at']
  return Object.fromEntries(fields.filter(k => Object.hasOwn(row,k)).map(k => [k,row[k]]))
}

// Per-process sliding window, below the API's 30/minute per-operator limit.
// Other simultaneous clients may still hit the server limit; do not retry in a tight loop.
export function createReadBudget(max, now=Date.now) {
  const times=[]
  return ()=>{
    const t=now()
    while(times.length && t-times[0]>=60000)times.shift()
    if(times.length>=max)throw new Error('Limite local de consultas; aguarde a próxima atualização.')
    times.push(t)
  }
}
