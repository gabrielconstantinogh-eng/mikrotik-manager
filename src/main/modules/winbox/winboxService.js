import { spawn } from 'child_process'
import { randomUUID } from 'crypto'
import { accessSync, constants } from 'fs'

import { prepareLegacyWinboxArgs } from './legacyWinboxTarget.mjs'
import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'

// Caminho temporário para os testes no Linux.
const WINBOX_PATH = '/home/gabriel/Área de trabalho/WinBox'

export async function openWinBox(equipmentId, onClose, ensureAuthorized) {
  const id = String(equipmentId)

  if (!/^[1-9]\d*$/.test(id)) {
    throw new Error('Equipamento inválido.')
  }

  try {
    accessSync(WINBOX_PATH, constants.X_OK)
  } catch {
    throw new Error('WinBox não encontrado ou sem permissão de execução.')
  }

  const args = await prepareLegacyWinboxArgs(id, authenticatedApiRequest)
  ensureAuthorized()
  const sessionId = randomUUID()

  return new Promise((resolve, reject) => {
    const child = spawn(
      WINBOX_PATH,
      args,
      {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        shell: false
      }
    )

    child.once('error', () => {
      reject(new Error('Não foi possível iniciar o WinBox.'))
    })

    child.once('spawn', () => {
      child.once('close', () => {
        onClose?.(sessionId)
      })

      child.unref()

      resolve({
        success: true,
        sessionId
      })
    })
  })
}