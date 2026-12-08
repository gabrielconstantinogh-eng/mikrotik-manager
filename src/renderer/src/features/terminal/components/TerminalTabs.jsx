/* eslint-disable react/prop-types */
import { useState } from 'react'
import { TerminalIcon, Pencil, X } from 'lucide-react'
import { tabLabel } from '../utils/terminalState.mjs'

export default function TerminalTabs({ tabs, activeId, dispatch }) {
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState('')

  function rename(tab) {
    setEditing(tab.id)
    setDraft(tabLabel(tab))
  }
  function save(event, id) {
    event.preventDefault()
    dispatch({ type: 'rename', id, name: draft })
    setEditing(null)
  }
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
      {tabs.length === 0 && <span className="px-2 text-sm text-slate-400">Terminal local</span>}
      {tabs.map(tab => {
        const selected = activeId === tab.id
        return (
          <div key={tab.id} className={`flex shrink-0 items-center gap-1 rounded-lg border px-1 py-1 ${selected ? 'border-blue-500/40 bg-blue-600/15 text-blue-300' : 'border-transparent text-slate-400 hover:bg-slate-800'}`}>
            {editing === tab.id ? (
              <form onSubmit={event => save(event, tab.id)}>
                <input autoFocus aria-label="Nome da aba" maxLength={40} value={draft}
                  onChange={event => setDraft(event.target.value)}
                  onKeyDown={event => { if (event.key === 'Escape') setEditing(null) }}
                  onBlur={() => setEditing(null)}
                  className="w-28 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 outline-none" />
              </form>
            ) : (
              <button type="button" aria-pressed={selected} title={tabLabel(tab)}
                onClick={() => dispatch({ type: 'activate', id: tab.id })}
                onDoubleClick={() => rename(tab)}
                className="flex max-w-40 items-center gap-2 px-2 py-1.5 text-xs">
                <TerminalIcon size={15} className={tab.status.state === 'active' ? 'shrink-0 text-emerald-400' : 'shrink-0 text-slate-500'} />
                <span className="truncate">{tabLabel(tab)}</span>
              </button>
            )}
            <button type="button" title="Renomear aba" aria-label={'Renomear ' + tabLabel(tab)}
              onClick={() => rename(tab)} className="rounded p-1 hover:bg-slate-700"><Pencil size={12} /></button>
            <button type="button" title="Encerrar aba" aria-label={'Encerrar ' + tabLabel(tab)}
              onClick={() => { if (editing === tab.id) setEditing(null); dispatch({ type: 'close', id: tab.id }) }}
              className="rounded p-1 hover:bg-red-500/20 hover:text-red-400"><X size={14} /></button>
          </div>
        )
      })}
    </div>
  )
}
