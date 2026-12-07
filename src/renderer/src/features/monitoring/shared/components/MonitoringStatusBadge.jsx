const STATUS_CONFIG = {
    online: {
      label: 'Online',
      style: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
    },
    offline: {
      label: 'Offline',
      style: 'border-red-500/20 bg-red-500/10 text-red-400'
    },
    auth_error: {
      label: 'Erro de autenticação',
      style: 'border-amber-500/20 bg-amber-500/10 text-amber-400'
    },
    tls_error: {
      label: 'Erro TLS',
      style: 'border-amber-500/20 bg-amber-500/10 text-amber-400'
    },
    api_error: {
      label: 'Erro na API',
      style: 'border-amber-500/20 bg-amber-500/10 text-amber-400'
    },
    unknown: {
      label: 'Desconhecido',
      style: 'border-slate-700 bg-slate-800 text-slate-400'
    },
    disabled: {
      label: 'Desabilitado',
      style: 'border-slate-700 bg-slate-800 text-slate-500'
    },
    not_configured: {
      label: 'Não configurado',
      style: 'border-blue-500/20 bg-blue-500/10 text-blue-400'
    }
  }
  
  // eslint-disable-next-line react/prop-types
  function MonitoringStatusBadge({ status }) {
    const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.unknown
  
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${config.style}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {config.label}
      </span>
    )
  }
  
  export default MonitoringStatusBadge  