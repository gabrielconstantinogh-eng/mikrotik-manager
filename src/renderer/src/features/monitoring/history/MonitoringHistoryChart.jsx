/* eslint-disable react/prop-types */
import { useMemo, useState } from 'react'
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from 'recharts'
import { buildChartData, summarizeHistory } from './monitoringHistory.js'
import { formatBitRate, formatMonitoringDate, formatDuration } from '../shared/utils/monitoringFormatters.js'

function formatValue(value, unit) {
  if (!Number.isFinite(value)) return '—'
  if (unit === 'bps') return formatBitRate(value)
  if (unit === 'seconds') return formatDuration(Math.max(0, Math.round(value)))
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}${unit === 'percent' ? '%' : unit === 'ms' ? ' ms' : ''}`
}

function HistoryTooltip({ active, payload, label, metric }) {
  if (!active || !payload?.length) return null
  const point = payload.find((entry) => entry.dataKey === 'value')?.payload
  if (!point || point.sample_count === 0) return null
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-4 text-xs shadow-xl">
      <p className="mb-3 text-slate-300">{formatMonitoringDate(new Date(label))}</p>
      <p className="font-semibold" style={{ color: metric.color }}>Média: {formatValue(point.value, metric.unit)}</p>
      <p className="mt-1 text-slate-400">Mínimo: {formatValue(point.min, metric.unit)}</p>
      <p className="mt-1 text-slate-400">Máximo: {formatValue(point.max, metric.unit)}</p>
      <p className="mt-2 text-slate-500">{point.sample_count.toLocaleString('pt-BR')} amostras</p>
    </div>
  )
}

function MonitoringHistoryChart({ series, metric, intervalSeconds }) {
  const [showExtremes, setShowExtremes] = useState(false)
  const points = series.points
  const summary = useMemo(() => summarizeHistory(points), [points])
  const chartData = useMemo(() => buildChartData(series, intervalSeconds), [series, intervalSeconds])
  const shortRange = Date.parse(series.to) - Date.parse(series.from) <= 86400000
  const axisDate = (time) => new Date(time).toLocaleString('pt-BR', shortRange
    ? { hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit' })

  return (
    <article className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-semibold text-slate-100">{metric.label}</h4>
          <p className="mt-1 text-xs text-slate-500">{series.point_count.toLocaleString('pt-BR')} pontos · {summary?.count.toLocaleString('pt-BR') ?? '0'} amostras</p>
        </div>
        {series.resolution !== 'raw' && summary && (
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
            <input type="checkbox" checked={showExtremes} onChange={(event) => setShowExtremes(event.target.checked)} className="accent-blue-500" />
            Mostrar mínimo e máximo
          </label>
        )}
      </div>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[['Mínimo', summary?.min], ['Média ponderada', summary?.mean], ['Máximo', summary?.max]].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="mt-2 wrap-break-word text-xl font-semibold" style={{ color: metric.color }}>{formatValue(value, metric.unit)}</p>
          </div>
        ))}
      </div>
      {summary ? (
        <div className="h-80 min-w-0 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 16, bottom: 10, left: 8 }}>
              <CartesianGrid stroke="#64748b" strokeOpacity={0.18} strokeDasharray="3 4" vertical={false} />
              <XAxis dataKey="time" type="number" scale="time" domain={[Date.parse(series.from), Date.parse(series.to)]} allowDataOverflow tickFormatter={axisDate} tick={{ fill: '#94a3b8', fontSize: 11 }} tickCount={6} minTickGap={24} />
              <YAxis domain={[0, metric.unit === 'percent' ? 100 : 'auto']} tickFormatter={(value) => formatValue(value, metric.unit)} tick={{ fill: '#94a3b8', fontSize: 11 }} width={88} />
              <Tooltip content={<HistoryTooltip metric={metric} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="linear" name="Média" dataKey="value" stroke={metric.color} strokeWidth={2} connectNulls={false} isAnimationActive={false} dot={chartData.length <= 240 ? { r: 2 } : (props) => {
                const { cx, cy, index } = props
                const isolated = chartData[index]?.value != null && chartData[index - 1]?.value == null && chartData[index + 1]?.value == null
                return isolated && Number.isFinite(cx) && Number.isFinite(cy) ? <circle key={index} cx={cx} cy={cy} r={2} fill={metric.color} /> : null
              }} activeDot={{ r: 4 }} />
              {showExtremes && series.resolution !== 'raw' && <Line type="linear" name="Mínimo" dataKey="min" stroke="#34d399" strokeDasharray="4 4" dot={false} connectNulls={false} isAnimationActive={false} />}
              {showExtremes && series.resolution !== 'raw' && <Line type="linear" name="Máximo" dataKey="max" stroke="#fbbf24" strokeDasharray="4 4" dot={false} connectNulls={false} isAnimationActive={false} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : <div className="rounded-lg border border-slate-800 p-12 text-center text-sm text-slate-400">Nenhuma amostra disponível neste período.</div>}
      <p className="mt-4 text-xs leading-relaxed text-slate-500">Média ponderada pelas amostras coletadas; lacunas não são zeros. {metric.id === 'probe_packet_loss' ? 'A média é das porcentagens observadas, não a razão entre todos os pacotes enviados e perdidos.' : ''}</p>
    </article>
  )
}
export default MonitoringHistoryChart
