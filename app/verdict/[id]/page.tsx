'use client'

import { use, useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, LayoutList, Share2, Check, Download, X } from 'lucide-react'
import { getDecisionById, updateDecisionVerdict } from '@/lib/decisions'
import { shareCard } from '@/lib/share'
import type { Decision, Verdict } from '@/lib/types'

const VERDICT_COLORS: Record<Verdict, string> = {
  KEEP: '#22c55e',
  SELL: '#f59e0b',
  DONATE: '#3b82f6',
  TRASH: '#ef4444',
  UNCLEAR: '#6b7280',
}

const VERDICT_BG_DIM: Record<Verdict, string> = {
  KEEP: 'rgba(34,197,94,0.12)',
  SELL: 'rgba(245,158,11,0.12)',
  DONATE: 'rgba(59,130,246,0.12)',
  TRASH: 'rgba(239,68,68,0.12)',
  UNCLEAR: 'rgba(107,114,128,0.12)',
}

const OVERRIDE_BUTTONS: Verdict[] = ['KEEP', 'SELL', 'DONATE', 'TRASH']

export default function VerdictPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [decision, setDecision] = useState<Decision | null>(null)
  const [sharing, setSharing] = useState(false)
  const [shareFormat, setShareFormat] = useState<'square' | 'portrait' | null>(null)
  const [overrideConfirmed, setOverrideConfirmed] = useState<Verdict | null>(null)

  useEffect(() => {
    const d = getDecisionById(id)
    if (!d) { router.replace('/capture'); return }
    setDecision(d)
  }, [id, router])

  function handleOverride(verdict: Verdict) {
    if (!decision) return
    updateDecisionVerdict(decision.id, verdict)
    setDecision(prev => prev ? { ...prev, userVerdict: verdict } : prev)
    setOverrideConfirmed(verdict)
    setTimeout(() => setOverrideConfirmed(null), 1500)
  }

  async function handleShare(format: 'square' | 'portrait') {
    if (!decision || sharing) return
    setShareFormat(format)
    setSharing(true)
    try {
      await shareCard(decision, format)
    } catch (e) {
      console.error('Share failed', e)
    } finally {
      setSharing(false)
      setShareFormat(null)
    }
  }

  if (!decision) return null

  const verdict = decision.userVerdict
  const color = VERDICT_COLORS[verdict]
  const bgDim = VERDICT_BG_DIM[verdict]

  return (
    <main className="min-h-screen flex flex-col safe-top safe-bottom max-w-lg mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between px-5 pt-5 pb-4">
        <button onClick={() => router.push('/capture')} className="p-2 -ml-2 text-muted">
          <X className="w-5 h-5" />
        </button>
        <button onClick={() => router.push('/log')} className="p-2 -mr-2 text-muted">
          <LayoutList className="w-5 h-5" />
        </button>
      </header>

      <div className="flex-1 flex flex-col px-5 gap-5 pb-6">
        {/* Photo */}
        <div className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={decision.photoDataUrl}
            alt={decision.itemName}
            className="w-full h-full object-cover"
          />
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

          {/* Verdict badge on photo */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
            <div
              className="px-8 py-3 rounded-2xl font-black text-2xl text-white tracking-wide"
              style={{ backgroundColor: color }}
            >
              {verdict}
            </div>
          </div>

          {decision.isSentimental && (
            <div className="absolute top-3 left-3 px-2 py-1 rounded-full bg-black/60 text-sm">
              ❤️ Sentimental
            </div>
          )}
          {decision.confidence === 'low' && (
            <div className="absolute top-3 right-3 px-2 py-1 rounded-full bg-black/60 text-xs text-muted">
              ~estimated
            </div>
          )}
        </div>

        {/* Item name */}
        <div>
          <p className="text-xs text-muted uppercase tracking-widest mb-1">{decision.itemCategory}</p>
          <h1 className="text-lg font-bold leading-snug">{decision.itemName}</h1>
          <p className="text-xs text-muted mt-1 capitalize">{decision.condition} condition</p>
        </div>

        {/* Reasoning */}
        <div
          className="px-4 py-4 rounded-xl border"
          style={{ backgroundColor: bgDim, borderColor: color + '33' }}
        >
          <p className="text-sm leading-relaxed" style={{ color }}>
            &ldquo;{decision.reasoning}&rdquo;
          </p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Move Cost', value: `$${Math.round(decision.moveCostUsd)}`, color: '#ef4444' },
            { label: 'Resale Value', value: `$${Math.round(decision.resaleValueUsd)}`, color: '#f59e0b' },
            { label: 'Buy New', value: `$${Math.round(decision.replacementCostUsd)}`, color: '#22c55e' },
          ].map(stat => (
            <div key={stat.label} className="flex flex-col items-center px-2 py-3 rounded-xl bg-surface-2 border border-border">
              <span className="text-lg font-bold" style={{ color: stat.color }}>{stat.value}</span>
              <span className="text-xs text-muted mt-0.5">{stat.label}</span>
            </div>
          ))}
        </div>

        {/* Override buttons */}
        <div>
          <p className="text-xs text-muted mb-2">Override verdict:</p>
          <div className="grid grid-cols-4 gap-1.5">
            {OVERRIDE_BUTTONS.map(v => (
              <button
                key={v}
                onClick={() => handleOverride(v)}
                className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                  verdict === v
                    ? 'border-transparent text-black'
                    : 'border-border text-muted bg-surface'
                }`}
                style={verdict === v ? { backgroundColor: VERDICT_COLORS[v] } : undefined}
              >
                {overrideConfirmed === v ? <Check className="w-3 h-3 mx-auto" /> : v}
              </button>
            ))}
          </div>
        </div>

        {/* Share section */}
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted mb-1">Share this verdict:</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleShare('square')}
              disabled={sharing}
              className="flex items-center justify-center gap-2 py-3 rounded-xl bg-surface-2 border border-border text-sm font-medium disabled:opacity-40"
            >
              {sharing && shareFormat === 'square' ? (
                <Download className="w-4 h-4 animate-bounce" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              Square (feed)
            </button>
            <button
              onClick={() => handleShare('portrait')}
              disabled={sharing}
              className="flex items-center justify-center gap-2 py-3 rounded-xl bg-surface-2 border border-border text-sm font-medium disabled:opacity-40"
            >
              {sharing && shareFormat === 'portrait' ? (
                <Download className="w-4 h-4 animate-bounce" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              Portrait (story)
            </button>
          </div>
        </div>

        {/* Next item CTA */}
        <button
          onClick={() => router.push('/capture')}
          className="flex items-center justify-center gap-2 w-full py-4 rounded-xl bg-white text-black font-bold text-sm active:scale-95 transition-transform"
        >
          <Camera className="w-4 h-4" />
          Evaluate next item
        </button>
      </div>
    </main>
  )
}
