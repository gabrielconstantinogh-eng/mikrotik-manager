/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { Shield, ChevronDown, RefreshCw, Plug } from 'lucide-react'

const field = 'min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-blue-500'

export default function SshConnectionPanel({ visible, disabled, onConnect, onManagedConnect }) {
  const [open, setOpen] = useState(false)
  const [equipments, setEquipments] = useState([])
  const [selected, setSelected] = useState('')
  const [port, setPort] = useState('22')
  const [mode, setMode] = useState(null)
  const [humanUser, setHumanUser] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!open || !visible) return
    let cancelled = false
    setLoading(true)
    setError('')
    setEquipments([])
    setMode(null)
    Promise.all([window.api.terminal.connectionMode(), window.api.equipment.list()]).then(([connectionMode, data]) => {
      if (cancelled) return
      if (!Array.isArray(data)) throw new Error('Resposta inválida.')
      if (!['managed-lab', 'managed-primary', 'legacy', 'disabled'].includes(connectionMode)) throw new Error('Modo inválido.')
      setMode(connectionMode)
      setEquipments(data.filter(item => {
        if (!item?.id || typeof item.host !== 'string') return false
        if (connectionMode === 'managed-primary') return item.transport === 'isolated' && item.lifecycleStatus === 'managed' && typeof item.reservationId === 'string' && /^[1-9][0-9]{0,18}$/.test(item.reservationId) && BigInt(item.reservationId)<=9223372036854775807n
        if (connectionMode === 'managed-lab') return String(item.id) === '3' &&
          item.transport === 'isolated' && item.lifecycleStatus === 'managed' && item.reservationId === '4'
        return connectionMode === 'legacy' && typeof item.username === 'string' &&
          item.transport !== 'isolated' && item.administrativeAccess !== false && item.reservationId == null &&
          (item.lifecycleStatus == null || item.lifecycleStatus === 'legacy')
      }).map(item => ({ id: String(item.id), name: String(item.name), host: item.host, username: item.username })))
    }).catch(() => {
      if (!cancelled) setError('Não foi possível carregar os equipamentos.')
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [open, visible, revision])

  const equipment = equipments.find(item => item.id === selected)
  const validPort = /^\d{1,5}$/.test(port) && Number(port) >= 1 && Number(port) <= 65535
  const managed = mode === 'managed-lab' || mode === 'managed-primary'
  const validHuman = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,149}$/.test(humanUser) &&
    !['mkm-maintenance', 'mkm-monitor'].includes(humanUser.toLowerCase())
  const canConnect = !disabled && !loading && Boolean(equipment) &&
    (managed ? validHuman : mode === 'legacy' && validPort)

  function connect() {
    if (!canConnect) return
    if (managed) {
      onManagedConnect({ equipmentId: equipment.id, username: humanUser }, 'SSH · ' + equipment.name)
      setHumanUser('')
    } else {
      onConnect({ equipmentId: equipment.id, expectedHost: equipment.host, expectedUsername: equipment.username, port: Number(port) }, 'SSH · ' + equipment.name)
    }
    setOpen(false)
  }

  return (
    <div className="shrink-0 border-b border-slate-800 bg-slate-900/70">
      <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}
        className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/50">
        <span className="flex items-center gap-2"><Shield size={15} className="text-blue-400" /> Conexão SSH</span>
        <ChevronDown size={15} className={open ? 'rotate-180 transition' : 'transition'} />
      </button>
      {open && (
        <div className="space-y-2 px-4 pb-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-0 flex-1 basis-44 flex-col gap-1 text-xs text-slate-400">
              Equipamento cadastrado
              <select value={selected} onChange={event => { setSelected(event.target.value); setHumanUser('') }} className={field + ' w-full'}>
                <option value="">{loading ? 'Carregando...' : 'Selecione um equipamento'}</option>
                {selected && !equipment && <option value={selected} disabled>Equipamento indisponível</option>}
                {equipments.map(item => <option key={item.id} value={item.id}>{item.name} — {item.host}</option>)}
              </select>
            </label>
            <button type="button" title="Atualizar equipamentos SSH" aria-label="Atualizar equipamentos SSH" disabled={loading}
              onClick={() => setRevision(value => value + 1)} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-40">
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <label className="flex min-w-0 flex-col gap-1 text-xs text-slate-400">Usuário
              {managed ? <input autoComplete="off" maxLength={150} value={humanUser}
                onChange={event => setHumanUser(event.target.value)} placeholder="Seu usuário" className={field + ' w-40'} /> :
                <input readOnly value={equipment?.username || ''} className={field + ' w-28'} />}
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-400">Porta SSH
              <input readOnly={managed} inputMode="numeric" maxLength={5} value={managed ? "22" : port} onChange={event => setPort(event.target.value)} className={field + ' w-20'} />
            </label>
            <button type="button" onClick={connect} disabled={!canConnect}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs text-white hover:bg-blue-500 disabled:opacity-40">
              <Plug size={15} /> Conectar
            </button>
          </div>
          {error && <p className="text-xs text-amber-400">{error}</p>}
          <p className="text-xs text-slate-400">{disabled ? 'Limite de abas atingido.' :
            managed ? 'Gateway administrativo, porta 22. Informe seu usuário RouterOS (o mesmo do WinBox). Digite a senha no terminal quando solicitada ou use sua chave pessoal já autorizada.' :
            mode === 'legacy' ? 'Conexão pelo computador local. Confirme a identidade do roteador e autentique com sua chave SSH ou senha no terminal.' :
            mode === 'disabled' ? 'Gateway SSH de laboratório desabilitado.' : 'Modo de conexão não confirmado.'}</p>
          <p className="text-xs text-slate-500">{managed ? 'A identidade do servidor é verificada automaticamente. O MKM não cadastra nem armazena sua senha ou chave privada.' :
            'A senha cadastrada na API não é recuperada nesta versão. A porta SSH é independente da porta WinBox.'}</p>
        </div>
      )}
    </div>
  )
}
