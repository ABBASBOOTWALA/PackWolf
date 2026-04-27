'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveMoveConfig, getMoveConfig } from '@/lib/decisions'
import { MOVE_TYPE_LABELS, MOVE_COST_DEFAULTS } from '@/lib/types'
import type { MoveConfig, MoveType } from '@/lib/types'
import { ChevronLeft, ArrowRight, Info } from 'lucide-react'

const MOVE_TYPES: MoveType[] = ['diy-van', 'hired-local', 'long-distance', 'cross-country']

export default function SetupPage() {
  const router = useRouter()
  const existing = getMoveConfig()

  const [form, setForm] = useState<MoveConfig>(existing ?? {
    originCity: '',
    originZip: '',
    destinationCity: '',
    destinationZip: '',
    moveType: 'long-distance',
    costPerCf: 0,
  })
  const [useCustomRate, setUseCustomRate] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<keyof MoveConfig, string>>>({})

  function set<K extends keyof MoveConfig>(key: K, value: MoveConfig[K]) {
    setForm(f => ({ ...f, [key]: value }))
    setErrors(e => ({ ...e, [key]: undefined }))
  }

  function validate(): boolean {
    const e: typeof errors = {}
    if (!form.originCity.trim()) e.originCity = 'Required'
    if (!form.originZip.trim()) e.originZip = 'Required'
    if (!form.destinationCity.trim()) e.destinationCity = 'Required'
    if (!form.destinationZip.trim()) e.destinationZip = 'Required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    const costPerCf = useCustomRate && form.costPerCf > 0
      ? form.costPerCf
      : MOVE_COST_DEFAULTS[form.moveType]

    saveMoveConfig({ ...form, costPerCf })
    router.push('/capture')
  }

  const defaultRate = MOVE_COST_DEFAULTS[form.moveType]

  return (
    <main className="min-h-screen flex flex-col px-5 pt-6 pb-10 safe-top safe-bottom max-w-lg mx-auto">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-1 text-muted text-sm mb-8 -ml-1"
      >
        <ChevronLeft className="w-4 h-4" />
        Back
      </button>

      <h1 className="text-2xl font-bold mb-1">Set up your move</h1>
      <p className="text-muted text-sm mb-8">
        This takes 30 seconds. We use it to calculate exact move costs for each item.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Origin */}
        <fieldset>
          <legend className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">
            Moving from
          </legend>
          <div className="flex gap-2">
            <div className="flex-1">
              <input
                type="text"
                placeholder="City"
                value={form.originCity}
                onChange={e => set('originCity', e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-surface-2 border border-border text-sm placeholder:text-muted focus:outline-none focus:border-white/30"
              />
              {errors.originCity && <p className="text-verdict-trash text-xs mt-1">{errors.originCity}</p>}
            </div>
            <div className="w-28">
              <input
                type="text"
                placeholder="ZIP"
                value={form.originZip}
                onChange={e => set('originZip', e.target.value)}
                maxLength={10}
                className="w-full px-4 py-3 rounded-xl bg-surface-2 border border-border text-sm placeholder:text-muted focus:outline-none focus:border-white/30"
              />
              {errors.originZip && <p className="text-verdict-trash text-xs mt-1">{errors.originZip}</p>}
            </div>
          </div>
        </fieldset>

        {/* Destination */}
        <fieldset>
          <legend className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">
            Moving to
          </legend>
          <div className="flex gap-2">
            <div className="flex-1">
              <input
                type="text"
                placeholder="City"
                value={form.destinationCity}
                onChange={e => set('destinationCity', e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-surface-2 border border-border text-sm placeholder:text-muted focus:outline-none focus:border-white/30"
              />
              {errors.destinationCity && <p className="text-verdict-trash text-xs mt-1">{errors.destinationCity}</p>}
            </div>
            <div className="w-28">
              <input
                type="text"
                placeholder="ZIP"
                value={form.destinationZip}
                onChange={e => set('destinationZip', e.target.value)}
                maxLength={10}
                className="w-full px-4 py-3 rounded-xl bg-surface-2 border border-border text-sm placeholder:text-muted focus:outline-none focus:border-white/30"
              />
              {errors.destinationZip && <p className="text-verdict-trash text-xs mt-1">{errors.destinationZip}</p>}
            </div>
          </div>
        </fieldset>

        {/* Move type */}
        <fieldset>
          <legend className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">
            Move type
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {MOVE_TYPES.map(type => (
              <button
                key={type}
                type="button"
                onClick={() => set('moveType', type)}
                className={`px-3 py-3 rounded-xl border text-sm font-medium text-left transition-colors ${
                  form.moveType === type
                    ? 'border-white/50 bg-surface-2 text-foreground'
                    : 'border-border bg-surface text-muted'
                }`}
              >
                {MOVE_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </fieldset>

        {/* Cost per cubic foot */}
        <fieldset>
          <div className="flex items-center justify-between mb-3">
            <legend className="text-xs font-semibold text-muted uppercase tracking-widest">
              Cost per cubic foot
            </legend>
            <button
              type="button"
              onClick={() => setUseCustomRate(v => !v)}
              className="text-xs text-muted underline"
            >
              {useCustomRate ? 'Use default' : 'I have a quote'}
            </button>
          </div>

          {useCustomRate ? (
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted text-sm">$</span>
              <input
                type="number"
                step="0.01"
                min="0.5"
                max="50"
                placeholder={String(defaultRate)}
                value={form.costPerCf || ''}
                onChange={e => set('costPerCf', parseFloat(e.target.value) || 0)}
                className="w-full pl-8 pr-4 py-3 rounded-xl bg-surface-2 border border-border text-sm placeholder:text-muted focus:outline-none focus:border-white/30"
              />
            </div>
          ) : (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-2 border border-border">
              <Info className="w-4 h-4 text-muted flex-shrink-0" />
              <p className="text-sm text-foreground">
                ${defaultRate}/cf <span className="text-muted">(industry median for {MOVE_TYPE_LABELS[form.moveType].toLowerCase()})</span>
              </p>
            </div>
          )}
        </fieldset>

        <button
          type="submit"
          className="flex items-center justify-center gap-2 w-full py-4 rounded-xl bg-white text-black font-bold text-sm mt-2 active:scale-95 transition-transform"
        >
          Start evaluating items
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </main>
  )
}
