// A closed command vocabulary. No evaluation, shell parsing or arbitrary IPC.
import { formatBytes, formatUptime, formatPercent, percent } from '../../vps/utils/vpsMetrics.mjs'
import { unwrapVpsStatus } from '../../vps/services/vpsStatusResponse.mjs'
import { formatDuration } from '../../monitoring/shared/utils/monitoringFormatters.js'

export const COMMANDS = Object.freeze({
  help: 'Listar comandos',
  devices: 'Listar equipamentos e estados — devices [página]',
  status: 'Resumo geral do monitoramento',
  info: 'Dados e recursos do equipamento — info <id>',
  ping: 'Abrir ping local contínuo — ping <id>',
  trace: 'Abrir traceroute local — trace <id>',
  tcp: 'Abrir teste TCP local — tcp <id> <porta>',
  ssh: 'Abrir SSH interativo — ssh <id> [porta]',
  winbox: 'Abrir WinBox pelo fluxo existente — winbox <id>',
  links: 'Listar WANs — links <id> [página]',
  wireguard: 'Listar peers — wireguard <id> [página]',
  incidents: 'Listar incidentes — incidents [id] [open|resolved|all] [página]',
  vps: 'Recursos e serviços da VPS (acesso autorizado)',
  clear: 'Limpar a saída',
  exit: 'Encerrar esta aba'
})
const LIMIT = 50
const ID_MAX = 9223372036854775807n

export function parseCommand(input) {
  if (typeof input !== 'string' || input.length > 256 || /[\x00-\x1f\x7f-\x9f]/.test(input)) throw new Error('Comando inválido.')
  const words = input.trim().split(/ +/)
  if (words[0]?.toLowerCase() === 'mkm') words.shift()
  const name = (words.shift() || '').toLowerCase()
  if (!name) return null
  if (!Object.hasOwn(COMMANDS, name)) throw new Error('Comando desconhecido. Digite help.')
  const counts = { help:[0,0], devices:[0,1], status:[0,0], info:[1,1], ping:[1,1], trace:[1,1], tcp:[2,2], ssh:[1,2], winbox:[1,1], links:[1,2], wireguard:[1,2], incidents:[0,3], vps:[0,0], clear:[0,0], exit:[0,0] }
  const [min,max] = counts[name]
  if (words.length < min || words.length > max) throw new Error('Uso: ' + COMMANDS[name] + '. Execute um comando por vez.')
  return { name, args: words }
}

function id(value) {
  if (!/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > ID_MAX) throw new Error('ID inválido. Consulte devices.')
  return value
}
function port(value) {
  if (!/^\d{1,5}$/.test(value) || Number(value) < 1 || Number(value) > 65535) throw new Error('Porta inválida (1–65535).')
  return Number(value)
}
function page(value = '1') {
  if (!/^[1-9]\d{0,2}$/.test(value) || Number(value) > 201) throw new Error('Página inválida (1–201).')
  return { limit: LIMIT, offset: (Number(value) - 1) * LIMIT }
}
// Allow only scalar display values and remove terminal/control/bidi characters.
export function cell(value) {
  if (value == null || !['number','string','boolean','bigint'].includes(typeof value)) return '—'
  return String(value).replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,160)
}
function line(label, value) { return label + ': ' + cell(value) }
function table(headers, rows) {
  const safe = rows.map(row => row.map(cell))
  if (!safe.length) return 'Nenhum registro nesta página.'
  const widths = headers.map((header,i) => Math.min(40, Math.max(header.length,...safe.map(row => row[i].length))))
  const fit = (value,i) => (value.length > widths[i] ? value.slice(0,widths[i]-1)+'…' : value).padEnd(widths[i])
  const render = row => row.map(fit).join('  ')
  return [render(headers),...safe.map(render)].join('\n')
}
function listing(data, headers, map) {
  if (!data || !Array.isArray(data.items) || !data.pagination) throw new Error('Resposta de consulta inválida.')
  return [line('Consulta',data.as_of),table(headers,data.items.slice(0,LIMIT).map(map)),
    data.pagination.has_more ? 'Há mais registros. Informe a próxima página.' : 'Fim da página.'].join('\n')
}
function metric(value, unit) { return Number.isFinite(value) ? cell(value) + ' ' + unit : '—' }

export async function executeMkm(input, api, { isAlive = () => true } = {}) {
  const command = parseCommand(input)
  if (!command) return { text:'' }
  const {name,args} = command
  if (!isAlive()) return { text:'' }
  if (name === 'help') return { text: Object.entries(COMMANDS).map(([key,description])=>key.padEnd(12)+description).join('\n') + '\n\nPrefixo mkm opcional. Um comando por vez (Enter). ↑/↓ histórico; Tab completa comandos.\nwinbox reutiliza o lançador atual, ainda em homologação de segurança.' }
  if (name === 'clear' || name === 'exit') return { action:name }
  if (name === 'devices') {
    const result = await api.monitoring.getOverview(page(args[0]))
    return { text:listing(result,['ID','NOME','HOST','STATUS'],row=>[row.equipment_id,row.name,row.host,row.status]) }
  }
  if (name === 'status') {
    const result = await api.monitoring.getOverview({limit:1,offset:0})
    if (!result?.summary) throw new Error('Resumo indisponível.')
    return { text:[line('Consulta',result.as_of),...['total','online','offline','auth_error','tls_error','api_error','unknown','disabled','not_configured'].map(key=>line(key,result.summary[key]))].join('\n') }
  }
  if (name === 'info') {
    const result = await api.monitoring.getEquipment(id(args[0]))
    if (!result) throw new Error('Equipamento não encontrado.')
    return { text:[line('Equipamento',result.name),line('ID',result.equipment_id),line('Host',result.host),line('Status',result.status),line('Monitoramento',result.enabled?'ativo':'inativo'),line('Última consulta',result.as_of),line('Último sucesso',result.last_success_at),
      ...(Array.isArray(result.resources)?result.resources.slice(0,30).map(row=>line(cell(row.metric_type),row.fresh?metric(row.value,cell(row.unit)):'indisponível/desatualizado')):[])].join('\n') }
  }
  if (name === 'links') {
    const result = await api.monitoring.getLinks(id(args[0]),page(args[1]))
    return { text:line('Equipamento',result?.equipment_status)+'\n'+listing(result,['WAN','INTERFACE','INTERNET','CAMINHO','PERDA','LATÊNCIA'],row=>[row.name,row.fresh?row.operational_status:'unknown',row.path_verified&&row.fresh?row.internet_status:'unknown',row.path_verified?'verificado':'não verificado',row.probe?.fresh?metric(row.probe.packet_loss_percent,'%'):'—',row.probe?.fresh?metric(row.probe.latency_avg_ms,'ms'):'—'])+'\nSondagens sem caminho verificado são apenas diagnósticas; não comprovam a WAN.' }
  }
  if (name === 'wireguard') {
    const result = await api.monitoring.getWireGuard(id(args[0]),page(args[1]))
    return { text:line('Equipamento',result?.equipment_status)+'\n'+listing(result,['ID','PEER','INTERFACE','STATUS','HANDSHAKE'],row=>[row.peer_id,row.name||row.comment,row.interface_name,row.fresh?row.status:'unknown',row.fresh === true && !['disabled','never_connected'].includes(row.status) ? formatDuration(row.handshake_age_seconds) : '—']) }
  }
  if (name === 'incidents') {
    const filters = [...args]
    const equipment_id = /^\d+$/.test(filters[0] || '') ? id(filters.shift()) : undefined
    const status = filters.shift() || 'open'
    if (!['open','resolved','all'].includes(status) || filters.length > 1) {
      throw new Error('Use incidents [id] [open|resolved|all] [página].')
    }
    const result = await api.monitoring.getEvents({...page(filters[0]),status,...(equipment_id ? { equipment_id } : {})})
    return { text:listing(result,['ID','EQUIPAMENTO','TIPO','STATUS','INÍCIO'],row=>[row.event_id,row.equipment_name||row.equipment_id,row.event_type,row.status,row.started_at]) }
  }
  if (name === 'vps') {
    const result = unwrapVpsStatus(await api.vps.getStatus())
    if (!result?.sampledAt) throw new Error('Estado da VPS indisponível.')
    return { text:[line('Amostra',result.sampledAt),line('CPU',formatPercent(result.cpu?.usagePercent)),line('RAM',formatPercent(percent(result.memory?.usedBytes,result.memory?.totalBytes))+' · '+formatBytes(result.memory?.usedBytes)+' / '+formatBytes(result.memory?.totalBytes)),line('Disco',formatPercent(percent(result.disk?.usedBytes,result.disk?.totalBytes))+' · '+formatBytes(result.disk?.usedBytes)+' / '+formatBytes(result.disk?.totalBytes)),line('PostgreSQL',formatBytes(result.database?.sizeBytes)),line('Uptime',formatUptime(result.uptimeSeconds)),...Object.entries(result.services||{}).slice(0,20).map(([key,value])=>line(cell(key),value?.state))].join('\n') }
  }
  const equipmentId = id(args[0])
  if (name === 'winbox') {
    if (!isAlive()) return {text:''}
    const result = await api.winbox.open(equipmentId)
    if (result?.success !== true) throw new Error('Não foi possível iniciar o WinBox.')
    return { text:'WinBox iniciado. A autenticação ocorre na aplicação externa.' }
  }
  // Resolve registered equipment rather than accepting arbitrary shell text.
  const chosenPort = name === 'ssh' ? port(args[1] || '22') : name === 'tcp' ? port(args[1]) : null
  const equipments = await api.equipment.list()
  if (!isAlive()) return {text:''}
  const equipment = Array.isArray(equipments) && equipments.find(item=>String(item.id)===equipmentId)
  if (!equipment || typeof equipment.host !== 'string') throw new Error('Equipamento não encontrado.')
  const label = cell(equipment.name)
  if (name === 'ssh') {
    if (typeof equipment.username !== 'string') throw new Error('Usuário SSH indisponível.')
    return { action:'launch', request:{ name:'SSH · '+label, ssh:{equipmentId,expectedHost:equipment.host,expectedUsername:equipment.username,port:chosenPort} } }
  }
  const diagnostic = {kind:name,host:equipment.host}
  if (name === 'tcp') diagnostic.port=chosenPort
  return { action:'launch', request:{name:({ping:'Ping',trace:'Traceroute',tcp:'Porta TCP'}[name])+' · '+label,diagnostic} }
}
