import { app } from 'electron'
import { API_ENVIRONMENT } from '../../shared/http/apiClient.js'
import { createManagedWinboxAccess } from './managedWinboxAccess.mjs'
import { launchManagedWinbox } from './managedWinboxLaunch.mjs'
import { openManagedWinboxTunnel } from './gatewayTunnelService.js'

const access = createManagedWinboxAccess({
  enabled: () => !app.isPackaged && process.platform === 'linux' && (API_ENVIRONMENT.name === 'lab' && process.env.MKM_GATEWAY_NATIVE_LAB === '1' ||
    API_ENVIRONMENT.name === 'production' && process.env.MKM_GATEWAY_NATIVE_PRIMARY === '1'),
  eligible: id => API_ENVIRONMENT.name === 'production' || API_ENVIRONMENT.name === 'lab' && id === '3',
  launch: (equipmentId, signal, onClose) => launchManagedWinbox({
    environment: API_ENVIRONMENT, equipmentId, signal, onClose,
    openTunnel: id => openManagedWinboxTunnel(id, signal)
  })
})
export const registerManagedWinboxWindow = access.registerWindow
export const managedWinboxAuthorization = access.authorization
export const openManagedWinbox = access.open
export const managedWinboxAvailable = access.available
export const requireWinboxAuthorization = access.requireAuthorization
export const revokeManagedWinboxAccess = access.revokeAll
