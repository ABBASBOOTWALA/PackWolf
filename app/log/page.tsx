'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Settings, TrendingUp, ChevronRight } from 'lucide-react'
import { getDecisions, getDashboardStats, formatMoney } from '@/lib/decisions'
import type { Decision } from '@/lib/types'

const VERDICT_COLORS = {
  KEEP: '#22c55e', SELL: '#f59e0b', DONATE: '#3b82f6', TRASH: '#ef4444', UNCLEAR: '#6b7280',
}

export default function LogPage() {
  const router = useRouter()
  const [decisions, setDecisions] = useState<Decision[]>([])

  useEffect(() => {
    setDecisions(getDecisions())
  }, [])

  const stats = getDashboardStats(decisions)

  return (
    <main className="min-h-screen flex flex-col safe-top safe-bottom max-w-lg mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between px-5 pt-5 pb-4">
        <h1 className="text-lg font-bold">Decision Log</h1>
        <div className="flex items-center gap-2">
          <button onClick={() => router.push('/settings')} className="p-2 text-muted">
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Stats bar */}
      {stats.totalItems > 0 && (
        <div className="mx-5 mb-5 rounded-2xl bg-surface-2 border border-border p-4">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-verdict-keep" />
            <span className="text-sm font-semibold">Move savings so far</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center">
              <p className="text-lg font-bold text-verdict-keep">{formatMoney(stats.moneySaved)}</p>
              <p className="text-xs text-muted">Move costs saved</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-verdict-sell">{formatMoney(stats.moneyRecoverable)}</p>
              <p className="text-xs text-muted">Sell potential</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-foreground">{stats.cfSaved.toFixed(1)} cf</p>
              <p className="text-xs text-muted">Space cleared</p>
            </div>
          </div>

          {/* Verdict breakdown chips */}
          <div className="flex gap-2 mt-3 flex-wrap">
            {[
              { label: `${stats.keepCount} keep`, color: VERDICT_COLORS.KEEP },
              { label: `${stats.sellCount} sell`, color: VERDICT_COLORS.SELL },
              { label: `${stats.donateCount} donate`, color: VERDICT_COLORS.DONATE },
              { label: `${stats.trashCount} trash`, color: VERDICT_COLORS.TRASH },
            ].filter(c => parseInt(c.label) > 0).map(chip => (
              <span
                key={chip.label}
                className="text-xs px-2 py-1 rounded-full text-white font-medium"
                style={{ backgroundColor: chip.color + 'cc' }}
              >
                {chip.label}
              </span>
            ))}
          </div>

          {stats.totalItems >= 5 && (
            <button
              onClick={() => router.push('/summary')}
              className="flex items-center justify-center gap-2 w-full mt-4 py-3 rounded-xl bg-white text-black font-bold text-sm"
            >
              View move summary card
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Decision list */}
      <div className="flex-1 overflow-y-auto px-5 pb-24">
        {decisions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center">
            <p className="text-muted text-sm mb-4">No items evaluated yet.</p>
            <button
              onClick={() => router.push('/capture')}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-black font-bold text-sm"
            >
              <Camera className="w-4 h-4" />
              Start evaluating
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {decisions.map(d => (
              <button
                key={d.id}
                onClick={() => router.push(`/verdict/${d.id}`)}
                className="flex items-center gap-3 p-3 rounded-xl bg-surface border border-border text-left active:bg-surface-2 transition-colors"
              >
                {/* Thumbnail */}
                <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-surface-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={d.photoDataUrl}
                    alt={d.itemName}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{d.itemName}</p>
                  <p className="text-xs text-muted truncate mt-0.5">{d.reasoning.slice(0, 60)}…</p>
                </div>

                {/* Verdict badge */}
                <div
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-white flex-shrink-0"
                  style={{ backgroundColor: VERDICT_COLORS[d.userVerdict] ?? '#6b7280' }}
                >
                  {d.userVerdict}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Fixed bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto px-5 py-4 bg-background/90 backdrop-blur border-t border-border safe-bottom">
        <button
          onClick={() => router.push('/capture')}
          className="flex items-center justify-center gap-2 w-full py-4 rounded-xl bg-white text-black font-bold text-sm"
        >
          <Camera className="w-4 h-4" />
          Evaluate next item
        </button>
      </div>
    </main>
  )
}
