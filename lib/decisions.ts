'use client'

import type {
  Decision,
  MoveConfig,
  VerdictResult,
  Verdict,
  DashboardStats,
} from '@/lib/types'

const DECISIONS_KEY = 'siedt_decisions'
const MOVE_CONFIG_KEY = 'siedt_move_config'

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

// ─── Move Config ─────────────────────────────────────────────────────────────

export function getMoveConfig(): MoveConfig | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(MOVE_CONFIG_KEY)
    return raw ? (JSON.parse(raw) as MoveConfig) : null
  } catch {
    return null
  }
}

export function saveMoveConfig(config: MoveConfig): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(MOVE_CONFIG_KEY, JSON.stringify(config))
}

export function clearMoveConfig(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(MOVE_CONFIG_KEY)
}

// ─── Decisions ───────────────────────────────────────────────────────────────

export function getDecisions(): Decision[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(DECISIONS_KEY)
    return raw ? (JSON.parse(raw) as Decision[]) : []
  } catch {
    return []
  }
}

export function getDecisionById(id: string): Decision | null {
  return getDecisions().find(d => d.id === id) ?? null
}

export function createDecision(
  result: VerdictResult,
  photoDataUrl: string,
  userNote: string,
  isSentimental: boolean
): Decision {
  const decision: Decision = {
    id: generateId(),
    photoDataUrl,
    itemName: result.item_name,
    itemCategory: result.item_category,
    condition: result.condition,
    aiVerdict: result.verdict,
    userVerdict: result.verdict,
    volumeCf: result.volume_cf,
    moveCostUsd: result.move_cost_usd,
    resaleValueUsd: result.resale_value_usd,
    replacementCostUsd: result.replacement_cost_usd,
    reasoning: result.reasoning,
    confidence: result.confidence,
    isSentimental,
    userNote,
    createdAt: new Date().toISOString(),
  }

  const decisions = getDecisions()
  decisions.unshift(decision)
  localStorage.setItem(DECISIONS_KEY, JSON.stringify(decisions))

  return decision
}

export function updateDecisionVerdict(id: string, verdict: Verdict): void {
  if (typeof window === 'undefined') return
  const decisions = getDecisions()
  const idx = decisions.findIndex(d => d.id === id)
  if (idx === -1) return
  decisions[idx] = { ...decisions[idx], userVerdict: verdict }
  localStorage.setItem(DECISIONS_KEY, JSON.stringify(decisions))
}

export function deleteDecision(id: string): void {
  if (typeof window === 'undefined') return
  const decisions = getDecisions().filter(d => d.id !== id)
  localStorage.setItem(DECISIONS_KEY, JSON.stringify(decisions))
}

export function clearAllDecisions(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(DECISIONS_KEY)
}

// ─── Stats ────────────────────────────────────────────────────────────────────

export function getDashboardStats(decisions: Decision[]): DashboardStats {
  const stats: DashboardStats = {
    totalItems: decisions.length,
    moneySaved: 0,
    moneyRecoverable: 0,
    cfSaved: 0,
    keepCount: 0,
    sellCount: 0,
    donateCount: 0,
    trashCount: 0,
  }

  for (const d of decisions) {
    switch (d.userVerdict) {
      case 'KEEP':
        stats.keepCount++
        break
      case 'SELL':
        stats.sellCount++
        stats.moneySaved += d.moveCostUsd
        stats.moneyRecoverable += d.resaleValueUsd
        stats.cfSaved += d.volumeCf
        break
      case 'DONATE':
        stats.donateCount++
        stats.moneySaved += d.moveCostUsd
        stats.cfSaved += d.volumeCf
        break
      case 'TRASH':
        stats.trashCount++
        stats.moneySaved += d.moveCostUsd
        stats.cfSaved += d.volumeCf
        break
    }
  }

  return stats
}

export function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString()}`
}

export function formatCf(cf: number): string {
  return `${cf.toFixed(1)} cf`
}
