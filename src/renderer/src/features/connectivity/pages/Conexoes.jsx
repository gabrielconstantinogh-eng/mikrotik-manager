import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { buildConnectionCards, humanSshUsername, managedSshTabRequest } from '../utils/connectionCards.mjs'

import {
  Router,
  Wifi,
  WifiOff,
  Activity,
  RefreshCw,
  Clock3,
  CircleCheck,
  CircleX,
  PlugZap,
  Search,
  ShieldCheck,
  TerminalIcon,
  CircleHelp
} from 'lucide-react'

import Header from '../../../shared/components/Header.jsx'
import StatCard from '../../../shared/components/StatCard.jsx'

const REFRESH_INTERVAL = 30000

function formatTime(date) {
  if (!date) return 'Aguardando verificação'

  return new Date(date).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

function EquipmentCard({ equipment, onConnect, connecting, onSsh, busy }) {
  const [sshOpen, setSshOpen] = useState(false)
  const [username, setUsername] = useState('')
  const online = equipment.status === 'online'
  const unknown = equipment.status === 'unknown'
  const managed = equipment.managed
  const direct = equipment.source === 'direct'
  const statusText = unknown ? 'SEM DADOS' : online ? 'ONLINE' : 'OFFLINE'
  function submitSsh(event) {
    event.preventDefault()
    if (!equipment.canSsh || !humanSshUsername(username)) return
    if (onSsh(equipment, username)) { setUsername(''); setSshOpen(false) }
  }

  const statusColor = unknown ? 'text-slate-400' : online ? 'text-emerald-400' : 'text-red-400'

  const statusBackground = unknown ? 'bg-slate-800 border-slate-700' : online
    ? 'bg-emerald-500/10 border-emerald-500/20'
    : 'bg-red-500/10 border-red-500/20'

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-slate-700">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-xl bg-blue-600/10 p-3 text-blue-400">
            <Router size={22} />
          </div>

          <div className="min-w-0">
            <h3 className="truncate font-semibold text-slate-100">{equipment.name}</h3>

            <p className="mt-1 truncate text-xs text-slate-400">{equipment.host}</p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${statusBackground} ${statusColor}`}
        >
          {statusText}
        </span>
      </div>

      {managed ? <div className="my-5 space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
        <p className="flex items-center gap-2 text-sm font-medium text-blue-400"><ShieldCheck size={16} /> Gateway administrativo</p>
        <p className="text-xs text-slate-400">Status do monitoramento da VPS; portas administrativas não verificadas diretamente.</p>
        <p className="text-xs text-slate-500">{equipment.canWinbox || equipment.canSsh ? 'A autorização será verificada ao conectar.' : 'Acesso gerenciado indisponível neste ambiente ou estado do equipamento.'}</p>
      </div> : <div className="my-5 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Activity size={15} />
            Ping
          </div>

          <p
            className={`mt-2 text-sm font-semibold ${equipment.ping?.online ? 'text-emerald-400' : 'text-slate-500'}`}
          >
            {!direct ? 'Não verificado' : equipment.ping?.online ? `${equipment.ping.latencyMs ?? '—'} ms` : 'Sem resposta'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <PlugZap size={15} />
            WinBox TCP
          </div>

          <p
            className={`mt-2 text-sm font-semibold ${!direct ? 'text-slate-500' : equipment.winbox?.open ? 'text-emerald-400' : 'text-red-400'}`}
          >
            {!direct ? 'Não verificado' : equipment.winbox?.open
              ? `Porta ${equipment.winbox.port} aberta`
              : `Porta ${equipment.winbox?.port ?? 8291} sem resposta`}
          </p>
        </div>
      </div>}

      {direct && !equipment.ping?.online && equipment.winbox?.open && (
        <p className="mb-4 text-xs text-amber-400">
          ICMP sem resposta, mas o WinBox está acessível.
        </p>
      )}

      {direct && equipment.ping?.online && !equipment.winbox?.open && (
        <p className="mb-4 text-xs text-amber-400">
          Equipamento responde ao ping, mas o WinBox está indisponível.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Clock3 size={14} />
          {formatTime(equipment.checkedAt)}
        </div>

        <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onConnect(equipment)}
          disabled={!equipment.canWinbox || busy}
          title={equipment.canWinbox ? 'Abrir conexão no WinBox' : 'WinBox indisponível'}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
        >
          {connecting ? <RefreshCw size={15} className="animate-spin" /> : <PlugZap size={15} />}
          {connecting ? 'Abrindo...' : 'WinBox'}
        </button>
        {managed && <button type="button" disabled={!equipment.canSsh} aria-expanded={sshOpen && equipment.canSsh} onClick={() => {setSshOpen(value => !value);setUsername('')}} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"><TerminalIcon size={15} /> SSH</button>}
        </div>
      </div>
      {managed && sshOpen && equipment.canSsh && <form onSubmit={submitSsh} className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-slate-800 p-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-slate-400">Usuário RouterOS
          <input autoComplete="off" maxLength={150} value={username} onChange={event => setUsername(event.target.value)} placeholder="Mesmo usuário do WinBox" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-blue-500" />
        </label>
        <button type="submit" disabled={!humanSshUsername(username)} className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white hover:bg-blue-500 disabled:opacity-40">Abrir terminal</button>
        <button type="button" onClick={() => {setSshOpen(false);setUsername('')}} className="px-2 py-2 text-xs text-slate-400">Cancelar</button>
        <p className="w-full text-xs text-slate-500">A senha será solicitada no terminal SSH. Não será cadastrada pelo MKM.</p>
      </form>}
    </article>
  )
}

function Conexoes() {
  const { openManagedSshTab } = useOutletContext()
  const [equipments, setEquipments] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [lastUpdate, setLastUpdate] = useState(null)
  const [search, setSearch] = useState('')
  const [connectingId, setConnectingId] = useState(null)
  const [connectionMessage, setConnectionMessage] = useState(null)

  const runningRef = useRef(false)
  const launchingRef = useRef(false)
  const messageTimeoutRef = useRef(null)

  const handleConnect = useCallback(
    async (equipment) => {
      if (launchingRef.current || !equipment.canWinbox) return
      launchingRef.current = true
      const equipmentId = equipment.id

      // Remove qualquer temporizador anterior.
      if (messageTimeoutRef.current) {
        clearTimeout(messageTimeoutRef.current)
        messageTimeoutRef.current = null
      }

      setConnectingId(equipmentId)
      setConnectionMessage(null)

      try {
        const result = await window.api.winbox.open(equipmentId)

        if (result?.success !== true || typeof result.sessionId !== 'string') throw new Error('Abertura não confirmada.')
        setConnectionMessage({
          type: 'success',
          sessionId: result.sessionId,
          text: 'WinBox iniciado. Autentique-se na janela com suas credenciais.'
        })
      } catch (err) {
        const errorMessage = {
          type: 'error',
          text: err.message || 'Não foi possível iniciar o WinBox.'
        }

        setConnectionMessage(errorMessage)

        // Remove a mensagem de erro após 5 segundos.
        messageTimeoutRef.current = setTimeout(() => {
          setConnectionMessage((current) => (current === errorMessage ? null : current))

          messageTimeoutRef.current = null
        }, 5000)
      } finally {
        launchingRef.current = false
        setConnectingId(null)
      }
    },
    []
  )

  useEffect(() => {
    const unsubscribe = window.api.winbox.onClosed(({ sessionId }) => {
      setConnectionMessage((current) => (current?.sessionId === sessionId ? null : current))
    })

    return () => {
      unsubscribe()

      if (messageTimeoutRef.current) {
        clearTimeout(messageTimeoutRef.current)
      }
    }
  }, [])

  function handleSsh(equipment, username) {
    try {
      openManagedSshTab(managedSshTabRequest(equipment, username))
      return true
    } catch (err) {
      setConnectionMessage({type:'error',text:err.message || 'Não foi possível abrir o terminal.'})
      return false
    }
  }

  const refresh = useCallback(async () => {
    if (runningRef.current) return

    runningRef.current = true
    setRefreshing(true)

    try {
      const [inventory, winboxMode, sshMode] = await Promise.all([
        window.api.equipment.list(), window.api.winbox.connectionMode(), window.api.terminal.connectionMode()
      ])
      if (!Array.isArray(inventory)) throw new Error('Inventário inválido.')
      const [monitoring, directChecks] = await Promise.all([
        inventory.some(item => item?.transport === 'isolated') ? window.api.monitoring.getOverview({limit:100,offset:0}).catch(() => null) : null,
        winboxMode === 'legacy' ? window.api.connectivity.checkAll().catch(() => []) : []
      ])
      setEquipments(buildConnectionCards(inventory,{winboxMode,sshMode,monitoring,directChecks}))
      setLastUpdate(new Date())
      setError('')
    } catch (err) {
      setEquipments(current => current.map(item => ({...item,status:'unknown',checkedAt:null,source:'unknown',ping:null,winbox:null,canWinbox:false,canSsh:false})))
      setError(err.message || 'Não foi possível verificar os equipamentos.')
    } finally {
      runningRef.current = false
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    refresh()

    const interval = setInterval(refresh, REFRESH_INTERVAL)

    return () => clearInterval(interval)
  }, [refresh])

  const onlineCount = equipments.filter(
    (equipment) => equipment.status === 'online'
  ).length

  const offlineCount = equipments.filter(equipment => equipment.status === 'offline').length
  const unknownCount = equipments.length - onlineCount - offlineCount

  const filteredEquipments = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return equipments

    return equipments.filter((equipment) =>
      [equipment.name, equipment.host].join(' ').toLowerCase().includes(term)
    )
  }, [equipments, search])

  return (
    <>
      <Header
        title="Conexões"
        description="Acesse seus equipamentos via WinBox ou terminal SSH."
      />

      <p className="mb-5 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-slate-400">Equipamentos gerenciados usam o gateway e o estado de monitoramento da VPS. A disponibilidade exibida não garante a autorização ou a autenticação no RouterOS. Conexões diretas legadas não são realizadas no laboratório.</p>
      <section className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total de equipamentos"
          value={equipments.length}
          description="Equipamentos cadastrados"
          icon={Router}
          iconColor="text-blue-400"
        />

        <StatCard
          title="Online"
          value={onlineCount}
          description="Último estado conhecido"
          icon={Wifi}
          iconColor="text-emerald-400"
        />

        <StatCard
          title="Offline"
          value={offlineCount}
          description="Último estado conhecido"
          icon={WifiOff}
          iconColor="text-red-400"
        />
        <StatCard title="Sem dados" value={unknownCount} description="Estado não confirmado" icon={CircleHelp} iconColor="text-slate-400" />
      </section>

      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Equipamentos monitorados</h3>

            <p className="mt-1 text-xs text-slate-500">Atualização automática a cada 30 segundos</p>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            Atualizar agora
          </button>
        </div>

        <div className="relative mb-5 max-w-md">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Pesquisar por nome ou IP..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 pl-10 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-blue-500"
          />
        </div>

        {lastUpdate && (
          <p className="mb-4 text-xs text-slate-500">
            Última atualização: {formatTime(lastUpdate)}
          </p>
        )}

        {error && (
          <div className="mb-5 flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
            <CircleX size={18} />
            {error}
          </div>
        )}

        {connectionMessage && (
          <div
            className={`mb-5 flex items-center gap-3 rounded-lg p-4 text-sm ${
              connectionMessage.type === 'success'
                ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                : 'border border-red-500/20 bg-red-500/10 text-red-400'
            }`}
          >
            {connectionMessage.type === 'success' ? (
              <CircleCheck size={18} />
            ) : (
              <CircleX size={18} />
            )}
            {connectionMessage.text}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center">
            <RefreshCw size={25} className="mx-auto animate-spin text-blue-400" />
            <p className="mt-4 text-sm text-slate-400">Verificando equipamentos...</p>
          </div>
        ) : equipments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center">
            <Router size={32} className="mx-auto text-slate-500" />

            <h3 className="mt-4 font-semibold text-slate-300">{error ? 'Inventário indisponível' : 'Nenhum equipamento cadastrado'}</h3>

            <p className="mt-2 text-sm text-slate-500">
              {error ? 'Atualize a lista para tentar novamente.' : 'Provisione seus MikroTiks para começar.'}
            </p>
          </div>
        ) : filteredEquipments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center">
            <Router size={32} className="mx-auto text-slate-500" />

            <h3 className="mt-4 font-semibold text-slate-300">Nenhum equipamento encontrado</h3>

            <p className="mt-2 text-sm text-slate-500">
              Tente pesquisar utilizando outro nome ou endereço IP.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {filteredEquipments.map((equipment) => (
              <EquipmentCard
                key={equipment.id}
                equipment={equipment}
                onConnect={handleConnect}
                onSsh={handleSsh}
                connecting={connectingId === equipment.id}
                busy={connectingId !== null}
              />
            ))}
          </div>
        )}

        <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
          {refreshing ? (
            <>
              <RefreshCw size={14} className="animate-spin" />
              Verificando conectividade...
            </>
          ) : (
            <>
              <CircleCheck size={14} className="text-emerald-500" />
              Consulta periódica enquanto esta página estiver aberta.
            </>
          )}
        </div>
      </section>
    </>
  )
}

export default Conexoes
