/* eslint-disable react/prop-types */
import { useState } from 'react'
import { ArrowDown, ArrowUp, Network } from 'lucide-react'
import { formatBytes, formatRate, getInterfaces } from '../utils/vpsMetrics.mjs'
import VpsLiveChart from './VpsLiveChart.jsx'

const networkSeries = [
  { key: 'rx', label: 'Recepção (RX)', color: '#60a5fa' },
  { key: 'tx', label: 'Transmissão (TX)', color: '#34d399' }
]

export default function VpsNetwork({ data, history }) {
  const [selected, setSelected] = useState('')
  const interfaces = getInterfaces(data)
  const name = interfaces.some((item) => item.name === selected) ? selected : interfaces[0]?.name
  const last = history.at(-1)
  const chart = history.map((point) => ({
    time: point.time,
    rx: point.network[name]?.rx ?? null,
    tx: point.network[name]?.tx ?? null
  }))

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-semibold"><Network size={20} className="text-blue-400" /> Interfaces de rede</h3>
        {interfaces.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-slate-400">
            Interface do gráfico
            <select value={name} onChange={(event) => setSelected(event.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200">
              {interfaces.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {interfaces.length ? (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {interfaces.map((item) => (
              <article key={item.name} className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-5">
                <h4 className="font-semibold">{item.name}</h4>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-xs text-blue-400"><ArrowDown size={14} /> Recepção</p>
                    <p className="mt-2 break-words text-lg font-semibold tabular-nums">{formatRate(last?.network[item.name]?.rx)}</p>
                    <p className="mt-1 break-words text-xs text-slate-500">{formatBytes(item.receivedBytes)} acumulados</p>
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-xs text-emerald-400"><ArrowUp size={14} /> Transmissão</p>
                    <p className="mt-2 break-words text-lg font-semibold tabular-nums">{formatRate(last?.network[item.name]?.tx)}</p>
                    <p className="mt-1 break-words text-xs text-slate-500">{formatBytes(item.transmittedBytes)} acumulados</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <VpsLiveChart title={'Tráfego · ' + name} data={chart} series={networkSeries} unit="rate" description="Taxa média entre coletas distintas; não representa a velocidade contratada." />
        </>
      ) : (
        <p className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-400">{data?.network === null ? 'Métricas de rede indisponíveis.' : 'Nenhuma interface disponível.'}</p>
      )}
      <p className="text-xs leading-relaxed text-slate-500">Os contadores de cada interface são independentes. Não somamos o tráfego Ethernet e WireGuard, pois o túnel pode contabilizar os mesmos dados.</p>
    </section>
  )
}
