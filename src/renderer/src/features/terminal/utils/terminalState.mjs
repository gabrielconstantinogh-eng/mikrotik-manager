import { MAX_TERMINAL_TABS } from '../../../../../shared/terminalLimits.mjs'

export function initialTerminalState() {
  return { tabs: [], activeId: null, nextNumber: 1 }
}

export function terminalReducer(state, action) {
  const tabs = state.tabs
  switch (action.type) {
    case 'add': {
      if (action.mkm === true && tabs.some(tab => tab.mkm)) return state
      if (tabs.length >= MAX_TERMINAL_TABS || tabs.some(tab => tab.id === action.id)) return state
      const tab = { id: action.id, number: state.nextNumber, name: String(action.name ?? '').slice(0, 40), diagnostic: action.diagnostic ?? null, ssh: action.ssh ?? null, managedSsh: action.managedSsh ?? null, mkm: action.mkm === true, status: { state: action.mkm === true ? 'active' : 'starting' }, clearVersion: 0 }
      return { tabs: [...tabs, tab], activeId: tab.id, nextNumber: state.nextNumber + 1 }
    }
    case 'activate':
      return tabs.some(tab => tab.id === action.id) ? { ...state, activeId: action.id } : state
    case 'close': {
      const index = tabs.findIndex(tab => tab.id === action.id)
      if (index < 0) return state
      const remaining = tabs.filter(tab => tab.id !== action.id)
      const activeId = state.activeId === action.id
        ? (remaining[Math.min(index, remaining.length - 1)]?.id ?? null)
        : state.activeId
      return { ...state, tabs: remaining, activeId }
    }
    case 'closeAll':
      return { ...state, tabs: [], activeId: null }
    case 'rename': {
      const name = String(action.name).trim().slice(0, 40)
      return { ...state, tabs: tabs.map(tab => tab.id === action.id ? { ...tab, name } : tab) }
    }
    case 'status':
      return { ...state, tabs: tabs.map(tab => tab.id === action.id ? { ...tab, status: { ...tab.status, ...action.status } } : tab) }
    case 'clear':
      return { ...state, tabs: tabs.map(tab => tab.id === action.id ? { ...tab, clearVersion: tab.clearVersion + 1 } : tab) }
    default:
      return state
  }
}

export function tabLabel(tab) {
  return tab.name || (tab.status.shell || 'Terminal') + ' ' + tab.number
}
