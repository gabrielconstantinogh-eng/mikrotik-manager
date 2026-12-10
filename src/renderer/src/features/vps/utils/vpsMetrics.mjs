export const HISTORY_LIMIT = 120
export const MAX_RATE_INTERVAL_MS = 30000

export function validSnapshot(data) {
  return Boolean(data && typeof data.sampledAt === 'string' &&
    Number.isFinite(Date.parse(data.sampledAt)) &&
    Number.isFinite(data.uptimeSeconds) && data.uptimeSeconds >= 0 &&
    data.cpu && typeof data.cpu === 'object' &&
    data.services && typeof data.services === 'object')
}

export function percent(value, total) {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0 ||
      value < 0 || value > total) return null
  return value / total * 100
}

export function cpuPercent(value) {
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null
}

function counter(value) {
  return typeof value === 'string' && /^\d+$/.test(value) ? BigInt(value) : null
}

export function formatBytes(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value)
  if (!Number.isFinite(value) || value < 0) return '—'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB']
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index++
  }
  return value.toLocaleString('pt-BR', { maximumFractionDigits: index ? 2 : 0 }) + ' ' + units[index]
}

export function formatRate(value) {
  if (!Number.isFinite(value) || value < 0) return '—'
  const units = ['bit/s', 'kbit/s', 'Mbit/s', 'Gbit/s', 'Tbit/s']
  let index = 0
  while (value >= 1000 && index < units.length - 1) {
    value /= 1000
    index++
  }
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' ' + units[index]
}

export function formatUptime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—'
  const minutes = Math.floor(seconds / 60)
  return Math.floor(minutes / 1440) + 'd ' + Math.floor(minutes % 1440 / 60) + 'h ' + minutes % 60 + 'min'
}

export function formatPercent(value) {
  return Number.isFinite(value) ? value.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—'
}

export function formatTime(value) {
  const time = new Date(value)
  return Number.isFinite(time.getTime()) ? time.toLocaleTimeString('pt-BR') : '—'
}

export function getInterfaces(snapshot) {
  return Array.isArray(snapshot?.network) ? snapshot.network.filter((item) =>
    item && typeof item.name === 'string' && item.name !== 'lo') : []
}

function rate(before, after, seconds) {
  const a = counter(before)
  const b = counter(after)
  if (a === null || b === null || b < a) return null
  const value = Number(b - a) * 8 / seconds
  return Number.isFinite(value) ? value : null
}

export function interfaceRates(previous, current) {
  const elapsed = Date.parse(current?.sampledAt) - Date.parse(previous?.sampledAt)
  const old = new Map(getInterfaces(previous).map((item) => [item.name, item]))
  return Object.fromEntries(getInterfaces(current).map((item) => {
    const before = old.get(item.name)
    if (!before || !Number.isFinite(elapsed) || elapsed <= 0 || elapsed > MAX_RATE_INTERVAL_MS) {
      return [item.name, { rx: null, tx: null }]
    }
    return [item.name, {
      rx: rate(before.receivedBytes, item.receivedBytes, elapsed / 1000),
      tx: rate(before.transmittedBytes, item.transmittedBytes, elapsed / 1000)
    }]
  }))
}

// Não repetir pontos vindos do cache; preservar lacunas e limitar memória.
export function appendSample(history, previous, current) {
  if (!validSnapshot(current)) return history
  const time = Date.parse(current.sampledAt)
  const last = history.at(-1)
  if (last && time <= last.time) return history
  const point = {
    time,
    cpu: cpuPercent(current.cpu.usagePercent),
    memory: percent(current.memory?.usedBytes, current.memory?.totalBytes),
    network: interfaceRates(previous, current)
  }
  const gap = last && time - last.time > MAX_RATE_INTERVAL_MS
    ? [{ time: last.time + 5000, cpu: null, memory: null, network: {} }]
    : []
  return [...history, ...gap, point].slice(-HISTORY_LIMIT)
}

export function serviceLabel(service) {
  const state = service?.state
  if (state === 'active') return { label: service.subState === 'waiting' ? 'Agendado' : 'Ativo', tone: 'green' }
  if (state === 'failed') return { label: 'Falha', tone: 'red' }
  if (state === 'inactive') return { label: 'Inativo', tone: 'red' }
  if (state === 'not-found') return { label: 'Não encontrado', tone: 'amber' }
  if (state === 'unconfigured') return { label: 'Não configurado', tone: 'slate' }
  if (state === 'activating' || state === 'deactivating' || state === 'reloading') {
    return { label: 'Em transição', tone: 'amber' }
  }
  return { label: 'Desconhecido', tone: 'slate' }
}
