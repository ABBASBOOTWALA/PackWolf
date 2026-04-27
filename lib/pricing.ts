import items from '@/data/items.json'
import { MOVE_COST_DEFAULTS } from '@/lib/types'
import type { MoveType } from '@/lib/types'

interface ItemRecord {
  slug: string
  displayName: string
  newPriceUsd: number
  resalePct: Record<'excellent' | 'good' | 'fair' | 'poor', number>
  volumeCf: number
  category: string
  source: string
  lastVerified: string
}

const itemsDb = items as ItemRecord[]

export function getMoveCostPerCf(moveType: MoveType, customRate?: number): number {
  if (customRate && customRate > 0) return customRate
  return MOVE_COST_DEFAULTS[moveType] ?? 8.0
}

export function lookupItem(itemName: string): ItemRecord | null {
  if (!itemName) return null
  const normalized = itemName.toLowerCase()

  // Exact slug match
  const slugified = normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const exactSlug = itemsDb.find(i => i.slug === slugified)
  if (exactSlug) return exactSlug

  // All meaningful words in search appear in the display name
  const words = normalized.split(/\s+/).filter(w => w.length > 3)
  if (words.length > 0) {
    const fuzzy = itemsDb.find(item =>
      words.every(word => item.displayName.toLowerCase().includes(word))
    )
    if (fuzzy) return fuzzy
  }

  // Partial: at least half the words match
  if (words.length >= 2) {
    const partial = itemsDb.find(item => {
      const matches = words.filter(word => item.displayName.toLowerCase().includes(word))
      return matches.length >= Math.ceil(words.length / 2)
    })
    if (partial) return partial
  }

  return null
}

export function buildPricingContext(
  item: ItemRecord,
  condition: 'excellent' | 'good' | 'fair' | 'poor' = 'good',
  costPerCf: number
): Record<string, unknown> {
  const resaleValueUsd = Math.round(item.newPriceUsd * item.resalePct[condition])
  const moveCostUsd = parseFloat((item.volumeCf * costPerCf).toFixed(2))

  return {
    matched_item: item.displayName,
    new_price_usd: item.newPriceUsd,
    estimated_resale_usd: resaleValueUsd,
    typical_volume_cf: item.volumeCf,
    estimated_move_cost_usd: moveCostUsd,
    category: item.category,
    data_source: item.source,
    last_verified: item.lastVerified,
  }
}

export function getPricingForPrompt(
  itemName: string | null,
  costPerCf: number,
  condition: 'excellent' | 'good' | 'fair' | 'poor' = 'good'
): string {
  if (!itemName) {
    return 'No item name provided — estimate all values from the photo and set confidence to "low".'
  }

  const item = lookupItem(itemName)
  if (!item) {
    return `No database match for "${itemName}" — estimate all values from your training knowledge and set confidence to "low".`
  }

  const ctx = buildPricingContext(item, condition, costPerCf)
  return JSON.stringify(ctx, null, 2)
}
