
/* eslint-disable react/prop-types */
import { BellRing, Clock3, CheckCircle, AlertTriangle, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EVENT_TYPES } from '../../monitoring/incidents/monitoringEvents.js'
import { formatMonitoringDate, formatDuration } from '../../monitoring/shared/utils/monitoringFormatters.js'

const severityLabels = { critical: 'Crítico', warning: 'Atenção', info: 'Informativo' }
const severityColors = { critical: 'text-red-400', warning: 'text-amber-400', info: 'text-blue-400' }

function IncidentRow({ item }) {
  const open = item.status === 'open'
  const Icon = open ? AlertTriangle : CheckCircle
  return <Link to={`/monitoramento/${item.equipment_id}`} className="block rounded-lg px-2 py-3 transition hover:bg-slate-800/40">
    <div className="flex items-start gap-3"><Icon size={19} className={`mt-0.5 shrink-0 ${open ? severityColors[item.severity] ?? 'text-amber-400' : 'text-emerald-400'}`} /><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{EVENT_TYPES[item.event_type] ?? item.event_type}</p><p className="mt-1 break-words text-xs text-slate-400">{item.equipment_name}{item.interface_name ? ` · ${item.interface_name}` : ''}</p></div><ChevronRight size={16} className="shrink-0 text-slate-500" /></div>
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 pl-8 text-xs"><span className={severityColors[item.severity] ?? 'text-slate-400'}>{severityLabels[item.severity] ?? 'Desconhecida'}</span><span className={open ? 'text-amber-400' : 'text-emerald-400'}>{open ? 'Em aberto' : 'Resolvido'}</span><span className="text-slate-400">{formatDuration(item.duration_seconds)}</span></div>
    <p className="mt-2 flex items-center gap-1.5 pl-8 text-xs text-slate-500"><Clock3 size={12} />Início: {formatMonitoringDate(item.started_at)}</p>
  </Link>
}

function DashboardIncidents({ query, activeOnly = false }) {
  const Icon = activeOnly ? BellRing : Clock3
  const data = query.data
  return <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
    <div className="mb-2 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><Icon size={20} className={activeOnly ? 'text-amber-400' : 'text-blue-400'} /><h3 className="font-semibold">{activeOnly ? 'Incidentes ativos' : 'Incidentes recentes'}</h3></div>{data && <span className="text-xs text-slate-400">{data.summary.total} no total</span>}</div>
    <p className="mb-4 text-xs text-slate-500">{activeOnly ? 'Até 5 incidentes em aberto, por início mais recente.' : 'Até 5 incidentes, por início mais recente, incluindo os resolvidos.'}</p>
    {query.error ? <p role="alert" className="py-5 text-sm text-amber-400">Não foi possível consultar os incidentes.</p> : !data ? <p className="py-5 text-sm text-slate-400">Carregando incidentes...</p> : data.items.length === 0 ? <div className="flex items-center gap-2 py-6 text-sm text-slate-400"><CheckCircle size={20} className="text-emerald-400" />{activeOnly ? 'Nenhum incidente em aberto.' : 'Nenhum incidente registrado.'}</div> : <div className="divide-y divide-slate-800">{data.items.map((item) => <IncidentRow key={item.event_id} item={item} />)}</div>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4"><span className="text-xs text-slate-500">Consulta: {formatMonitoringDate(data?.as_of)}</span><Link to="/monitoramento/incidentes" className="text-xs font-medium text-blue-400 hover:text-blue-300">Central de incidentes →</Link></div>
  </section>
}
export default DashboardIncidents
