/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Activity, AlertTriangle, ArrowLeft, BellRing, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Clock3, Filter, RefreshCw } from 'lucide-react'
import Header from '../../../shared/components/Header.jsx'
import StatCard from '../../../shared/components/StatCard.jsx'
import MonitoringIncidentCard from './MonitoringIncidentCard.jsx'
import { equipmentService } from '../../equipments/services/equipmentService.js'
import { useMonitoringEvents } from './useMonitoringEvents.js'
import { EVENT_TYPES, EVENT_PERIODS, validEventId } from './monitoringEvents.js'
import { formatMonitoringDate } from '../shared/utils/monitoringFormatters.js'

const PAGE_SIZE = 25
const selectClass = 'mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-3 text-sm text-slate-200 outline-none focus:border-blue-500'
const buttonClass = 'inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-500 hover:text-blue-400 disabled:cursor-not-allowed disabled:opacity-40'
const defaults = { equipmentId: '', period: 'all', status: 'all', severity: '', eventType: '' }

function EventsView({ initialId }) {
  const [filters, setFilters] = useState({ ...defaults, equipmentId: initialId })
  const [offset, setOffset] = useState(0)
  const [equipmentList, setEquipmentList] = useState([])
  const [equipmentError, setEquipmentError] = useState(false)
  const [equipmentRevision, setEquipmentRevision] = useState(0)
  const [equipmentLoading, setEquipmentLoading] = useState(true)
  const { data, loading, refreshing, error, refresh } = useMonitoringEvents(filters, offset)
  const summary = data?.summary
  const items = data?.items ?? []

  useEffect(() => {
    let active = true
    // Deferred start also avoids a duplicate request during StrictMode setup.
    const timer = setTimeout(async () => {
      if (!active) return
      setEquipmentLoading(true)
      setEquipmentError(false)
      try {
        const rows = await equipmentService.list()
        if (!Array.isArray(rows)) throw new Error('Resposta inválida.')
        if (active) setEquipmentList(rows.map((row) => ({ id: String(row.id), name: row.name, host: row.host })).filter((row) => validEventId(row.id)))
      } catch {
        if (active) setEquipmentError(true)
      } finally {
        if (active) setEquipmentLoading(false)
      }
    }, 0)
    return () => { active = false; clearTimeout(timer) }
  }, [equipmentRevision])

  function changeFilter(name, value) {
    setOffset(0)
    setFilters((old) => ({ ...old, [name]: value }))
  }

  function clearFilters() {
    setOffset(0)
    setFilters({ ...defaults })
  }

  return (
    <>
      <Header title="Central de incidentes" description="Acompanhe falhas e recuperações da infraestrutura." />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link to="/monitoramento" className="flex items-center gap-2 text-sm text-slate-400 transition hover:text-blue-400"><ArrowLeft size={17} />Voltar ao monitoramento</Link>
        <button type="button" onClick={refresh} disabled={refreshing} className={buttonClass}><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />{refreshing ? 'Atualizando...' : 'Atualizar incidentes'}</button>
      </div>
      <section aria-label="Resumo dos incidentes filtrados" className="mb-3 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Em aberto" value={summary?.open ?? '—'} description="Aguardando recuperação confirmada" icon={BellRing} iconColor="text-amber-400" />
        <StatCard title="Críticos em aberto" value={summary?.critical_open ?? '—'} description="Falhas críticas não resolvidas" icon={CircleAlert} iconColor="text-red-400" />
        <StatCard title="Resolvidos" value={summary?.resolved ?? '—'} description="Recuperações confirmadas" icon={CircleCheck} iconColor="text-emerald-400" />
        <StatCard title="Total de incidentes" value={summary?.total ?? '—'} description="Registros nos filtros selecionados" icon={Activity} iconColor="text-blue-400" />
      </section>
      <p className="mb-6 text-xs text-slate-500">Indicadores referentes aos filtros selecionados, em todas as páginas.{error && data ? ' Valores da última consulta bem-sucedida.' : ''}</p>
      <section className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><Filter size={18} className="text-blue-400" />Filtros</h3><button type="button" className={buttonClass} onClick={clearFilters}>Limpar filtros</button></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="text-xs text-slate-400">Equipamento<select className={selectClass} value={filters.equipmentId} onChange={(e) => changeFilter('equipmentId', e.target.value)}>
            <option value="">Todos os equipamentos</option>
            {filters.equipmentId && !equipmentList.some((item) => item.id === filters.equipmentId) && <option value={filters.equipmentId}>Equipamento #{filters.equipmentId}</option>}
            {equipmentList.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.host}</option>)}
          </select></label>
          <label className="text-xs text-slate-400">Período<select className={selectClass} value={filters.period} onChange={(e) => changeFilter('period', e.target.value)}>{EVENT_PERIODS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className="text-xs text-slate-400">Estado<select className={selectClass} value={filters.status} onChange={(e) => changeFilter('status', e.target.value)}><option value="all">Todos</option><option value="open">Em aberto</option><option value="resolved">Resolvidos</option></select></label>
          <label className="text-xs text-slate-400">Severidade<select className={selectClass} value={filters.severity} onChange={(e) => changeFilter('severity', e.target.value)}><option value="">Todas</option><option value="critical">Crítica</option><option value="warning">Atenção</option><option value="info">Informativa</option></select></label>
          <label className="text-xs text-slate-400">Tipo de incidente<select className={selectClass} value={filters.eventType} onChange={(e) => changeFilter('eventType', e.target.value)}><option value="">Todos os tipos</option>{Object.entries(EVENT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
        {equipmentLoading && <p className="mt-3 text-xs text-slate-500">Carregando equipamentos para o filtro...</p>}
        {equipmentError && <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-amber-400">Não foi possível atualizar a lista de equipamentos.<button type="button" className={buttonClass} onClick={() => setEquipmentRevision((n) => n + 1)}>Tentar novamente</button></div>}
        <p className="mt-4 text-xs leading-relaxed text-slate-500">O período inclui incidentes que se sobrepõem à janela selecionada. A duração é a duração total do incidente, não apenas a parte dentro do período.</p>
      </section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-semibold">Histórico de incidentes</h3><span className="flex items-center gap-2 text-xs text-slate-500"><Clock3 size={15} />Última consulta: {formatMonitoringDate(data?.as_of)}</span></div>
      {error && <div role="alert" className="mb-5 flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-400"><AlertTriangle size={19} className="shrink-0" /><div>{error}{data && <p className="mt-1 text-xs">Exibindo o último resultado disponível. Estados e durações podem estar desatualizados.</p>}</div></div>}
      {loading && <div role="status" className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center text-sm text-slate-400"><RefreshCw size={26} className="mx-auto mb-4 animate-spin text-blue-400" />Consultando incidentes...</div>}
      {data && !items.length && <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center"><BellRing size={34} className="mx-auto mb-4 text-slate-600" /><h3 className="font-medium text-slate-300">Nenhum incidente nesta página</h3><p className="mt-2 text-xs text-slate-500">Não há registros correspondentes nesta consulta. Altere os filtros para explorar o histórico.</p></div>}
      <div className="space-y-4">{items.map((incident) => <MonitoringIncidentCard key={incident.event_id} incident={incident} stale={Boolean(error)} />)}</div>
      {(data || offset > 0) && <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-slate-500">{data ? `${items.length} exibidos · ${data.pagination.total} incidentes nos filtros` : '—'}</span><div className="flex items-center gap-3"><button type="button" aria-label="Página anterior" className={buttonClass} disabled={!offset} onClick={() => setOffset((n) => Math.max(0, n - PAGE_SIZE))}><ChevronLeft size={16} /></button><span className="text-xs text-slate-400">Página {offset / PAGE_SIZE + 1}</span><button type="button" aria-label="Próxima página" className={buttonClass} disabled={refreshing || !data?.pagination.has_more || offset + PAGE_SIZE > 10000} onClick={() => setOffset((n) => n + PAGE_SIZE)}><ChevronRight size={16} /></button></div></div>}
      <p className="mt-5 text-xs leading-relaxed text-slate-500">Atualização automática a cada 30 segundos após a consulta. Incidentes são abertos e resolvidos pelo Monitoring Engine. A ausência de incidentes não comprova disponibilidade ou SLA.</p>
    </>
  )
}

function CentralIncidentes() {
  const [params] = useSearchParams()
  const rawId = params.get('equipment_id') ?? ''
  const initialId = validEventId(rawId) ? rawId : ''
  return <EventsView key={initialId} initialId={initialId} />
}
export default CentralIncidentes
