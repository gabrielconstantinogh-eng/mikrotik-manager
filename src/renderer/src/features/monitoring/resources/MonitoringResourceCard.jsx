
/* eslint-disable react/prop-types */
const COLORS = {
    blue: {
      text: 'text-blue-400',
      bar: 'bg-blue-500'
    },
    violet: {
      text: 'text-violet-400',
      bar: 'bg-violet-500'
    },
    amber: {
      text: 'text-amber-400',
      bar: 'bg-amber-500'
    },
    emerald: {
      text: 'text-emerald-400',
      bar: 'bg-emerald-500'
    },
    red: {
      text: 'text-red-400',
      bar: 'bg-red-500'
    }
  }
  
  function MonitoringResourceCard({
    title,
    value,
    description,
    percentage = null,
    icon: Icon,
    color = 'blue',
    collectedAt = null
  }) {
    const validPercentage =
      Number.isFinite(percentage) &&
      percentage >= 0 &&
      percentage <= 100
  
    const visualColor = validPercentage && percentage >= 90
      ? 'red'
      : validPercentage && percentage >= 75
        ? 'amber'
        : color
  
    const colors = COLORS[visualColor] ?? COLORS.blue
  
    return (
      <article className="rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-slate-700">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-slate-400">
            {title}
          </span>
  
          <div className={`rounded-lg bg-slate-950/60 p-2.5 ${colors.text}`}>
            <Icon size={21} />
          </div>
        </div>
  
        <div className="mt-5 flex min-h-10 items-baseline gap-2">
          <h3 className="wrap-words text-3xl font-bold tracking-tight text-slate-100">
            {value ?? '—'}
          </h3>
        </div>
  
        {validPercentage && (
          <div
            role="progressbar"
            aria-label={title}
            aria-valuenow={percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800"
          >
            <div
              className={`h-full rounded-full transition-all duration-700 ${colors.bar}`}
              style={{ width: `${percentage}%` }}
            />
          </div>
        )}
  
        <p className="mt-3 text-xs text-slate-400">
          {description}
        </p>
  
        {collectedAt && (
          <p className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-500">
            Coleta: {new Date(collectedAt).toLocaleTimeString('pt-BR')}
          </p>
        )}
      </article>
    )
  }
  
  export default MonitoringResourceCard
  