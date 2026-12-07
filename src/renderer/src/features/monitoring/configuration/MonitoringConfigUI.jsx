/* eslint-disable react/prop-types */
import { AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react'

export const configButton = 'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-500 hover:text-blue-400 disabled:cursor-not-allowed disabled:opacity-40'
export const configPrimary = 'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40'
export const configInput = 'mt-2 w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-3 text-sm text-slate-200 outline-none transition focus:border-blue-500 disabled:opacity-50'
export const configSection = 'rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-6'

export function ConfigMessage({ error, success }) {
  if (!error && !success) return null
  const Icon = error ? AlertTriangle : CheckCircle
  return <div role={error ? 'alert' : 'status'} className={`my-4 flex items-start gap-3 rounded-lg border p-3 text-xs leading-relaxed ${error ? 'border-amber-500/20 bg-amber-500/10 text-amber-400' : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'}`}><Icon size={17} className="shrink-0" /><span>{error || success}</span></div>
}

export function ConfigLoading() {
  return <div role="status" className="p-8 text-center text-sm text-slate-400"><RefreshCw size={22} className="mx-auto mb-3 animate-spin text-blue-400" />Carregando configuração...</div>
}

export function ConfigToggle({ checked, onChange, disabled, label, description }) {
  return <label className="flex cursor-pointer items-center justify-between gap-4">
    <span><span className="block text-sm font-medium text-slate-200">{label}</span>{description && <span className="mt-1 block text-xs text-slate-500">{description}</span>}</span>
    <span className="relative shrink-0"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} className="peer sr-only" /><span aria-hidden="true" className="block h-6 w-11 rounded-full bg-slate-700 transition peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400 peer-disabled:opacity-40" /><span aria-hidden="true" className="pointer-events-none absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition peer-checked:translate-x-5" /></span>
  </label>
}
