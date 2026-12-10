/* eslint-disable react/prop-types */
import { formatPercent } from '../utils/vpsMetrics.mjs'

export default function VpsResourceCard({ title, value, description, icon: Icon, color = 'text-blue-400', progress = null }) {
  const hasProgress = Number.isFinite(progress)
  return (
    <article className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-400">{title}</p>
        <div className="rounded-lg bg-slate-950/70 p-2">
          <Icon size={20} className={color} />
        </div>
      </div>
      <p className="mt-3 break-words text-2xl font-semibold tabular-nums text-slate-100">{value}</p>
      {hasProgress && (
        <div role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-valuetext={formatPercent(progress)} className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full rounded-full bg-current transition-all" style={{ width: progress + '%' }} />
        </div>
      )}
      <p className="mt-3 text-xs leading-relaxed text-slate-500">{description}</p>
    </article>
  )
}
