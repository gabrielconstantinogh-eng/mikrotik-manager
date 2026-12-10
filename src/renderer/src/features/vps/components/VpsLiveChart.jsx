/* eslint-disable react/prop-types */
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatPercent, formatRate, formatTime } from '../utils/vpsMetrics.mjs'

export default function VpsLiveChart({ title, data, series, unit = 'percent', description }) {
  const format = unit === 'percent' ? formatPercent : formatRate
  const available = data.some((point) => series.some(({ key }) => Number.isFinite(point[key])))
  return (
    <article className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h3 className="font-semibold text-slate-100">{title}</h3>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
      {available ? (
        <div className="mt-5 h-64 min-w-0 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 10, bottom: 4, left: 4 }}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 4" vertical={false} />
              <XAxis dataKey="time" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={formatTime} tick={{ fill: '#94a3b8', fontSize: 10 }} minTickGap={28} />
              <YAxis domain={[0, unit === 'percent' ? 100 : 'auto']} tickFormatter={format} tick={{ fill: '#94a3b8', fontSize: 10 }} width={unit === 'percent' ? 46 : 82} />
              <Tooltip labelFormatter={formatTime} formatter={(value, name) => [format(value), name]} contentStyle={{ background: '#020617', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }} labelStyle={{ color: '#cbd5e1' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {series.map(({ key, label, color }) => (
                <Line key={key} type="linear" dataKey={key} name={label} stroke={color} strokeWidth={2} connectNulls={false} isAnimationActive={false} dot={data.length < 3 ? { r: 3 } : false} activeDot={{ r: 4 }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-5 flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-800 text-center text-sm text-slate-500">
          Aguardando amostras válidas para o gráfico.
        </div>
      )}
    </article>
  )
}
