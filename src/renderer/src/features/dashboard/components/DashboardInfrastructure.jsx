
/* eslint-disable react/prop-types */
import { Activity, AlertTriangle, ChevronLeft, ChevronRight, Router } from 'lucide-react'
import { Link } from 'react-router-dom'
import MonitoringStatusBadge from '../../monitoring/shared/components/MonitoringStatusBadge.jsx'
import { STATES, attentionCount, attentionItems, onlinePercentage, stateGradient } from '../utils/dashboardMonitoring.js'
import { formatMonitoringDate } from '../../monitoring/shared/utils/monitoringFormatters.js'
import { DASHBOARD_PAGE_SIZE } from '../hooks/useDashboardMonitoring.js'

export function DashboardInfrastructure({ overview }) {
  const summary = overview.data?.summary
  const percent = onlinePercentage(summary)
  return <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
    <div className="mb-5 flex items-center gap-3"><Activity size={20} className="text-blue-400" /><h3 className="font-semibold">Estado da infraestrutura</h3></div>
    {overview.error ? <p role="alert" className="text-sm text-amber-400">Não foi possível consultar o estado da infraestrutura.</p> : !summary ? <p className="text-sm text-slate-400">Carregando indicadores...</p> : <>
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <div role="img" aria-label={percent === null ? 'Nenhum equipamento cadastrado' : `${percent.toFixed(1)} por cento dos equipamentos cadastrados online`} className="relative flex aspect-square w-44 shrink-0 items-center justify-center rounded-full" style={{ background: stateGradient(summary) }}>
          <div className="flex h-[78%] w-[78%] flex-col items-center justify-center rounded-full bg-slate-900">
            <span className="text-2xl font-bold text-slate-100">{percent === null ? '—' : `${percent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}</span>
            <span className="mt-1 text-xs text-slate-400">Online agora</span>
          </div>
        </div>
        <div className="w-full min-w-0 space-y-2.5">
          {STATES.map(({ key, label, color }) => <div key={key} className="flex items-center gap-2 text-xs"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} /><span className="flex-1 text-slate-400">{label}</span><span className="font-semibold tabular-nums">{summary[key].toLocaleString('pt-BR')}</span></div>)}
        </div>
      </div>
      <p className="mt-5 border-t border-slate-800 pt-4 text-xs leading-relaxed text-slate-500">Proporção sobre todos os equipamentos cadastrados. Não representa SLA histórico.</p>
      <p className="mt-2 text-xs text-slate-500">Consulta: {formatMonitoringDate(overview.data.as_of)}</p>
    </>}
  </section>
}

export function DashboardAttention({ overview, offset, onOffsetChange }) {
  const data = overview.data
  const items = attentionItems(data?.items ?? [])
  const total = attentionCount(data?.summary)
  return <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><AlertTriangle size={20} className="text-amber-400" /><h3 className="font-semibold">Equipamentos que exigem atenção</h3></div><span className="text-sm font-semibold text-amber-400">{total ?? '—'} no total</span></div>
    <p className="mb-4 text-xs text-slate-500">Offline, erros de coleta e estados desconhecidos. Lista da página de equipamentos carregada.</p>
    {overview.error ? <p role="alert" className="py-5 text-sm text-amber-400">Consulta indisponível. Tente atualizar.</p> : !data ? <p className="py-5 text-sm text-slate-400">Carregando equipamentos...</p> : items.length === 0 ? <p className="py-5 text-sm text-slate-400">{total === 0 ? 'Nenhum equipamento nos estados de atenção.' : 'Nenhum equipamento em atenção nesta página. Consulte as demais páginas.'}</p> : <div className="max-h-[340px] divide-y divide-slate-800 overflow-y-auto">
      {items.map((item) => <Link key={item.equipment_id} to={`/monitoramento/${item.equipment_id}`} className="flex flex-wrap items-center gap-3 rounded-lg px-2 py-3 transition hover:bg-slate-800/40"><Router size={20} className="shrink-0 text-blue-400" /><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{item.name}</p><p className="mt-1 break-all text-xs text-slate-500">{item.host}</p></div><MonitoringStatusBadge status={item.status} /><ChevronRight size={16} className="text-slate-500" /></Link>)}
    </div>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
      <Link to="/monitoramento" className="text-xs font-medium text-blue-400 hover:text-blue-300">Ver monitoramento →</Link>
      <div className="flex items-center gap-2 text-xs text-slate-400"><button type="button" aria-label="Página anterior" disabled={offset === 0} onClick={() => onOffsetChange(Math.max(0, offset - DASHBOARD_PAGE_SIZE))} className="rounded-lg border border-slate-800 p-2 disabled:opacity-30"><ChevronLeft size={15} /></button><span>Página {offset / DASHBOARD_PAGE_SIZE + 1}</span><button type="button" aria-label="Próxima página" disabled={overview.refreshing || !data?.pagination.has_more || offset + DASHBOARD_PAGE_SIZE > 10000} onClick={() => onOffsetChange(offset + DASHBOARD_PAGE_SIZE)} className="rounded-lg border border-slate-800 p-2 disabled:opacity-30"><ChevronRight size={15} /></button></div>
    </div>
    {data?.pagination.has_more && offset + DASHBOARD_PAGE_SIZE > 10000 && <p className="mt-2 text-xs text-amber-400">Limite de paginação da API atingido.</p>}
  </section>
}
