/* eslint-disable react/prop-types */
import {
    Router,
    Activity,
    Clock3,
    Server,
    CheckCircle,
    Star
  } from 'lucide-react'
  
  import MonitoringStatusBadge from '../shared/components/MonitoringStatusBadge.jsx'
  import { Link } from 'react-router-dom'
  
  function formatDate(value) {
    if (!value) return 'Sem registro'
  
    const date = new Date(value)
  
    if (Number.isNaN(date.getTime())) return 'Sem registro'
  
    return date.toLocaleString('pt-BR')
  }
  
  function MonitoringEquipmentCard({ equipment }) {
    return (
      <Link
  to={`/monitoramento/${equipment.equipment_id}`}
  className="group block cursor-pointer rounded-xl border border-slate-800 bg-slate-900 p-5 transition duration-200 hover:border-blue-500/50 hover:shadow-lg hover:shadow-blue-500/5 focus-visible:outline-2 focus-visible:outline-blue-500">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="rounded-xl bg-blue-600/10 p-3 text-blue-400">
              <Router size={23} />
            </div>
  
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-semibold text-slate-100">
                  {equipment.name}
                </h3>
  
                {equipment.favorite && (
                  <Star
                    size={14}
                    className="shrink-0 fill-amber-400 text-amber-400"
                  />
                )}
              </div>
  
              <p className="mt-1 truncate text-xs text-slate-400">
                {equipment.host}
              </p>
            </div>
          </div>
  
          <MonitoringStatusBadge status={equipment.status} />
        </div>
  
        {equipment.description && (
          <p className="mt-4 line-clamp-2 text-xs text-slate-400">
            {equipment.description}
          </p>
        )}
  
        <div className="my-5 grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Activity size={15} />
              Monitoramento
            </div>
  
            <p
              className={`mt-2 text-sm font-semibold ${
                equipment.enabled
                  ? 'text-emerald-400'
                  : 'text-slate-500'
              }`}
            >
              {!equipment.configured
                ? 'Não configurado'
                : equipment.enabled
                  ? 'Habilitado'
                  : 'Desabilitado'}
            </p>
          </div>
  
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Server size={15} />
              Origem
            </div>
  
            <p className="mt-2 text-sm font-semibold text-blue-400">
              VPS
            </p>
          </div>
        </div>
  
        <div className="space-y-3 border-t border-slate-800 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 text-slate-500">
              <Clock3 size={14} />
              Última verificação
            </span>
  
            <span className="text-slate-300">
              {formatDate(equipment.last_check_at)}
            </span>
          </div>
  
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 text-slate-500">
              <CheckCircle size={14} />
              Último sucesso
            </span>
  
            <span className="text-slate-300">
              {formatDate(equipment.last_success_at)}
            </span>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-end border-t border-slate-800 pt-4">
  <span className="text-xs font-medium text-blue-400 transition group-hover:text-blue-300">
    Ver detalhes →
  </span>
</div>
      </Link>
    )
  }
  
  export default MonitoringEquipmentCard  