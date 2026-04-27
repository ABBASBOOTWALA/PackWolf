'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Trash2, LogOut, ChevronRight } from 'lucide-react'
import { getMoveConfig, saveMoveConfig, clearAllDecisions, clearMoveConfig } from '@/lib/decisions'
import { isSupabaseConfigured, createClient } from '@/lib/supabase/client'
import { MOVE_TYPE_LABELS, MOVE_COST_DEFAULTS } from '@/lib/types'
import type { MoveConfig, MoveType } from '@/lib/types'

const MOVE_TYPES: MoveType[] = ['diy-van', 'hired-local', 'long-distance', 'cross-country']

export default function SettingsPage() {
  const router = useRouter()
  const [config, setConfig] = useState<MoveConfig | null>(null)
  const [editing, setEditing] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    const c = getMoveConfig()
    setConfig(c)
  }, [])

  function handleSave() {
    if (!config) return
    saveMoveConfig(config)
    setEditing(false)
  }

  function handleClearDecisions() {
    if (!confirmClear) { setConfirmClear(true); return }
    clearAllDecisions()
    setConfirmClear(false)
    router.push('/capture')
  }

  async function handleSignOut() {
    if (isSupabaseConfigured) {
      const supabase = createClient()
      await supabase.auth.signOut()
    }
    clearMoveConfig()
    clearAllDecisions()
    router.push('/')
  }

  function set<K extends keyof MoveConfig>(key: K, value: MoveConfig[K]) {
    setConfig(prev => prev ? { ...prev, [key]: value } : prev)
  }

  if (!config) return null

  return (
    <main className="min-h-screen flex flex-col safe-top safe-bottom max-w-lg mx-auto px-5">
      <header className="flex items-center gap-2 pt-5 pb-6">
        <button onClick={() => router.back()} className="p-2 -ml-2 text-muted">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold">Settings</h1>
      </header>

      {/* Move config section */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-widest">Move Details</h2>
          <button
            onClick={() => editing ? handleSave() : setEditing(true)}
            className="text-sm font-medium text-foreground underline"
          >
            {editing ? 'Save' : 'Edit'}
          </button>
        </div>

        <div className="rounded-xl bg-surface-2 border border-border divide-y divide-border">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm text-muted">From</span>
            {editing ? (
              <input
                type="text"
                value={config.originCity}
                onChange={e => set('originCity', e.target.value)}
                className="text-sm text-right bg-transparent focus:outline-none w-40"
              />
            ) : (
              <span className="text-sm">{config.originCity} {config.originZip}</span>
            )}
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm text-muted">To</span>
            {editing ? (
              <input
                type="text"
                value={config.destinationCity}
                onChange={e => set('destinationCity', e.target.value)}
                className="text-sm text-right bg-transparent focus:outline-none w-40"
              />
            ) : (
              <span className="text-sm">{config.destinationCity} {config.destinationZip}</span>
            )}
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm text-muted">Move type</span>
            {editing ? (
              <select
                value={config.moveType}
                onChange={e => set('moveType', e.target.value as MoveType)}
                className="text-sm text-right bg-transparent focus:outline-none"
              >
                {MOVE_TYPES.map(t => (
                  <option key={t} value={t}>{MOVE_TYPE_LABELS[t]}</option>
                ))}
              </select>
            ) : (
              <span className="text-sm">{MOVE_TYPE_LABELS[config.moveType]}</span>
            )}
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm text-muted">$/cubic foot</span>
            {editing ? (
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={config.costPerCf || MOVE_COST_DEFAULTS[config.moveType]}
                onChange={e => set('costPerCf', parseFloat(e.target.value) || 0)}
                className="text-sm text-right bg-transparent focus:outline-none w-16"
              />
            ) : (
              <span className="text-sm">${config.costPerCf || MOVE_COST_DEFAULTS[config.moveType]}/cf</span>
            )}
          </div>
        </div>
      </section>

      {/* Quick links */}
      <section className="mb-6">
        <div className="rounded-xl bg-surface-2 border border-border divide-y divide-border">
          <button
            onClick={() => router.push('/summary')}
            className="flex items-center justify-between w-full px-4 py-3 text-sm"
          >
            View move summary
            <ChevronRight className="w-4 h-4 text-muted" />
          </button>
          <button
            onClick={() => router.push('/log')}
            className="flex items-center justify-between w-full px-4 py-3 text-sm"
          >
            Decision log
            <ChevronRight className="w-4 h-4 text-muted" />
          </button>
        </div>
      </section>

      {/* Danger zone */}
      <section>
        <h2 className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">Data</h2>
        <div className="rounded-xl bg-surface-2 border border-border divide-y divide-border">
          <button
            onClick={handleClearDecisions}
            className="flex items-center gap-3 w-full px-4 py-3 text-sm text-verdict-trash"
          >
            <Trash2 className="w-4 h-4" />
            {confirmClear ? 'Tap again to confirm — this cannot be undone' : 'Clear all decisions'}
          </button>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 w-full px-4 py-3 text-sm text-muted"
          >
            <LogOut className="w-4 h-4" />
            {isSupabaseConfigured ? 'Sign out & reset' : 'Reset move setup'}
          </button>
        </div>
      </section>

      <p className="text-center text-xs text-muted/40 mt-8">
        Should I Even Take This? — Prices estimated, not guaranteed.
      </p>
    </main>
  )
}
