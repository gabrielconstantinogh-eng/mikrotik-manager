
import { spawn } from 'child_process'
import { randomUUID } from 'crypto'
import { accessSync, constants } from 'fs'

import { decryptPassword } from '../security/credentialService'
import { getEquipmentCredentials } from '../database/equipmentRepository'

// Caminho temporário para os testes no Linux.
// Posteriormente será substituído pela configuração do usuário.
const WINBOX_PATH = '/home/gabriel/Área de trabalho/WinBox'

export async function openWinBox(equipmentId, onClose) {
  const id = Number(equipmentId)

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Equipamento inválido.')
  }

  const equipment = getEquipmentCredentials(id)

  if (!equipment) {
    throw new Error('Equipamento não encontrado.')
  }

  if (!equipment.password_encrypted) {
    throw new Error('Este equipamento não possui senha cadastrada.')
  }

  try {
    accessSync(WINBOX_PATH, constants.X_OK)
  } catch {
    throw new Error('WinBox não encontrado ou sem permissão de execução.')
  }

  const password = decryptPassword(equipment.password_encrypted)

  if (!password) {
    throw new Error('Não foi possível recuperar a senha do equipamento.')
  }

  const connectTo = `${equipment.host}:${equipment.port}`
  const sessionId = randomUUID()

  return new Promise((resolve, reject) => {
    const child = spawn(
      WINBOX_PATH,
      [
        connectTo,
        equipment.username,
        password,
        '<own>'
      ],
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
