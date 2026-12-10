/* eslint-disable react/prop-types */
import { Link } from 'react-router-dom'
import { AlertTriangle, CircleCheck, Info, Clock3, Router, ArrowRight } from 'lucide-react'
import { EVENT_TYPES } from './monitoringEvents.js'
import { formatDuration, formatMonitoringDate, INTERFACE_CLASSIFICATIONS } from '../shared/utils/monitoringFormatters.js'

const SEVERITIES = {
  critical: { label: 'Crítico', style: 'border-red-500/20 bg-red-500/10 text-red-400' },
  warning: { label: 'Atenção', style: 'border-amber-500/20 bg-amber-500/10 text-amber-400' },
  info: { label: 'Informativo', style: 'border-blue-500/20 bg-blue-500/10 text-blue-400' }
}

function IncidentField({ label, children }) {
  return <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-950/60 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 break-words text-sm font-medium text-slate-200">{children}</p></div>
}

function MonitoringIncidentCard({ incident, stale }) {
  const severity = SEVERITIES[incident.severity] ?? { label: 'Desconhecida', style: 'border-slate-700 text-slate-400' }
  const open = incident.status === 'open'
  const resolved = incident.status === 'resolved'
  const Icon = resolved ? CircleCheck : incident.severity === 'info' ? Info : AlertTriangle
  const iconColor = resolved ? 'text-emerald-400' : incident.severity === 'critical' ? 'text-red-400' : incident.severity === 'warning' ? 'text-amber-400' : 'text-blue-400'
  const details = incident.details ?? {}
  const iface = incident.interface_name || details.interfaceName
  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-slate-700 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className={`shrink-0 rounded-xl bg-slate-950/60 p-3 ${iconColor}`}><Icon size={24} /></div>
          <div className="min-w-0">
            <h3 className="break-words text-base font-semibold text-slate-100">{EVENT_TYPES[incident.event_type] ?? incident.event_type}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400"><Router size={14} />{incident.equipment_name || `Equipamento #${incident.equipment_id}`}{iface && <span>· {iface}</span>}</p>
            {incident.message && <p className="mt-2 break-words text-xs leading-relaxed text-slate-400">{incident.message}</p>}
          </div>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-medium ${severity.style}`}>{severity.label}</span>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <IncidentField label="Início">{formatMonitoringDate(incident.started_at)}</IncidentField>
        <IncidentField label="Resolução">{resolved ? formatMonitoringDate(incident.resolved_at) : '—'}</IncidentField>
        <IncidentField label={open ? 'Duração na última consulta' : 'Duração'}>{formatDuration(incident.duration_seconds)}</IncidentField>
      </div>
      {(details.classification || typeof details.pathVerified === 'boolean' || Number.isFinite(details.packetLoss) || Number.isFinite(details.latencyAvg) || details.confirmedAt || details.recoveryConfirmedAt) && (
        <details className="mt-4 rounded-lg border border-slate-800 px-4 py-3 text-xs text-slate-400">
          <summary className="cursor-pointer font-medium text-slate-300">Detalhes da observação</summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {details.classification && <p>Classificação: {INTERFACE_CLASSIFICATIONS[details.classification] ?? details.classification}</p>}
            {typeof details.pathVerified === 'boolean' && <p>Caminho WAN homologado: {details.pathVerified ? 'Sim' : 'Não'}</p>}
            {Number.isFinite(details.packetLoss) && <p>Perda observada: {details.packetLoss.toLocaleString('pt-BR')}%</p>}
            {Number.isFinite(details.latencyAvg) && <p>Latência observada: {details.latencyAvg.toLocaleString('pt-BR')} ms</p>}
            {details.confirmedAt && <p>Falha confirmada: {formatMonitoringDate(details.confirmedAt)}</p>}
            {details.recoveryConfirmedAt && <p>Recuperação confirmada: {formatMonitoringDate(details.recoveryConfirmedAt)}</p>}
          </div>
        </details>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <span className={`flex items-center gap-2 text-xs font-medium ${stale ? 'text-slate-400' : open ? 'text-amber-400' : resolved ? 'text-emerald-400' : 'text-slate-400'}`}><Clock3 size={15} />{open ? 'Em aberto' : resolved ? 'Resolvido' : 'Desconhecido'}{stale ? ' · última consulta' : ''}</span>
        <div className="flex flex-wrap items-center gap-3"><span className="text-xs text-slate-500">#{incident.event_id}</span><Link to={`/monitoramento/${incident.equipment_id}`} className="flex items-center gap-2 text-xs font-medium text-blue-400 transition hover:text-blue-300">Ver equipamento <ArrowRight size={14} /></Link></div>
      </div>
    </article>
  )
}
export default MonitoringIncidentCard
