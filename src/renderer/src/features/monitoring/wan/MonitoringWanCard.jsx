/* eslint-disable react/prop-types */
import {
    Globe,
    ArrowDown,
    ArrowUp,
    Activity,
    ChartNoAxesColumn,
    Clock3,
    AlertTriangle,
    Bell,
    BellOff,
    ShieldCheck
  } from 'lucide-react'
  
  import InterfaceStatusBadge from '../shared/components/InterfaceStatusBadge.jsx'
  
  import {
    formatBitRate,
    formatByteCounter,
    formatMonitoringDate,
    INTERFACE_CLASSIFICATIONS
  } from '../shared/utils/monitoringFormatters.js'
  
  function formatMetric(value, unit) {
    if (!Number.isFinite(value) || value < 0) return '—'
  
    return `${value.toLocaleString('pt-BR', {
      maximumFractionDigits: 2
    })}${unit === '%' ? '%' : ` ${unit}`}`
  }
  
  function MetricTile({
    title,
    value,
    description,
    icon: Icon,
    color,
    collectedAt
  }) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {title}
          </span>
  
          <Icon size={19} className={color} />
        </div>
  
        <p className={`mt-4 wrap-break-word text-2xl font-bold ${color}`}>
          {value}
        </p>
  
        <p className="mt-2 text-xs text-slate-500">
          {description}
        </p>
  
        {collectedAt && (
          <p className="mt-3 border-t border-slate-800 pt-2 text-xs text-slate-500">
            Coleta: {formatMonitoringDate(collectedAt)}
          </p>
        )}
      </div>
    )
  }
  
  function MonitoringWanCard({ link, stale = false }) {
    const interfaceFresh = !stale && link.fresh === true
  
    const operational =
      interfaceFresh &&
      link.operational_status === 'up'
  
    const download = link.traffic?.download
    const upload = link.traffic?.upload
    const probe = link.probe
  
    const downloadAvailable =
      operational && download?.fresh === true
  
    const uploadAvailable =
      operational && upload?.fresh === true
  
    const probeAvailable =
      operational && probe?.fresh === true
  
    const latency = probeAvailable
      ? probe.latency_avg_ms
      : null
  
    const packetLoss = probeAvailable
      ? probe.packet_loss_percent
      : null
  
    const validPackets =
      probeAvailable &&
      Number.isInteger(probe.packets_sent) &&
      Number.isInteger(probe.packets_received) &&
      probe.packets_sent > 0 &&
      probe.packets_received >= 0 &&
      probe.packets_received <= probe.packets_sent
  
    const sent = validPackets
      ? probe.packets_sent
      : null
  
    const received = validPackets
      ? probe.packets_received
      : null
  
    const lost = validPackets
      ? sent - received
      : null
  
    const receivedPercentage = validPackets
      ? received / sent * 100
      : 0
  
    const diagnosticLabels = {
      online: 'Sondagem bem-sucedida',
      degraded: 'Sondagem com perda parcial',
      offline: 'Sondagem sem respostas',
      unknown: 'Sondagem indisponível'
    }
  
    const diagnosticColors = {
      online: 'text-emerald-400',
      degraded: 'text-amber-400',
      offline: 'text-red-400',
      unknown: 'text-slate-400'
    }
  
    const diagnosticStatus = probeAvailable
      ? probe.diagnostic_status
      : 'unknown'
  
    const latencyColor = latency === null
      ? 'text-slate-500'
      : latency >= 150
        ? 'text-red-400'
        : latency >= 100
          ? 'text-amber-400'
          : 'text-emerald-400'
  
    const lossColor = packetLoss === null
      ? 'text-slate-500'
      : packetLoss === 100
        ? 'text-red-400'
        : packetLoss > 0
          ? 'text-amber-400'
          : 'text-emerald-400'
  
    const pathVerified = link.path_verified === true
  
    const internetLabels = {
      online: 'Disponível',
      offline: 'Indisponível',
      degraded: 'Degradada',
      unknown: 'Desconhecida'
    }
  
    return (
      <article className="rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-slate-700 sm:p-6">
        {/* Identificação do link */}
  
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="rounded-xl bg-blue-600/10 p-3.5 text-blue-400">
              <Globe size={26} />
            </div>
  
            <div className="min-w-0">
              <h3 className="wrap-break-word text-lg font-semibold text-slate-100">
                {link.comment?.trim() || link.name}
              </h3>
  
              <p className="mt-1 text-xs text-slate-400">
                {link.name} · {INTERFACE_CLASSIFICATIONS[link.classification] ?? 'WAN'}
              </p>
            </div>
          </div>
  
          <InterfaceStatusBadge
            status={
              interfaceFresh
                ? link.operational_status
                : 'unknown'
            }
          />
        </div>
  
        {/* Indicadores principais */}
  
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricTile
            title="Download"
            value={formatBitRate(
              downloadAvailable ? download.value : null
            )}
            description="Taxa de recepção"
            icon={ArrowDown}
            color="text-emerald-400"
            collectedAt={
              downloadAvailable
                ? download.collected_at
                : null
            }
          />
  
          <MetricTile
            title="Upload"
            value={formatBitRate(
              uploadAvailable ? upload.value : null
            )}
            description="Taxa de transmissão"
            icon={ArrowUp}
            color="text-blue-400"
            collectedAt={
              uploadAvailable
                ? upload.collected_at
                : null
            }
          />
  
          <MetricTile
            title="Latência média"
            value={formatMetric(latency, 'ms')}
            description="Resposta média da sondagem"
            icon={Activity}
            color={latencyColor}
            collectedAt={
              probeAvailable ? probe.collected_at : null
            }
          />
  
          <MetricTile
            title="Perda de pacotes"
            value={formatMetric(packetLoss, '%')}
            description="Perda registrada na sondagem"
            icon={ChartNoAxesColumn}
            color={lossColor}
            collectedAt={
              probeAvailable ? probe.collected_at : null
            }
          />
        </div>
  
        {/* Diagnóstico e contadores acumulados */}
  
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold">
                Resultado da sondagem
              </h4>
  
              <span className={`text-xs ${
                diagnosticColors[diagnosticStatus] ??
                diagnosticColors.unknown
              }`}>
                {diagnosticLabels[diagnosticStatus] ??
                  diagnosticLabels.unknown}
              </span>
            </div>
  
            {validPackets ? (
              <>
                <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${receivedPercentage}%` }}
                  />
  
                  <div
                    className="h-full bg-red-500 transition-all duration-500"
                    style={{ width: `${100 - receivedPercentage}%` }}
                  />
                </div>
  
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      Enviados
                    </p>
                    <p className="mt-1 text-xl font-semibold">
                      {sent}
                    </p>
                  </div>
  
                  <div>
                    <p className="text-xs text-slate-500">
                      Recebidos
                    </p>
                    <p className="mt-1 text-xl font-semibold text-emerald-400">
                      {received}
                    </p>
                  </div>
  
                  <div>
                    <p className="text-xs text-slate-500">
                      Perdidos
                    </p>
                    <p className="mt-1 text-xl font-semibold text-red-400">
                      {lost}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p className="mt-5 text-xs text-slate-500">
                Aguardando uma sondagem válida e recente.
              </p>
            )}
          </section>
  
          <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
            <h4 className="text-sm font-semibold">
              Tráfego acumulado da interface
            </h4>
  
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  <ArrowDown size={15} className="text-emerald-400" />
                  RX acumulado
                </p>
  
                <p className="mt-2 text-xl font-semibold text-emerald-400">
                  {formatByteCounter(
                    interfaceFresh ? link.rx_bytes : null
                  )}
                </p>
              </div>
  
              <div>
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  <ArrowUp size={15} className="text-blue-400" />
                  TX acumulado
                </p>
  
                <p className="mt-2 text-xl font-semibold text-blue-400">
                  {formatByteCounter(
                    interfaceFresh ? link.tx_bytes : null
                  )}
                </p>
              </div>
            </div>
  
            <p className="mt-4 text-xs text-slate-500">
              Contadores do RouterOS, não limitados a um período.
            </p>
          </section>
        </div>
  
        {/* Validação do caminho WAN */}
  
        {!pathVerified ? (
          <div className="mt-5 flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
            <AlertTriangle
              size={19}
              className="shrink-0 text-amber-400"
            />
  
            <div>
              <p className="text-xs font-semibold text-amber-400">
                Caminho WAN não homologado
              </p>
  
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                As sondagens são diagnósticas. A disponibilidade
                individual do provedor permanece desconhecida.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex items-center gap-3 rounded-lg border border-slate-800 p-4">
            <ShieldCheck
              size={19}
              className="text-blue-400"
            />
  
            <div>
              <p className="text-xs text-slate-400">
                Disponibilidade da internet
              </p>
  
              <p className="mt-1 text-sm font-medium">
                {operational && probeAvailable
                  ? internetLabels[link.internet_status] ?? 'Desconhecida'
                  : 'Desconhecida'}
              </p>
            </div>
          </div>
        )}
  
        {/* Rodapé */}
  
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <span className="flex items-center gap-2 text-xs text-slate-500">
            <Clock3 size={15} />
            Última observação: {formatMonitoringDate(link.last_seen_at)}
          </span>
  
          <span className={`flex items-center gap-2 text-xs ${
            link.alerts_enabled
              ? 'text-blue-400'
              : 'text-slate-500'
          }`}>
            {link.alerts_enabled
              ? <Bell size={15} />
              : <BellOff size={15} />}
  
            {link.alerts_enabled
              ? 'Alertas habilitados'
              : 'Alertas desabilitados'}
          </span>
        </div>
      </article>
    )
  }
  
  export default MonitoringWanCard  