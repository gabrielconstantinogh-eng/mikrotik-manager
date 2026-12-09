import { BrowserWindow, dialog, ipcMain } from 'electron'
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
function guard(event, labOnly = true) {
  const frame = event.senderFrame
  if (!windows.has(event.sender.id) || !frame || frame.parent !== null || withoutHash(frame.url) !== windows.get(event.sender.id)) throw new Error('Origem não autorizada.')
  if (labOnly && environment().name !== 'lab') throw new Error('Provisionamento disponível somente no laboratório nesta etapa.')
}
const listBudget = createReadBudget(20)
const statusBudget = createReadBudget(24)
let creating = false
export function registerProvisioningHandlers() {
  ipcMain.handle('provisioning:environment', event => { guard(event, false); return environment().name })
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
  ipcMain.handle('provisioning:activate', async (event, id) => {
    guard(event)
    const result = await authenticatedApiRequest(`/provisioning/bootstrap/${reservationId(id)}/activate`, {method:'POST'})
    if (result?.status !== 'active' || result.reservation_id !== id) throw new Error('Não foi possível confirmar a ativação. Atualize o estado antes de repetir.')
    return {status:'active', equipmentId:result.equipment_id}
  })
}
