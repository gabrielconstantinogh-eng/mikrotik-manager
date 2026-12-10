/* eslint-disable react/prop-types */
import { useEffect, useRef } from 'react'
import { Terminal as Xterm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'

export default function TerminalEmulator({ onStatus, visible, clearVersion, diagnostic, ssh, managedSsh }) {
  const host = useRef(null)
  const status = useRef(onStatus)
  const visibility = useRef(visible)
  const controls = useRef(null)
  const lastClear = useRef(clearVersion)
  const launch = useRef({ diagnostic, ssh, managedSsh })

  useEffect(() => { status.current = onStatus }, [onStatus])

  useEffect(() => {
    const api = window.api.terminal
    const id = crypto.randomUUID()
    let disposed = false
    let ready = false
    let ended = false
    let frame = 0
    let requested = false
    const terminal = new Xterm({
      cursorBlink: true, fontFamily: 'monospace', fontSize: 14,
      scrollback: 3000, convertEol: false, disableStdin: true,
      theme: { background: '#020617', foreground: '#e2e8f0', cursor: '#60a5fa', selectionBackground: '#334155' }
    })
    const fit = new FitAddon()
    terminal.loadAddon(fit)
    terminal.open(host.current)

    const fail = (error) => {
      if (disposed || ended) return
      ended = true
      ready = false
      terminal.options.disableStdin = true
      terminal.writeln('\r\n[Terminal] ' + (error?.message || 'Não foi possível iniciar a sessão.'))
      status.current({ state: 'error' })
      if (requested) void api.close(id).catch(() => {})
    }

    const resize = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (disposed || !visibility.current || !host.current?.clientWidth || !host.current?.clientHeight) return
        fit.fit()
        if (ready) void api.resize(id, terminal.cols, terminal.rows).catch(fail)
      })
    }
    controls.current = {
      activate() {
        if (!visibility.current || disposed) return
        resize()
        terminal.focus()
      },
      clear() {
        if (!disposed) terminal.clear()
      }
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host.current)
    const offData = api.onData(payload => {
      if (disposed || payload.id !== id) return
      terminal.write(payload.data, () => {
        if (!disposed) void api.ack(id, payload.data.length).catch(fail)
      })
    })
    const offExit = api.onExit(payload => {
      if (disposed || payload.id !== id) return
      ended = true
      ready = false
      terminal.options.disableStdin = true
      terminal.writeln('\r\n[Terminal] ' + (payload.reason || 'Sessão encerrada (código ' + payload.exitCode + ').'))
      status.current({ state: 'closed' })
    })
    const input = terminal.onData(data => {
      if (ready && !disposed) {
        // Também permite colagens extensas sem ultrapassar o limite IPC.
        for (let offset = 0; offset < data.length; offset += 16384) {
          void api.write(id, data.slice(offset, offset + 16384)).catch(fail)
        }
      }
    })

    // Evita criar PTY durante a montagem de verificação do React StrictMode.
    const timer = setTimeout(async () => {
      if (disposed) return
      try {
        if (visibility.current && host.current?.clientWidth && host.current?.clientHeight) fit.fit()
        if (launch.current.managedSsh) terminal.writeln('[SSH] Gateway: a identidade do servidor será verificada por pin. Digite sua senha quando o SSH solicitar; a entrada não será exibida. Se usar chave pessoal, mantenha-a autorizada no roteador.\r\n')
        if (launch.current.ssh) terminal.writeln('[SSH] Confira a identidade do equipamento antes de confirmar uma chave nova.\r\n')
        requested = true
        const result = await api.create({ id, cols: terminal.cols, rows: terminal.rows, ...launch.current })
        if (disposed) {
          await api.close(id).catch(() => {})
          return
        }
        if (ended) {
          status.current({ shell: result.shell, command: result.command })
          return
        }
        ready = true
        terminal.options.disableStdin = false
        status.current({ state: 'active', shell: result.shell, command: result.command })
        resize()
        if (visibility.current) terminal.focus()
      } catch (error) { fail(error) }
    }, 0)

    return () => {
      disposed = true
      controls.current = null
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      observer.disconnect()
      input.dispose()
      offData()
      offExit()
      terminal.dispose()
      if (requested) void api.close(id).catch(() => {})
    }
  }, [])

  useEffect(() => {
    visibility.current = visible
    if (visible) controls.current?.activate()
  }, [visible])

  useEffect(() => {
    if (lastClear.current !== clearVersion) {
      lastClear.current = clearVersion
      controls.current?.clear()
    }
  }, [clearVersion])

  return <div ref={host} className="h-full min-h-0 min-w-0 overflow-hidden" />
}
