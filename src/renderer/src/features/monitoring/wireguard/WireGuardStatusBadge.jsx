/* eslint-disable react/prop-types */
const STATUS_CONFIG = {
    active: {
      label: 'Ativo',
      style: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
    },
  
    stale: {
      label: 'Handshake antigo',
      style: 'border-amber-500/20 bg-amber-500/10 text-amber-400'
    },
  
    never_connected: {
      label: 'Nunca conectado',
      style: 'border-slate-700 bg-slate-800 text-slate-400'
    },
  
    disabled: {
      label: 'Desabilitado',
      style: 'border-slate-700 bg-slate-800 text-slate-500'
    },
  
    unknown: {
      label: 'Desconhecido',
      style: 'border-slate-700 bg-slate-800 text-slate-400'
    }
  }
  
  function WireGuardStatusBadge({ status }) {
    const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.unknown
  
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium ${config.style}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
  
        {config.label}
      </span>
    )
  }
  
  export default WireGuardStatusBadge  