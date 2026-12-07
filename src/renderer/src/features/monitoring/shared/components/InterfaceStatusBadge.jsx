/* eslint-disable react/prop-types */
const STATUS_CONFIG = {
    up: {
      label: 'UP',
      style: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
    },
  
    down: {
      label: 'DOWN',
      style: 'border-red-500/20 bg-red-500/10 text-red-400'
    },
  
    disabled: {
      label: 'Desabilitada',
      style: 'border-slate-700 bg-slate-800 text-slate-500'
    },
  
    missing: {
      label: 'Ausente',
      style: 'border-amber-500/20 bg-amber-500/10 text-amber-400'
    },
  
    unknown: {
      label: 'Desconhecido',
      style: 'border-slate-700 bg-slate-800 text-slate-400'
    }
  }
  
  function InterfaceStatusBadge({ status }) {
    const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.unknown
  
    return (
      <span
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${config.style}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
  
        {config.label}
      </span>
    )
  }
  
  export default InterfaceStatusBadge  