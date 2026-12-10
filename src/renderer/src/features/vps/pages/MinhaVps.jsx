/* eslint-disable react/prop-types */
import { Activity, Clock, Cpu, Database, HardDrive, MemoryStick, RefreshCw, ShieldAlert } from 'lucide-react'
import Header from '../../../shared/components/Header.jsx'
import VpsResourceCard from '../components/VpsResourceCard.jsx'
import VpsLiveChart from '../components/VpsLiveChart.jsx'
import VpsNetwork from '../components/VpsNetwork.jsx'
import VpsServices from '../components/VpsServices.jsx'
import { useVpsStatus } from '../hooks/useVpsStatus.js'
import { cpuPercent, formatBytes, formatPercent, formatTime, formatUptime, percent } from '../utils/vpsMetrics.mjs'

const resourceSeries = [
  { key: 'cpu', label: 'CPU', color: '#60a5fa' },
  { key: 'memory', label: 'RAM', color: '#a78bfa' }
]

const errors = {
  401: 'Sua sessão não está disponível. Encerre a sessão e faça login novamente.',
  403: 'Sua conta não possui autorização para consultar a infraestrutura da VPS.',
  429: 'Limite de requisições atingido. A atualização será retomada automaticamente em até um minuto.',
  connection: 'Não foi possível consultar a VPS. Uma nova tentativa será realizada automaticamente.'
}

export default function MinhaVps() {
  const { data, history, refreshing, error, refresh } = useVpsStatus()
  const denied = error === 401 || error === 403
  const cpu = cpuPercent(data?.cpu?.usagePercent)
  const ram = percent(data?.memory?.usedBytes, data?.memory?.totalBytes)
  const disk = percent(data?.disk?.usedBytes, data?.disk?.totalBytes)
  const load = Array.isArray(data?.cpu?.loadAverage) ? data.cpu.loadAverage : []
  const loadLabel = (value) => Number.isFinite(value) ? value.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '—'

  return (
    <>
      <Header title="Minha VPS" description="Acompanhe os recursos e os serviços da infraestrutura que mantém o MikroTik Manager." />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <span className={'h-2 w-2 rounded-full ' + (error ? 'bg-amber-400' : data ? 'bg-emerald-400' : 'bg-slate-500')} />
            {denied ? 'Acesso restrito' : error ? 'Consulta indisponível' : data ? 'Consulta online' : 'Conectando à VPS'}
          </p>
          <p className="mt-1 text-xs text-slate-500">{data ? 'Última coleta: ' + formatTime(data.sampledAt) + ' (hora local)' : 'Atualização automática a cada 5 segundos após a resposta'}</p>
        </div>
        <button type="button" onClick={refresh} disabled={refreshing || denied || error === 429} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-500 hover:text-blue-400 disabled:cursor-not-allowed disabled:opacity-50">
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Atualizando...' : 'Atualizar agora'}
        </button>
      </div>
      {error && (
        <div role="alert" className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300">
          <ShieldAlert size={20} className="shrink-0" />
          <div>{errors[error]}{data && ' Os dados anteriores não estão sendo exibidos como atuais.'}</div>
        </div>
      )}
      {data && !error ? (
        <>
          <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            <VpsResourceCard title="Processador" value={formatPercent(cpu)} description={Number.isFinite(data.cpu.logicalCores) ? data.cpu.logicalCores + ' CPU(s) lógica(s) · amostra de 250 ms' : 'Núcleos indisponíveis'} icon={Cpu} progress={cpu} />
            <VpsResourceCard title="Memória RAM" value={formatPercent(ram)} description={formatBytes(data.memory?.usedBytes) + ' de ' + formatBytes(data.memory?.totalBytes) + ' · ' + formatBytes(data.memory?.availableBytes) + ' disponíveis'} icon={MemoryStick} color="text-violet-400" progress={ram} />
            <VpsResourceCard title="Armazenamento (/)" value={formatPercent(disk)} description={formatBytes(data.disk?.usedBytes) + ' de ' + formatBytes(data.disk?.totalBytes) + ' · ' + formatBytes(data.disk?.availableBytes) + ' disponíveis'} icon={HardDrive} color="text-teal-400" progress={disk} />
            <VpsResourceCard title="Banco de dados" value={formatBytes(data.database?.sizeBytes)} description="Tamanho do banco PostgreSQL utilizado pela API" icon={Database} color="text-cyan-400" />
            <VpsResourceCard title="Tempo de atividade" value={formatUptime(data.uptimeSeconds)} description="Desde a última inicialização do sistema" icon={Clock} color="text-emerald-400" />
            <VpsResourceCard title="Load average" value={loadLabel(load[0])} description={'1 min · 5 min: ' + loadLabel(load[1]) + ' · 15 min: ' + loadLabel(load[2])} icon={Activity} color="text-amber-400" />
          </section>
          <div className="mb-6">
            <VpsLiveChart title="Utilização de recursos" data={history} series={resourceSeries} description="CPU e RAM · últimas 120 amostras mantidas apenas nesta tela." />
          </div>
          <div className="grid grid-cols-1 items-start gap-6 2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <VpsNetwork data={data} history={history} />
            <VpsServices data={data.services} />
          </div>
          <p className="mt-6 text-xs text-slate-500">Dados somente de leitura. Os gráficos começam quando esta página é aberta e não representam um histórico armazenado no servidor.</p>
        </>
      ) : !error ? (
        <div role="status" className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">Carregando indicadores da VPS...</div>
      ) : null}
    </>
  )
}
