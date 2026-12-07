
/* eslint-disable react/prop-types */

import {
    ShieldCheck,
    ArrowDown,
    ArrowUp,
    Clock3,
    Activity,
    Network,
    AlertTriangle
  } from 'lucide-react'
  
  import WireGuardStatusBadge from './WireGuardStatusBadge.jsx'
  
  import {
    formatBitRate,
    formatByteCounter,
    formatMonitoringDate,
    formatDuration,
    formatEndpoint
  } from '../shared/utils/monitoringFormatters.js'
  
  const STATUS_INFORMATION = {
    active: {
      label: 'Ativo',
      description: 'Handshake recente na coleta',
      color: 'text-emerald-400'
    },
  
    stale: {
      label: 'Handshake antigo',
      description: 'Último handshake acima de 180 segundos',
      color: 'text-amber-400'
    },
  
    never_connected: {
      label: 'Nunca conectado',
      description: 'Nenhuma conexão confirmada',
      color: 'text-slate-400'
    },
  
    disabled: {
      label: 'Desabilitado',
      description: 'Peer ou interface desabilitada',
      color: 'text-slate-500'
    },
  
    unknown: {
      label: 'Desconhecido',
      description: 'Estado atual indisponível',
      color: 'text-slate-400'
    }
  }
  
  function PeerMetric({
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
  
  function TunnelInformation({ label, children }) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <span className="text-xs text-slate-500">
          {label}
        </span>
  
        <div className="min-w-0 break-all text-sm font-medium text-slate-200">
          {children}
        </div>
      </div>
    )
  }
  
  function MonitoringWireGuardCard({ peer, stale = false }) {
    const fresh = !stale && peer.fresh === true
  
    const status = fresh
      ? peer.status
      : 'unknown'
  
    const statusInfo =
      STATUS_INFORMATION[status] ??
      STATUS_INFORMATION.unknown
  
    const download = peer.traffic?.download
    const upload = peer.traffic?.upload
  
    const ratesAvailable =
      fresh && status !== 'disabled'
  
    const downloadAvailable =
      ratesAvailable && download?.fresh === true
  
    const uploadAvailable =
      ratesAvailable && upload?.fresh === true
  
    const handshakeAge =
      ratesAvailable && status !== 'never_connected'
        ? formatDuration(peer.handshake_age_seconds)
        : '—'
  
    const configuredEndpoint = formatEndpoint(
      peer.endpoint_address,
      peer.endpoint_port
    )
  
    const currentEndpoint = fresh
      ? formatEndpoint(
          peer.current_endpoint_address,
          peer.current_endpoint_port
        )
      : '—'
  
    const keepalive = peer.persistent_keepalive_seconds
  
    const allowedAddresses = Array.isArray(
      peer.allowed_addresses
    )
      ? peer.allowed_addresses
      : []
  
    return (
      <article className="rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-slate-700 sm:p-6">
  
        {/* Identificação do peer */}
  
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="rounded-xl bg-blue-600/10 p-3.5 text-blue-400">
              <ShieldCheck size={27} />
            </div>
  
            <div className="min-w-0">
              <h3 className="wrap-break-word text-lg font-semibold text-slate-100">
                {peer.name?.trim() ||
                  peer.comment?.trim() ||
                  `Peer #${peer.peer_id}`}
              </h3>
  
              <p className="mt-1 text-xs text-slate-400">
                Interface: {peer.interface_name}
              </p>
  
              {peer.name && peer.comment && (
                <p className="mt-2 text-xs text-slate-500">
                  {peer.comment}
                </p>
              )}
            </div>
          </div>
  
          <WireGuardStatusBadge status={status} />
        </div>
  
        {/* Indicadores principais */}
  
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <PeerMetric
            title="Download"
            value={formatBitRate(
              downloadAvailable ? download.value : null
            )}
            description="Taxa de recepção do peer"
            icon={ArrowDown}
            color={
              downloadAvailable
                ? 'text-emerald-400'
                : 'text-slate-500'
            }
            collectedAt={
              downloadAvailable
                ? download.collected_at
                : null
            }
          />
  
          <PeerMetric
            title="Upload"
            value={formatBitRate(
              uploadAvailable ? upload.value : null
            )}
            description="Taxa de transmissão do peer"
            icon={ArrowUp}
            color={
              uploadAvailable
                ? 'text-blue-400'
                : 'text-slate-500'
            }
            collectedAt={
              uploadAvailable
                ? upload.collected_at
                : null
            }
          />
  
          <PeerMetric
            title="Idade do handshake"
            value={handshakeAge}
            description="Tempo decorrido na última coleta"
            icon={Clock3}
            color={
              handshakeAge !== '—'
                ? statusInfo.color
                : 'text-slate-500'
            }
            collectedAt={
              handshakeAge !== '—'
                ? peer.last_seen_at
                : null
            }
          />
  
          <PeerMetric
            title="Estado do peer"
            value={statusInfo.label}
            description={statusInfo.description}
            icon={Activity}
            color={statusInfo.color}
            collectedAt={
              fresh ? peer.last_seen_at : null
            }
          />
        </div>
  
        {/* Tráfego acumulado e informações do handshake */}
  
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
            <h4 className="text-sm font-semibold">
              Tráfego acumulado do peer
            </h4>
  
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  <ArrowDown
                    size={15}
                    className="text-emerald-400"
                  />
  
                  RX acumulado
                </p>
  
                <p className="mt-2 text-xl font-semibold text-emerald-400">
                  {formatByteCounter(
                    fresh ? peer.rx_bytes : null
                  )}
                </p>
              </div>
  
              <div>
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  <ArrowUp
                    size={15}
                    className="text-blue-400"
                  />
  
                  TX acumulado
                </p>
  
                <p className="mt-2 text-xl font-semibold text-blue-400">
                  {formatByteCounter(
                    fresh ? peer.tx_bytes : null
                  )}
                </p>
              </div>
            </div>
  
            <p className="mt-4 text-xs text-slate-500">
              Contadores acumulados fornecidos pelo RouterOS.
            </p>
          </section>
  
          <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold">
                Último handshake
              </h4>
  
              <Clock3
                size={19}
                className={statusInfo.color}
              />
            </div>
  
            <p className={`mt-5 text-xl font-semibold ${statusInfo.color}`}>
              {fresh && peer.last_handshake_at
                ? formatMonitoringDate(peer.last_handshake_at)
                : '—'}
            </p>
  
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Horário do último handshake conhecido na observação
              retornada pelo Monitoring Engine.
            </p>
          </section>
        </div>
  
        {/* Informações do túnel */}
  
        <section className="mt-5 rounded-xl border border-slate-800 bg-slate-950/60 p-5">
          <div className="mb-6 flex items-center gap-3">
            <Network size={20} className="text-blue-400" />
  
            <h4 className="text-sm font-semibold">
              Informações do túnel
            </h4>
          </div>
  
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
            <TunnelInformation label="Endpoint configurado">
              {configuredEndpoint}
            </TunnelInformation>
  
            <TunnelInformation label="Endpoint atual">
              {currentEndpoint}
            </TunnelInformation>
  
            <TunnelInformation label="Interface WireGuard">
              {peer.interface_name}
            </TunnelInformation>
  
            <TunnelInformation label="Persistent keepalive">
              {keepalive === 0
                ? 'Desabilitado'
                : formatDuration(keepalive)}
            </TunnelInformation>
  
            <TunnelInformation label="Identificador do peer">
              #{peer.peer_id}
            </TunnelInformation>
  
            <TunnelInformation label="Primeira descoberta">
              {formatMonitoringDate(peer.first_seen_at)}
            </TunnelInformation>
          </div>
  
          {/* Redes permitidas */}
  
          <div className="mt-6">
            <p className="mb-3 text-xs text-slate-400">
              Allowed addresses
            </p>
  
            <div className="flex flex-wrap gap-2">
              {allowedAddresses.map((address, index) => (
                <span
                  key={`${address}-${index}`}
                  className="break-all rounded-md border border-blue-500/20 bg-blue-600/10 px-3 py-1.5 font-mono text-xs text-blue-400"
                >
                  {address}
                </span>
              ))}
  
              {allowedAddresses.length === 0 && (
                <span className="text-xs text-slate-500">
                  Nenhum endereço informado.
                </span>
              )}
            </div>
          </div>
        </section>
  
        {/* Estado do handshake */}
  
        {status === 'stale' && (
          <div className="mt-5 flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
            <AlertTriangle
              size={19}
              className="shrink-0 text-amber-400"
            />
  
            <div>
              <p className="text-xs font-semibold text-amber-400">
                Handshake antigo
              </p>
  
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                O peer não realizou um handshake recente.
                Isso pode ocorrer quando não existe tráfego
                e não comprova, isoladamente, uma queda do túnel.
              </p>
            </div>
          </div>
        )}
  
        {!fresh && (
          <div className="mt-5 flex items-start gap-3 rounded-lg border border-slate-700 bg-slate-800/30 p-4">
            <AlertTriangle
              size={18}
              className="shrink-0 text-slate-400"
            />
  
            <p className="text-xs leading-relaxed text-slate-400">
              Não existe uma observação recente e confiável.
              As métricas atuais foram ocultadas. As configurações
              exibidas pertencem ao último inventário conhecido.
            </p>
          </div>
        )}
  
        {/* Rodapé */}
  
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <span className="flex items-center gap-2 text-xs text-slate-500">
            <Clock3 size={15} />
  
            Última observação:
            {' '}
            {formatMonitoringDate(peer.last_seen_at)}
          </span>
  
          <span className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck size={15} />
            WireGuard · RouterOS
          </span>
        </div>
      </article>
    )
  }
  
  export default MonitoringWireGuardCard  