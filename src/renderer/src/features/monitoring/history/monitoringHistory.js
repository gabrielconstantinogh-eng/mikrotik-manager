export const PERIODS = Object.freeze([
  { id: '1h', label: '1h', hours: 1, resolution: 'raw' },
  { id: '6h', label: '6h', hours: 6, resolution: 'raw' },
  { id: '24h', label: '24h', hours: 24, resolution: '5m' },
  { id: '7d', label: '7d', hours: 168, resolution: '5m' },
  { id: '30d', label: '30d', hours: 720, resolution: '1h' },
  { id: '90d', label: '90d', hours: 2160, resolution: '1h' },
  { id: '365d', label: '365d', hours: 8760, resolution: '1h' }
])

export const METRICS = Object.freeze({
  equipment: [
    { id: 'cpu_load', label: 'CPU', color: '#818cf8', unit: 'percent' },
    { id: 'memory_usage', label: 'Memória RAM', color: '#c084fc', unit: 'percent' },
    { id: 'disk_usage', label: 'Armazenamento', color: '#fbbf24', unit: 'percent' },
    { id: 'uptime', label: 'Uptime', color: '#34d399', unit: 'seconds' }
  ],
  wan: [
    { id: 'rx_rate', label: 'Download', color: '#00d9a5', unit: 'bps' },
    { id: 'tx_rate', label: 'Upload', color: '#818cf8', unit: 'bps' },
    { id: 'probe_latency_avg', label: 'Latência média', color: '#34d399', unit: 'ms' },
    { id: 'probe_packet_loss', label: 'Perda de pacotes', color: '#fbbf24', unit: 'percent' }
  ],
  wireguard: [
    { id: 'wireguard_rx_rate', label: 'Download', color: '#00d9a5', unit: 'bps' },
    { id: 'wireguard_tx_rate', label: 'Upload', color: '#818cf8', unit: 'bps' },
    { id: 'wireguard_handshake_age', label: 'Idade do handshake', color: '#fbbf24', unit: 'seconds' }
  ]
})

export function buildHistoryWindow(periodId, serverTime) {
  const period = PERIODS.find((item) => item.id === periodId)
  const now = Date.parse(serverTime)
  if (!period || !Number.isFinite(now)) return null
  const step = { raw: 1000, '5m': 300000, '1h': 3600000 }[period.resolution]
  const end = Math.floor(now / step) * step
  return {
    resolution: period.resolution,
    from: new Date(end - period.hours * 3600000).toISOString(),
    to: new Date(end).toISOString()
  }
}

export function summarizeHistory(points) {
  if (!points.length) return null
  let min = Infinity, max = -Infinity, sum = 0, count = 0
  for (const point of points) {
    min = Math.min(min, point.min)
    max = Math.max(max, point.max)
    sum += point.sum
    count += point.sample_count
  }
  return count > 0 ? { min, max, mean: sum / count, count } : null
}

// Buckets sem amostras são null. No bruto, lacunas longas são interrompidas.
export function buildChartData(series, intervalSeconds) {
  const rows = series.points.map((point) => ({ ...point, time: Date.parse(point.timestamp) }))
  const from = Date.parse(series.from)
  const to = Date.parse(series.to)
  const step = series.resolution_seconds * 1000
  const missing = (time) => ({ time, value: null, min: null, max: null, sample_count: 0 })
  if (step > 0) {
    const map = new Map(rows.map((point) => [point.time, point]))
    const output = []
    for (let time = from; time < to; time += step) output.push(map.get(time) ?? missing(time))
    return output
  }
  const gap = Math.max(30, Number(intervalSeconds) * 3 || 90) * 1000
  const output = []
  for (const point of rows) {
    const previous = output.at(-1)
    if (previous && point.time - previous.time > gap) {
      output.push(missing(previous.time + (point.time - previous.time) / 2))
    }
    output.push(point)
  }
  return output
}
