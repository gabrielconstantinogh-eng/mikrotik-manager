/* eslint-disable react/prop-types */
import { useState } from 'react'
import { ChartNoAxesCombined, RefreshCw, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react'
import { monitoringService } from '../shared/services/monitoringService.js'
import { useMonitoringNetworkPage } from '../shared/hooks/useMonitoringNetworkPage.js'
import { useMonitoringHistory } from './useMonitoringHistory.js'
import { PERIODS, METRICS, buildHistoryWindow } from './monitoringHistory.js'
import { formatMonitoringDate } from '../shared/utils/monitoringFormatters.js'
import MonitoringHistoryChart from './MonitoringHistoryChart.jsx'

const selectClass = 'w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-3 text-sm text-slate-200 outline-none focus:border-blue-500'
const buttonClass = 'flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs text-slate-300 transition hover:border-blue-500 hover:text-blue-400 disabled:cursor-not-allowed disabled:opacity-40'

function HistorySeries({ equipmentId, scope, metric, target, windowRange, revision, equipment }) {
  const query = windowRange && (scope === 'equipment' || target) ? {
    metric: metric.id, ...windowRange,
    ...(scope !== 'equipment' ? { interface_id: target.interface_id } : {}),
    ...(scope === 'wireguard' ? { peer_id: target.peer_id } : {})
  } : null
  const { data, error, loading } = useMonitoringHistory(equipmentId, query, revision)
  const interval = scope === 'equipment' ? equipment.resource_interval_seconds
    : scope === 'wireguard' ? equipment.wireguard_interval_seconds
      : metric.id.startsWith('probe_') ? equipment.link_interval_seconds : equipment.interface_interval_seconds
  if (!query) return <p className="p-6 text-sm text-slate-400">Selecione uma origem para consultar o histórico.</p>
  if (loading) return <div role="status" className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center text-sm text-slate-400"><RefreshCw className="mx-auto mb-3 animate-spin text-blue-400" size={24} />Consultando histórico...</div>
  if (error) return <div role="alert" className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-400">{error}</div>
  return data ? <MonitoringHistoryChart series={data} metric={metric} intervalSeconds={interval} /> : null
}

// Inventário paginado, sem pressupor que o equipamento tenha apenas um link/peer.
function HistoryNetworkScope({ scope, ...props }) {
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState('')
  const readPage = scope === 'wan' ? monitoringService.getLinks : monitoringService.getWireGuard
  const { data, loading, error, refreshing, refresh } = useMonitoringNetworkPage(readPage, props.equipmentId, offset, 100)
  const items = data?.items ?? []
  const key = (item) => scope === 'wan' ? item.interface_id : item.peer_id
  const target = items.find((item) => key(item) === selected) ?? items[0]
  return (
    <>
      <div className="mb-5 rounded-xl border border-slate-800 bg-slate-900 p-4">
        <label className="block text-xs text-slate-400" htmlFor="history-target">{scope === 'wan' ? 'Link WAN' : 'Peer WireGuard'}</label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select id="history-target" className={selectClass + ' flex-1 min-w-48'} value={target ? key(target) : ''} disabled={!items.length} onChange={(event) => setSelected(event.target.value)}>
            {!items.length && <option value="">{loading ? 'Consultando inventário...' : 'Nenhum item nesta página'}</option>}
            {items.map((item) => <option key={key(item)} value={key(item)}>{scope === 'wan' ? `${item.comment || item.name} · ${item.name}` : `${item.name || item.comment || `Peer #${item.peer_id}`} · ${item.interface_name}`}</option>)}
          </select>
          <button type="button" className={buttonClass} aria-label="Página anterior do inventário" disabled={!offset || refreshing} onClick={() => { setSelected(''); setOffset((n) => Math.max(0, n - 100)) }}><ChevronLeft size={16} /></button>
          <span className="text-xs text-slate-500">Página {offset / 100 + 1}</span>
          <button type="button" className={buttonClass} aria-label="Próxima página do inventário" disabled={refreshing || !data?.pagination?.has_more || offset + 100 > 10000} onClick={() => { setSelected(''); setOffset((n) => n + 100) }}><ChevronRight size={16} /></button>
        </div>
        {error && <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-amber-400">Não foi possível atualizar o inventário. {data ? 'Usando a última listagem.' : ''}<button type="button" className={buttonClass} onClick={refresh}>Tentar novamente</button></div>}
      </div>
      {scope === 'wan' && <p className="mb-5 flex items-center gap-2 text-xs text-amber-400"><AlertTriangle size={16} className="shrink-0" />As sondagens históricas são diagnósticas; não comprovam disponibilidade individual do ISP.</p>}
      {scope === 'wireguard' && <p className="mb-5 text-xs text-slate-500">A idade do handshake é observada na coleta; não mede indisponibilidade do túnel.</p>}
      <HistorySeries {...props} scope={scope} target={target} />
    </>
  )
}

function MonitoringHistoryPanel({ equipmentId, equipment, anchorAt }) {
  const historyAnchor=anchorAt ?? equipment.as_of
  const [scope, setScope] = useState('equipment')
  const [metricId, setMetricId] = useState('cpu_load')
  const [period, setPeriod] = useState('24h')
  const [anchor, setAnchor] = useState(historyAnchor)
  const [revision, setRevision] = useState(0)
  const metric = METRICS[scope].find((item) => item.id === metricId) ?? METRICS[scope][0]
  const windowRange = buildHistoryWindow(period, anchor)
  const seriesProps = { equipmentId, equipment, metric, windowRange, revision }
  function changeScope(value) {
    setScope(value)
    setMetricId(METRICS[value][0].id)
  }
  function updatePeriod(value) {
    setPeriod(value)
    setAnchor(historyAnchor)
    setRevision((n) => n + 1)
  }
  return (
    <section className="min-w-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="flex items-center gap-3 text-lg font-semibold"><ChartNoAxesCombined size={22} className="text-blue-400" />Histórico de monitoramento</h3>
          <p className="mt-2 text-xs text-slate-500">Explore as séries temporais coletadas pela VPS.</p>
        </div>
        <button type="button" onClick={() => { setAnchor(historyAnchor); setRevision((n) => n + 1) }} className={buttonClass}><RefreshCw size={15} />Atualizar histórico</button>
      </div>
      <div className="mb-5 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="mb-5 flex flex-wrap gap-2" aria-label="Período do histórico">
          {PERIODS.map((item) => <button type="button" key={item.id} aria-pressed={period === item.id} onClick={() => updatePeriod(item.id)} className={`rounded-lg border px-4 py-2 text-xs font-medium transition ${period === item.id ? 'border-blue-500/40 bg-blue-600/20 text-blue-400' : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-white'}`}>{item.label}</button>)}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-xs text-slate-400">Categoria<select value={scope} onChange={(event) => changeScope(event.target.value)} className={selectClass + ' mt-2'}><option value="equipment">Recursos do sistema</option><option value="wan">Links WAN</option><option value="wireguard">WireGuard</option></select></label>
          <label className="block text-xs text-slate-400">Métrica<select value={metric.id} onChange={(event) => setMetricId(event.target.value)} className={selectClass + ' mt-2'}>{METRICS[scope].map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        </div>
        {windowRange && <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4 text-xs text-slate-500"><span>{formatMonitoringDate(windowRange.from)} — {formatMonitoringDate(windowRange.to)}</span><span>Resolução: {{ raw: 'Bruta', '5m': '5 minutos', '1h': '1 hora' }[windowRange.resolution]}</span></div>}
      </div>
      {scope === 'equipment' ? <HistorySeries {...seriesProps} scope={scope} /> : <HistoryNetworkScope key={scope} {...seriesProps} scope={scope} />}
      <p className="mt-5 text-xs leading-relaxed text-slate-500">Histórico consultado sob demanda. {anchorAt?'Os períodos usam a última coleta registrada do cadastro;':'Os períodos usam o horário da última consulta do equipamento;'} agregações terminam no último intervalo completo. Dados históricos podem existir mesmo se o equipamento estiver offline.</p>
    </section>
  )
}
export default MonitoringHistoryPanel
