/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Settings, ShieldCheck, Lock, Save, RefreshCw, Clock3 } from 'lucide-react'
import { monitoringService } from '../shared/services/monitoringService.js'
import { formatMonitoringDate } from '../shared/utils/monitoringFormatters.js'
import { buildSettingsPayload, settingsDraft, settingsChanged, sameEditableSettings, configError, isUncertainWrite } from './monitoringConfiguration.js'
import { ConfigToggle, ConfigMessage, ConfigLoading, configButton, configPrimary, configInput, configSection } from './MonitoringConfigUI.jsx'

function SettingsEditor({ original, equipmentId, onSaved, reload }) {
  const [baseline, setBaseline] = useState(original)
  const [draft, setDraft] = useState(() => settingsDraft(original))
  const [saving, setSaving] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const busy = useRef(false)
  const dirty = settingsChanged(draft, baseline)
  const fields = [
    ['Recursos do sistema', baseline.resource_interval_seconds],
    ['Interfaces', baseline.interface_interval_seconds],
    ['Links WAN', baseline.link_interval_seconds],
    ['WireGuard', baseline.wireguard_interval_seconds]
  ]

  function change(field, value) {
    setDraft((old) => ({ ...old, [field]: value }))
    setError('')
    setSuccess('')
  }

  async function save(event) {
    event.preventDefault()
    if (busy.current || blocked || (baseline.configured && !dirty)) return
    let payload
    try { payload = buildSettingsPayload(draft, baseline) } catch (err) { setError(err.message); return }
    busy.current = true
    setSaving(true)
    setError('')
    setSuccess('')
    // A senha não permanece no formulário depois da tentativa de gravação.
    setDraft((old) => ({ ...old, password: '' }))
    let attemptedWrite = false
    try {
      const latest = await monitoringService.getSettings(equipmentId)
      if (!sameEditableSettings(latest, baseline)) {
        setBlocked(true)
        setError('A configuração mudou desde a abertura da tela. Recarregue antes de salvar.')
        return
      }
      attemptedWrite = true
      const result = await monitoringService.updateSettings(equipmentId, payload)
      if (result?.equipment_id !== equipmentId || result.configured !== true) throw new Error('Resposta inválida.')
      setBaseline(result)
      setDraft(settingsDraft(result))
      setSuccess('Configuração salva. Aguarde as próximas coletas para atualizar o estado do equipamento.')
      onSaved?.()
    } catch (err) {
      setError(configError(err, attemptedWrite))
      if (attemptedWrite && isUncertainWrite(err)) setBlocked(true)
    } finally {
      if (payload) delete payload.password
      busy.current = false
      setSaving(false)
    }
  }

  return <>
    <section className={configSection}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h3 className="flex items-center gap-3 text-lg font-semibold"><Settings size={21} className="text-blue-400" />Configurações de monitoramento</h3><button type="button" className={configButton} onClick={reload} disabled={saving}><RefreshCw size={15} />{dirty ? 'Descartar e recarregar' : 'Recarregar'}</button></div>
      <p className="mb-5 text-xs text-slate-500">{baseline.configured ? 'Configuração cadastrada' : 'Monitoramento ainda não configurado'} · Atualização do registro: {formatMonitoringDate(baseline.updated_at)}</p>
      <form onSubmit={save} autoComplete="off">
        <fieldset disabled={saving || blocked} className="min-w-0 space-y-6">
          <ConfigToggle checked={draft.enabled} onChange={(value) => change('enabled', value)} label="Monitoramento habilitado" description="Autoriza a coleta automática e o processamento de incidentes pela VPS." />
          {baseline.enabled && !draft.enabled && <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-400">Ao salvar desabilitado, as próximas coletas serão interrompidas. O histórico e a credencial não serão apagados.</p>}
          <div className="border-t border-slate-800 pt-5"><h4 className="mb-4 flex items-center gap-2 text-sm font-semibold"><Lock size={17} className="text-blue-400" />Credenciais REST</h4>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs text-slate-400">Usuário REST<input className={configInput} value={draft.username} maxLength={150} onChange={(e) => change('username', e.target.value)} autoComplete="off" required /></label>
              <label className="text-xs text-slate-400">Porta HTTPS<input type="number" min="1" max="65535" step="1" className={configInput} value={draft.restPort} onChange={(e) => change('restPort', e.target.value)} required /></label>
            </div>
            <label className="mt-4 block text-xs text-slate-400">Nova senha REST<input type="password" className={configInput} value={draft.password} maxLength={256} autoComplete="new-password" onChange={(e) => change('password', e.target.value)} placeholder={baseline.has_password ? 'Deixe em branco para preservar a senha' : 'Informe a senha do usuário de monitoramento'} /></label>
            <div className="mt-3 flex items-center gap-2 text-xs"><ShieldCheck size={16} className={baseline.has_password ? 'text-emerald-400' : 'text-slate-500'} /><span className={baseline.has_password ? 'text-emerald-400' : 'text-slate-500'}>{baseline.has_password ? 'Credencial criptografada já cadastrada' : 'Nenhuma credencial armazenada'}</span></div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">A senha atual nunca é retornada. Uma nova senha substitui a anterior. Utilize o usuário REST de monitoramento com permissões restritas e HTTPS válido. Salvar não testa a conexão; o resultado será observado na próxima coleta.</p>
          </div>
        </fieldset>
        <ConfigMessage error={error} success={success} />
        {blocked && <p className="text-xs text-amber-400">Recarregue antes de realizar outra tentativa. A edição foi bloqueada para evitar uma gravação sobre dados incertos.</p>}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-800 pt-4"><button type="button" className={configButton} disabled={saving || blocked || !dirty} onClick={() => { setDraft(settingsDraft(baseline)); setError(''); setSuccess('') }}>Cancelar alterações</button><button type="submit" className={configPrimary} disabled={saving || blocked || (baseline.configured && !dirty)}>{saving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}{saving ? 'Salvando...' : 'Salvar configurações'}</button></div>
      </form>
    </section>
    <section className={configSection}><h3 className="mb-4 flex items-center gap-3 font-semibold"><Clock3 size={20} className="text-blue-400" />Intervalos de coleta</h3><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{fields.map(([name, value]) => <div key={name} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4"><p className="text-xs text-slate-400">{name}</p><p className="mt-3 text-2xl font-semibold text-slate-200">{value ?? '—'} <span className="text-xs font-normal text-slate-500">segundos</span></p></div>)}</div><p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Lock size={14} />Somente leitura. O endpoint atual não permite alterar os intervalos.</p></section>
  </>
}

function MonitoringSettingsForm({ equipmentId, onSaved }) {
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState({ revision: -1, data: null, error: '' })
  const reload = () => setRevision((n) => n + 1)
  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      try {
        const data = await monitoringService.getSettings(equipmentId)
        if (data?.equipment_id !== equipmentId || typeof data.enabled !== 'boolean' || typeof data.has_password !== 'boolean' || typeof data.username !== 'string' || !Number.isInteger(data.rest_port)) throw new Error('Resposta inválida.')
        if (active) setState({ revision, data, error: '' })
      } catch (err) {
        if (active) setState({ revision, data: null, error: configError(err) })
      }
    }, 0)
    return () => { active = false; clearTimeout(timer) }
  }, [equipmentId, revision])
  if (state.revision !== revision) return <section className={configSection}><ConfigLoading /></section>
  if (!state.data) return <section className={configSection}><ConfigMessage error={state.error} /><button type="button" className={configButton} onClick={reload}>Tentar novamente</button></section>
  return <SettingsEditor key={revision} original={state.data} equipmentId={equipmentId} reload={reload} onSaved={onSaved} />
}
export default MonitoringSettingsForm
