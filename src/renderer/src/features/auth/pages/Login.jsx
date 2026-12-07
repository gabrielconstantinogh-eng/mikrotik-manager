import { useState } from 'react'
import {
  Router,
  Eye,
  EyeOff,
  LoaderCircle,
  ShieldCheck,
  User,
  Lock,
  AlertCircle,
  ArrowRight
} from 'lucide-react'

import wallpaperImg from '../../../assets/login-wallpaper.png'

const WALLPAPER_URL = wallpaperImg

// eslint-disable-next-line react/prop-types
function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await onLogin({ username, password })
    } catch (err) {
      setError(err.message || 'Credenciais inválidas ou servidor indisponível.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="relative flex min-h-screen w-full select-none overflow-hidden bg-[#060911] text-slate-100">
      {/* Animações leves embutidas para não depender de alteração no tailwind.config */}
      <style>{`
        @keyframes fadeSlideUp {
          from {
            opacity: 0;
            transform: translateY(14px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes wallpaperReveal {
          from {
            opacity: 0;
            transform: scale(1.04);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .animate-stagger {
          opacity: 0;
          animation: fadeSlideUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-wallpaper {
          animation: wallpaperReveal 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      {/* Camada do Wallpaper + Fallback atmosférico */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {WALLPAPER_URL ? (
          <img
            src={WALLPAPER_URL}
            alt=""
            className="animate-wallpaper h-full w-full object-cover object-center"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_top_right,_#172554_0%,_#090d16_50%,_#04060b_100%)]" />
        )}

        {/* Degradê direcional: protege o contraste na esquerda sem esconder o wallpaper na direita */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#050811]/95 via-[#050811]/75 to-[#050811]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/80 via-transparent to-[#050811]/40" />
      </div>

      {/* Área de arraste superior caso utilize janela frameless no Electron */}
      <div
        style={{ WebkitAppRegion: 'drag' }}
        className="fixed inset-x-0 top-0 z-20 h-8"
      />

      {/* Coluna esquerda flutuante (sem card/fundo sólido) */}
      <section className="relative z-10 flex min-h-screen w-full flex-col justify-between px-8 py-10 sm:px-14 lg:w-[500px] lg:px-16">
        {/* Cabeçalho / Identidade */}
        <header
          style={{ animationDelay: '0ms' }}
          className="animate-stagger flex items-center gap-3.5"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border-t border-white/25 bg-gradient-to-b from-blue-500 to-blue-600 shadow-[0_10px_25px_-5px_rgba(37,99,235,0.55)]">
            <Router size={22} strokeWidth={2} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white">
              MikroTik Manager
            </h1>
            <p className="text-[11px] font-medium tracking-[0.18em] text-slate-400 uppercase">
              Network Operations
            </p>
          </div>
        </header>

        {/* Bloco central de autenticação flutuante */}
        <div className="my-auto w-full max-w-[360px] py-8">
          <div
            style={{ animationDelay: '80ms' }}
            className="animate-stagger mb-8"
          >
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Acesso ao console
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Identifique-se para gerenciar roteadores, túneis e infraestrutura.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Input Usuário */}
            <div
              style={{ animationDelay: '150ms' }}
              className="animate-stagger group"
            >
              <label
                htmlFor="username"
                className="mb-2 block text-xs font-medium tracking-wide text-slate-300"
              >
                Usuário
              </label>

              <div className="relative">
                <User
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition-colors duration-200 group-focus-within:text-blue-400"
                />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="admin"
                  disabled={loading}
                  className="w-full rounded-xl border border-white/10 bg-slate-950/55 py-3 pl-10 pr-4 text-sm text-white shadow-[0_8px_24px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl outline-none transition-all duration-200 placeholder:text-slate-600 hover:border-white/20 focus:border-blue-400/70 focus:bg-slate-950/80 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15),0_12px_28px_rgba(0,0,0,0.5)] disabled:opacity-50"
                />
              </div>
            </div>

            {/* Input Senha */}
            <div
              style={{ animationDelay: '210ms' }}
              className="animate-stagger group"
            >
              <label
                htmlFor="password"
                className="mb-2 block text-xs font-medium tracking-wide text-slate-300"
              >
                Senha
              </label>

              <div className="relative">
                <Lock
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition-colors duration-200 group-focus-within:text-blue-400"
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  disabled={loading}
                  className="w-full rounded-xl border border-white/10 bg-slate-950/55 py-3 pl-10 pr-11 text-sm text-white shadow-[0_8px_24px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl outline-none transition-all duration-200 placeholder:text-slate-600 hover:border-white/20 focus:border-blue-400/70 focus:bg-slate-950/80 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15),0_12px_28px_rgba(0,0,0,0.5)] disabled:opacity-50"
                />

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loading}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {/* Mensagem de erro */}
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-950/60 px-3.5 py-3 text-xs leading-relaxed text-red-200 shadow-lg backdrop-blur-md">
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {/* Botão Principal */}
            <div
              style={{ animationDelay: '270ms' }}
              className="animate-stagger pt-2"
            >
              <button
                type="submit"
                disabled={loading || !username.trim() || !password}
                className="group relative flex w-full items-center justify-center gap-2 rounded-xl border-t border-white/25 bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_28px_-6px_rgba(37,99,235,0.55)] transition-all duration-200 hover:from-blue-400 hover:to-blue-500 hover:shadow-[0_16px_32px_-6px_rgba(59,130,246,0.65)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
              >
                {loading ? (
                  <>
                    <LoaderCircle size={18} className="animate-spin" />
                    <span>Autenticando...</span>
                  </>
                ) : (
                  <>
                    <span>Entrar no sistema</span>
                    <ArrowRight
                      size={16}
                      className="transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Rodapé discreto */}
        <footer
          style={{ animationDelay: '330ms' }}
          className="animate-stagger flex items-center justify-between text-xs text-slate-500"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck size={15} className="text-emerald-400" />
            <span>Sessão criptografada</span>
          </div>
          <span>© 2026</span>
        </footer>
      </section>

      {/* Badge flutuante discreto no canto inferior direito sobre o wallpaper */}
      <div className="pointer-events-none relative z-10 hidden flex-1 items-end justify-end p-10 lg:flex">
        <div className="flex items-center gap-2.5 rounded-full border border-white/10 bg-slate-950/45 px-4 py-2 text-xs text-slate-300 shadow-2xl backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <span>Desktop Client • v1.0</span>
        </div>
      </div>
    </main>
  )
}

export default Login