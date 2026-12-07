/* eslint-disable react/prop-types */
import { Server } from 'lucide-react'
import { serviceLabel } from '../utils/vpsMetrics.mjs'

const services = [
  ['api', 'MikroTik Manager API', 'mikrotik-api.service'],
  ['monitoring', 'Monitoring Engine', 'mikrotik-monitor.service'],
  ['retention', 'Retenção histórica', 'mikrotik-retention.timer'],
  ['postgresql', 'PostgreSQL', 'postgresql.service'],
  ['nginx', 'Nginx', 'nginx.service'],
  ['wireguard', 'WireGuard', 'wg-quick']
]
const tones = {
  green: 'bg-emerald-500/10 text-emerald-400',
  red: 'bg-red-500/10 text-red-400',
  amber: 'bg-amber-500/10 text-amber-400',
  slate: 'bg-slate-800 text-slate-400'
}

export default function VpsServices({ data }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="mb-4 flex items-center gap-3">
        <Server size={20} className="text-blue-400" />
        <h3 className="font-semibold">Serviços da infraestrutura</h3>
      </div>
      <div className="divide-y divide-slate-800">
        {services.map(([key, label, unit]) => {
          const service = data?.[key]
          const status = serviceLabel(service)
          return (
            <div key={key} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-200">{label}</p>
                <p className="mt-1 break-words text-xs text-slate-500">{unit} · {service?.state ?? 'unknown'}{service?.subState ? ' / ' + service.subState : ''}</p>
              </div>
              <span className={'rounded-full px-2.5 py-1 text-xs font-medium ' + tones[status.tone]}>{status.label}</span>
            </div>
          )
        })}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-slate-500">O timer ativo indica agendamento, não a última execução. WireGuard ativo indica a unidade inicializada, não a conectividade dos peers. PostgreSQL pode aparecer como active / exited.</p>
    </section>
  )
}
