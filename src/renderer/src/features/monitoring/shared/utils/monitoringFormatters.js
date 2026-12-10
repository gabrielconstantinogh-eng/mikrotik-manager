function parseCounter(value) {
    if (
      typeof value !== 'string' ||
      !/^\d{1,20}$/.test(value)
    ) {
      return null
    }
  
    return BigInt(value)
  }
  
  export function formatCounter(value) {
    const counter = parseCounter(value)
  
    return counter === null
      ? '—'
      : counter.toLocaleString('pt-BR')
  }
  
  export function formatByteCounter(value) {
    const counter = parseCounter(value)
  
    if (counter === null) return '—'
  
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB']
  
    let divisor = 1n
    let unit = 0
  
    while (
      counter >= divisor * 1024n &&
      unit < units.length - 1
    ) {
      divisor *= 1024n
      unit++
    }
  
    const scaled = (counter * 100n + divisor / 2n) / divisor
  
    const integer = scaled / 100n
    const fraction = (scaled % 100n)
      .toString()
      .padStart(2, '0')
      .replace(/0+$/, '')
  
    const formatted = integer.toLocaleString('pt-BR')
  
    return `${formatted}${fraction ? `,${fraction}` : ''} ${units[unit]}`
  }
  
  export function formatMonitoringDate(value) {
    if (!value) return 'Sem registro'
  
    const date = new Date(value)
  
    return Number.isNaN(date.getTime())
      ? 'Sem registro'
      : date.toLocaleString('pt-BR')
  }
  
  export const INTERFACE_CLASSIFICATIONS = Object.freeze({
    unclassified: 'Não classificada',
    wan_primary: 'WAN principal',
    wan_secondary: 'WAN secundária',
    lan: 'LAN',
    vlan: 'VLAN',
    wireguard: 'WireGuard',
    other: 'Outra'
  })

export function formatBitRate(value) {
  if (!Number.isFinite(value) || value < 0) {
    return '—'
  }

  const units = ['bps', 'Kbps', 'Mbps', 'Gbps', 'Tbps']

  let rate = value
  let unit = 0

  while (rate >= 1000 && unit < units.length - 1) {
    rate /= 1000
    unit++
  }

  return `${rate.toLocaleString('pt-BR', {
    maximumFractionDigits: 2
  })} ${units[unit]}`
}


export function formatDuration(value) {
  let seconds

  if (
    typeof value === 'string' &&
    /^\d{1,20}$/.test(value)
  ) {
    seconds = BigInt(value)
  } else if (
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    seconds = BigInt(value)
  } else {
    return '—'
  }

  const days = seconds / 86400n
  const hours = (seconds % 86400n) / 3600n
  const minutes = (seconds % 3600n) / 60n
  const remainingSeconds = seconds % 60n

  return [
    days > 0n ? `${days}d` : '',
    hours > 0n ? `${hours}h` : '',
    minutes > 0n ? `${minutes}min` : '',
    remainingSeconds > 0n || seconds === 0n
      ? `${remainingSeconds}s`
      : ''
  ].filter(Boolean).join(' ')
}

export function formatEndpoint(address, port) {
  if (
    typeof address !== 'string' ||
    !address.trim()
  ) {
    return '—'
  }

  const host = address.trim()

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    return host
  }

  const formattedHost =
    host.includes(':') && !host.startsWith('[')
      ? `[${host}]`
      : host

  return `${formattedHost}:${port}`
}
