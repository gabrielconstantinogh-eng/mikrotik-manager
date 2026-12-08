/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { COMMANDS, executeMkm, cell } from '../utils/mkmCommands.mjs'

const WELCOME = 'MikroTik Manager CLI\nDigite help para consultar os comandos disponíveis.'
const MAX_OUTPUT = 100000
const MAX_HISTORY = 100

export default function MkmConsole({visible, clearVersion, onLaunch, onClose}) {
  const [output,setOutput] = useState(WELCOME)
  const [value,setValue] = useState('')
  const [busy,setBusy] = useState(false)
  const input = useRef(null)
  const viewport = useRef(null)
  const alive = useRef(false)
  const running = useRef(false)
  const history = useRef([])
  const index = useRef(0)
  const draft = useRef('')
  const lastClear = useRef(clearVersion)
  const follow = useRef(true)
  const actions = useRef({onLaunch,onClose})
  useEffect(()=>{actions.current={onLaunch,onClose}},[onLaunch,onClose])
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  useEffect(()=>{if(visible) input.current?.focus()},[visible,busy])
  useEffect(()=>{
    if (visible && follow.current && viewport.current) viewport.current.scrollTop=viewport.current.scrollHeight
  },[output,visible,busy])
  useEffect(()=>{
    if(lastClear.current!==clearVersion){lastClear.current=clearVersion;setOutput('')}
  },[clearVersion])
  function append(text) {setOutput(old=>(old+(old?'\n':'')+text).slice(-MAX_OUTPUT))}
  async function submit(event) {
    event.preventDefault()
    if(running.current || !value.trim()) return
    const command=value.trim()
    running.current=true
    setBusy(true)
    setValue('')
    history.current=[...history.current,command].slice(-MAX_HISTORY)
    index.current=history.current.length
    draft.current=''
    follow.current=true
    append('mkm ❯ '+cell(command))
    try {
      const result=await executeMkm(command,window.api,{isAlive:()=>alive.current})
      if(!alive.current)return
      if(result.action==='exit') actions.current.onClose()
      else if(result.action==='clear') setOutput('')
      else if(result.action==='launch'){
        actions.current.onLaunch(result.request)
        append('Abertura de nova aba solicitada.')
      }else if(result.text) append(result.text+'\n')
    }catch(error){
      if(alive.current)append('Erro: '+cell(error?.message||'Não foi possível executar o comando.')+'\n')
    }finally{
      running.current=false
      if(alive.current)setBusy(false)
    }
  }
  function keyDown(event){
    if(event.key==='ArrowUp'||event.key==='ArrowDown'){
      event.preventDefault()
      const entries=history.current
      if(index.current===entries.length)draft.current=value
      index.current=Math.min(entries.length,Math.max(0,index.current+(event.key==='ArrowUp'?-1:1)))
      setValue(index.current===entries.length?draft.current:entries[index.current])
    }else if(event.key==='Tab'&&!event.shiftKey){
      const match=value.match(/^(mkm +)?([a-z]*)$/i)
      if(!match)return
      const names=Object.keys(COMMANDS).filter(name=>name.startsWith(match[2].toLowerCase()))
      if(names.length===1){event.preventDefault();setValue((match[1]||'')+names[0]+' ')}
      else if(names.length>1&&match[2]){event.preventDefault();append(names.join('  '))}
    }else if(event.ctrlKey&&event.key.toLowerCase()==='l'){
      event.preventDefault();setOutput('')
    }
  }
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-950 font-mono text-sm text-slate-200">
      <div ref={viewport} onScroll={event=>{const el=event.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<30}}
        className="min-h-0 flex-1 overflow-auto whitespace-pre px-1 pb-2" aria-label="Saída MKM CLI">
        {output}
        {busy && <div className="text-slate-400">Consultando...</div>}
      </div>
      <form onSubmit={submit} className="flex shrink-0 items-center gap-2 border-t border-slate-800 px-1 pt-2">
        <label htmlFor="mkm-input" className="shrink-0 font-semibold text-violet-400">mkm ❯</label>
        <input id="mkm-input" ref={input} value={value} disabled={busy} maxLength={256}
          onChange={event=>setValue(event.target.value)} onKeyDown={keyDown}
          autoComplete="off" spellCheck={false} placeholder={busy?'Aguarde a consulta':'help'}
          className="min-w-0 flex-1 bg-transparent text-slate-100 outline-none placeholder:text-slate-600 disabled:opacity-50" />
        <button type="submit" disabled={busy||!value.trim()} className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-400 hover:text-white disabled:opacity-40">Enter</button>
      </form>
    </div>
  )
}
