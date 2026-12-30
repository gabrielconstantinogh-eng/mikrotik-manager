import { useState, useEffect } from 'react'
import {
  LayoutDashboard,
  Router,
  Network,
  Activity,
  BellRing,
  Settings,
  LogOut,
  TerminalIcon,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react'
import { FaLinux } from 'react-icons/fa6'
import { NavLink } from 'react-router-dom'

// eslint-disable-next-line react/prop-types
function Sidebar({ onLogout, isLoading = false, vpsStatus = 'online' }) {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('mkm_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('mkm_sidebar_collapsed', String(isCollapsed))
    } catch {
      // Ignora erro caso storage esteja bloqueado
    }
  }, [isCollapsed])

  // Atalho de teclado Ctrl+B / Cmd+B (padrão em apps desktop)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setIsCollapsed((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const menuItems = [
    {
      title: 'Dashboard',
      path: '/',
      icon: LayoutDashboard,
      end: true
    },
    {
      title: 'Equipamentos',
      path: '/equipamentos',
      icon: Router
    },
    {
      title: 'Conexões',
      path: '/conexoes',
      icon: Network
    },
    {
      title: 'Monitoramento',
      path: '/monitoramento',
      icon: Activity
    },
    {
      title: 'Notificações',
      path: '/notificacoes',
      icon: BellRing
    },
    {
      title: 'Minha VPS',
      path: '/vps',
      icon: FaLinux,
      isBrandIcon: true
    },
    {
      title: 'Terminal',
      path: '/terminal',
      icon: TerminalIcon
    }
  ]

  const renderNavItem = (item) => {
    const Icon = item.icon

    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.end}
        className={({ isActive }) =>
          `group relative flex h-11 items-center rounded-xl select-none transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] ${
            isCollapsed ? 'justify-center px-0' : 'gap-3.5 px-3.5'
          } ${
            isActive
              ? 'bg-gradient-to-r from-sky-500/[0.16] via-sky-500/[0.06] to-transparent text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09)] ring-1 ring-sky-400/25'
              : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {/* Barra luminosa lateral do item ativo */}
            <span
              className={`absolute left-0 w-[3.5px] rounded-r-full bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.85)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isActive ? 'h-6 opacity-100' : 'h-0 opacity-0'
              }`}
            />

            {/* Container fixo do ícone (maior e sem saltos horizontais) */}
            <div
              className={`flex h-6 w-6 shrink-0 items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isActive
                  ? 'scale-105 text-sky-400'
                  : 'text-zinc-400 group-hover:scale-110 group-hover:text-zinc-100'
              }`}
            >
              <Icon size={item.isBrandIcon ? 21 : 22} strokeWidth={1.8} />
            </div>

            {/* Label com animação fluida de fade + slide */}
            <span
              className={`overflow-hidden whitespace-nowrap text-[14px] font-medium tracking-[-0.01em] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isCollapsed
                  ? 'max-w-0 -translate-x-2 opacity-0 pointer-events-none'
                  : 'max-w-[180px] translate-x-0 opacity-100'
              }`}
            >
              {item.title}
            </span>

            {/* Tooltip flutuante suave no modo recolhido */}
            {isCollapsed && (
              <div className="pointer-events-none absolute left-[calc(100%+14px)] z-50 flex items-center whitespace-nowrap rounded-lg border border-white/10 bg-[#121620]/95 px-3 py-1.5 text-[12.5px] font-medium text-zinc-100 opacity-0 shadow-2xl backdrop-blur-md transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] -translate-x-2 group-hover:translate-x-0 group-hover:opacity-100">
                {item.title}
              </div>
            )}
          </>
        )}
      </NavLink>
    )
  }

  return (
    <aside
      className={`relative flex h-screen shrink-0 flex-col border-r border-white/[0.06] bg-[#090B10] font-['Poppins',sans-serif] text-zinc-100 transition-[width] duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[width] ${
        isCollapsed ? 'w-[80px]' : 'w-[268px]'
      }`}
    >
      {/* Brilho ambiental sutil no topo */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-sky-500/[0.07] to-transparent" />

      {/* Cabeçalho / Identidade do Produto */}
      <div
        className={`relative flex h-[76px] shrink-0 items-center border-b border-white/[0.05] px-4 transition-all duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCollapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <div
          onClick={() => isCollapsed && setIsCollapsed(false)}
          title={isCollapsed ? 'Expandir menu (Ctrl+B)' : undefined}
          className={`flex items-center gap-3 overflow-hidden transition-transform duration-200 ${
            isCollapsed ? 'cursor-pointer active:scale-95' : ''
          }`}
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-[0_6px_18px_rgba(14,165,233,0.32),inset_0_1px_0_rgba(255,255,255,0.4)] transition-transform duration-300 hover:scale-105">
            <Router size={22} strokeWidth={2} />
          </div>

          <div
            className={`flex flex-col overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isCollapsed
                ? 'max-w-0 -translate-x-2 opacity-0 pointer-events-none'
                : 'max-w-[170px] translate-x-0 opacity-100'
            }`}
          >
            <span className="whitespace-nowrap text-[14.5px] font-semibold tracking-[-0.02em] text-white">
              MikroTik Manager
            </span>
            <span className="whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
              NetOps Console
            </span>
          </div>
        </div>

        {/* Botão de colapsar quando expandido */}
        <button
          type="button"
          onClick={() => setIsCollapsed(true)}
          title="Recolher barra lateral (Ctrl+B)"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-all duration-200 hover:bg-white/[0.06] hover:text-zinc-200 active:scale-90 ${
            isCollapsed ? 'hidden' : 'opacity-100'
          }`}
        >
          <PanelLeftClose size={18} strokeWidth={1.85} />
        </button>
      </div>

      {/* Botão de expandir quando recolhido */}
      <div
        className={`flex justify-center overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCollapsed ? 'max-h-14 pt-3 opacity-100' : 'max-h-0 pt-0 opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          title="Expandir barra lateral (Ctrl+B)"
          className="flex h-9 w-11 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-zinc-400 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:text-white active:scale-90"
        >
          <PanelLeftOpen size={18} strokeWidth={1.85} />
        </button>
      </div>

      {/* Área de Navegação Principal */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div
          className={`mb-2.5 flex items-center px-3 transition-all duration-300 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {isCollapsed ? (
            <span className="h-[1px] w-6 bg-white/[0.09]" />
          ) : (
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              Infraestrutura
            </span>
          )}
        </div>

        {isLoading ? (
          /* Estado Skeleton com shimmer suave */
          <div className="space-y-1.5" aria-busy="true" aria-label="Carregando menu">
            {Array.from({ length: menuItems.length }).map((_, idx) => (
              <div
                key={idx}
                className={`flex h-11 items-center rounded-xl px-3.5 ${
                  isCollapsed ? 'justify-center' : 'gap-3.5'
                }`}
              >
                <div className="h-6 w-6 shrink-0 animate-pulse rounded-md bg-white/[0.07]" />
                {!isCollapsed && (
                  <div
                    className="h-3.5 animate-pulse rounded-md bg-white/[0.06]"
                    style={{ width: `${58 + ((idx * 13) % 30)}%` }}
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <nav className="space-y-1.5">{menuItems.map(renderNavItem)}</nav>
        )}
      </div>

      {/* Rodapé: Configurações, Logout e Telemetria */}
      <div className="shrink-0 border-t border-white/[0.05] bg-black/20 p-3">
        {isLoading ? (
          <div className="space-y-1.5">
            <div className="flex h-11 items-center gap-3.5 px-3.5">
              <div className="h-6 w-6 shrink-0 animate-pulse rounded-md bg-white/[0.07]" />
              {!isCollapsed && (
                <div className="h-3.5 w-24 animate-pulse rounded-md bg-white/[0.06]" />
              )}
            </div>
            <div className="flex h-11 items-center gap-3.5 px-3.5">
              <div className="h-6 w-6 shrink-0 animate-pulse rounded-md bg-white/[0.07]" />
              {!isCollapsed && (
                <div className="h-3.5 w-28 animate-pulse rounded-md bg-white/[0.06]" />
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {renderNavItem({
              title: 'Configurações',
              path: '/configuracoes',
              icon: Settings
            })}

            <button
              type="button"
              onClick={onLogout}
              className={`group relative flex h-11 w-full items-center rounded-xl text-zinc-400 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-rose-500/[0.1] hover:text-rose-400 active:scale-[0.97] ${
                isCollapsed ? 'justify-center px-0' : 'gap-3.5 px-3.5'
              }`}
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110">
                <LogOut size={22} strokeWidth={1.8} />
              </div>

              <span
                className={`overflow-hidden whitespace-nowrap text-[14px] font-medium tracking-[-0.01em] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isCollapsed
                    ? 'max-w-0 -translate-x-2 opacity-0 pointer-events-none'
                    : 'max-w-[180px] translate-x-0 opacity-100'
                }`}
              >
                Encerrar sessão
              </span>

              {isCollapsed && (
                <div className="pointer-events-none absolute left-[calc(100%+14px)] z-50 whitespace-nowrap rounded-lg border border-rose-500/25 bg-[#121620]/95 px-3 py-1.5 text-[12.5px] font-medium text-rose-300 opacity-0 shadow-2xl backdrop-blur-md transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] -translate-x-2 group-hover:translate-x-0 group-hover:opacity-100">
                  Encerrar sessão
                </div>
              )}
            </button>
          </div>
        )}

        {/* Card discreto de status do nó / versão */}
        <div
          className={`mt-3 flex items-center rounded-xl border border-white/[0.06] bg-white/[0.025] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-white/[0.1] hover:bg-white/[0.04] ${
            isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3.5 py-2.5'
          }`}
          title={
            isCollapsed
              ? `VPS ${vpsStatus === 'online' ? 'Conectada' : 'Offline'} • v0.1.0`
              : undefined
          }
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              {vpsStatus === 'online' && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              )}
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  vpsStatus === 'online' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </span>

            {!isCollapsed && (
              <div className="flex flex-col truncate">
                <span className="truncate text-[12px] font-medium text-zinc-200">
                  {vpsStatus === 'online' ? 'Túnel VPS Ativo' : 'Reconectando...'}
                </span>
                <span className="text-[10.5px] font-normal text-zinc-500">v0.1.0</span>
              </div>
            )}
          </div>

          {!isCollapsed && (
            <kbd className="rounded-md border border-white/[0.09] bg-white/[0.04] px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-400">
              ⌃B
            </kbd>
          )}
        </div>
      </div>
    </aside>
  )
}

export default Sidebar