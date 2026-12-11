import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { open, unlink } from 'node:fs/promises'
import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'
import { API_ENVIRONMENT } from '../../shared/http/apiClient.js'
import { reservationId, newReservation, pageOffset, publicReservation, createReadBudget } from './provisioningContract.mjs'

const windows = new Map()
const withoutHash = value => { try { const url = new URL(value); url.hash = ''; return url.href } catch { return null } }
export function registerProvisioningWindow(owner, url) {
  windows.set(owner.id, withoutHash(url))
  owner.once('destroyed', () => windows.delete(owner.id))
}
const environment = () => API_ENVIRONMENT
const provisioningMode = () => environment().name === 'lab' ? 'lab' : !app.isPackaged && process.env.MKM_PROVISIONING_PRIMARY === '1' ? 'production' : 'disabled'
function guard(event, requireEnabled = true) {
  const frame = event.senderFrame
  if (!windows.has(event.sender.id) || !frame || frame.parent !== null || withoutHash(frame.url) !== windows.get(event.sender.id)) throw new Error('Origem não autorizada.')
  if (requireEnabled && provisioningMode() === 'disabled') throw new Error('Provisionamento desabilitado neste ambiente.')
}
const listBudget = createReadBudget(20)
const statusBudget = createReadBudget(24)
let creating = false
let decommissionBusy = false
const decommissionReadBudget = createReadBudget(24)
const maintenanceReadBudget = createReadBudget(24)
function readDecommission(result,key){
  if(result?.id!==key||!['not_requested','pending','isolating','archived','purged'].includes(result.status))throw Error('Estado não confirmado. Consulte antes de repetir.')
  return {id:key,status:result.status,...(typeof result.address_released==='boolean'?{address_released:result.address_released}:{})}
}
export function registerProvisioningHandlers() {
  ipcMain.handle('provisioning:environment', event => { guard(event, false); return provisioningMode() })
  ipcMain.handle('provisioning:list', async (event, offset = 0) => {
    guard(event)
    listBudget()
    const page = await authenticatedApiRequest(`/provisioning/reservations?limit=10&offset=${pageOffset(offset)}`)
    if (!Array.isArray(page?.items) || page.items.length > 10) throw new Error('Lista de reservas inválida.')
    return {items: page.items.map(publicReservation), hasMore: page.pagination?.has_more === true}
  })
  ipcMain.handle('provisioning:status', async (event, id) => {
    guard(event)
    statusBudget()
    return publicReservation(await authenticatedApiRequest(`/provisioning/bootstrap/${reservationId(id)}`))
  })
  ipcMain.handle('provisioning:create-export', async (event, data) => {
    guard(event)
    const body = newReservation(data)
    if (creating) throw new Error('Geração já em andamento.')
    creating = true
    let file, target, created = false, sent = false, completed = false
    try {
      const result = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), {title: 'Salvar script confidencial do MikroTik', defaultPath: 'mkm-provisionamento.rsc', filters: [{name:'RouterOS script',extensions:['rsc']}]})
      if (result.canceled || !result.filePath) return {status:'cancelled'}
      guard(event)
      target = result.filePath
      if (!target.toLowerCase().endsWith('.rsc')) throw new Error('Escolha um arquivo .rsc.')
      file = await open(target,'wx',0o600)
      created = true
      sent = true
      const row = await authenticatedApiRequest('/provisioning/bootstrap/scripts',{method:'POST',body})
      if (typeof row?.script !== 'string' || !row.script || Buffer.byteLength(row.script) > 65536) throw new Error('Script inválido.')
      const metadata = publicReservation(row)
      await file.writeFile(row.script, 'utf8')
      await file.sync()
      await file.close(); file = null
      completed = true
      return {status:'saved', reservation: metadata}
    } catch {
      throw new Error(sent ? 'Não foi possível confirmar a exportação. Consulte os provisionamentos antes de gerar outra reserva.' : 'Não foi possível criar o arquivo. Escolha um novo caminho .rsc que não exista.')
    } finally {
      if (file) await file.close().catch(() => {})
      if (created && !completed) await unlink(target).catch(() => {})
      creating = false
    }
  })
  ipcMain.handle('provisioning:cancel-unused', async (event, id) => {
    guard(event)
    const key=reservationId(id)
    const result=await authenticatedApiRequest(`/provisioning/reservations/${key}`, {method:'DELETE'})
    if(result?.id!==key || result.state!=='cancelled')throw new Error('Cancelamento não confirmado. Consulte a reserva antes de repetir.')
    return publicReservation(result)
  })
  ipcMain.handle('provisioning:decommission-status', async (event, id) => {
    guard(event); const key=reservationId(id); decommissionReadBudget()
    const result=await authenticatedApiRequest(`/provisioning/decommission/${key}`)
    return readDecommission(result,key)
  })
  ipcMain.handle('provisioning:maintenance-status', async (event, id) => {
    guard(event); const key=reservationId(id); maintenanceReadBudget()
    const result=await authenticatedApiRequest(`/provisioning/maintenance/${key}`)
    if(result?.id!==key||!['not_active','not_enrolled','ssh_enrolled'].includes(result.enrollment))throw Error('Estado de manutenção inválido.')
    return {id:key,enrollment:result.enrollment}
  })
  ipcMain.handle('provisioning:decommission', async (event, id, data) => {
    guard(event);const key=reservationId(id)
    const mode=data?.mode, confirmation=data?.confirmation
    if(!['archive','purge'].includes(mode)||confirmation!==`${mode==='purge'?'EXCLUIR':'ARQUIVAR'} ${key}`)throw Error('Confirmação inválida.')
    if(decommissionBusy)throw Error('Solicitação em andamento.')
    decommissionBusy=true
    try {
      const answer=await dialog.showMessageBox(BrowserWindow.fromWebContents(event.sender),{type:'warning',title:'Confirmar desprovisionamento',message:mode==='purge'?`Excluir permanentemente todos os dados da reserva #${key}?`:`Arquivar a reserva #${key}?`,detail:mode==='purge'?'A operação é irreversível pela aplicação. Backups seguem a retenção. O IP somente será liberado após isolamento comprovado.':'O acesso será revogado e o histórico mantido.',buttons:['Cancelar','Confirmar'],defaultId:0,cancelId:0,noLink:true})
      if(answer.response!==1)return {status:'cancelled'}
      guard(event)
      const result=await authenticatedApiRequest(`/provisioning/decommission/${key}`,{method:'POST',body:{mode,confirmation}})
      return readDecommission(result,key)
    }finally{decommissionBusy=false}
  })
  ipcMain.handle('provisioning:cleanup-export', async (event,id) => {
    guard(event);const key=reservationId(id)
    if(decommissionBusy)throw Error('Solicitação em andamento.')
    decommissionBusy=true
    let file,target,created=false,completed=false
    try {
      const picked=await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender),{title:'Salvar script de limpeza RouterOS',defaultPath:`mkm-limpeza-${key}.rsc`,filters:[{name:'RouterOS script',extensions:['rsc']}]})
      if(picked.canceled||!picked.filePath)return {status:'cancelled'}
      guard(event);target=picked.filePath
      if(!target.toLowerCase().endsWith('.rsc'))throw Error('Escolha um arquivo .rsc.')
      file=await open(target,'wx',0o600);created=true
      const result=await authenticatedApiRequest(`/provisioning/decommission/${key}/cleanup`)
      if(result?.id!==key||typeof result.script!=='string'||!result.script||Buffer.byteLength(result.script)>262144)throw Error('Script inválido.')
      await file.writeFile(result.script,'utf8');await file.sync();await file.close();file=null;completed=true
      return {status:'saved'}
    }catch{throw Error('Não foi possível exportar. Confirme o isolamento e escolha um arquivo novo.')}
    finally{if(file)await file.close().catch(()=>{});if(created&&!completed)await unlink(target).catch(()=>{});decommissionBusy=false}
  })
  ipcMain.handle('provisioning:activate', async (event, id) => {
    guard(event)
    const result = await authenticatedApiRequest(`/provisioning/bootstrap/${reservationId(id)}/activate`, {method:'POST'})
    if (result?.status !== 'active' || result.reservation_id !== id) throw new Error('Não foi possível confirmar a ativação. Atualize o estado antes de repetir.')
    return {status:'active', equipmentId:result.equipment_id}
  })
}
