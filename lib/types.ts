export type Verdict = 'KEEP' | 'SELL' | 'DONATE' | 'TRASH' | 'UNCLEAR'
export type Condition = 'excellent' | 'good' | 'fair' | 'poor'
export type Confidence = 'high' | 'medium' | 'low'
export type MoveType = 'diy-van' | 'hired-local' | 'long-distance' | 'cross-country'
export type ItemCategory =
  | 'furniture'
  | 'appliance'
  | 'electronics'
  | 'clothing'
  | 'kitchen'
  | 'decor'
  | 'tools'
  | 'other'

export interface MoveConfig {
  originCity: string
  originZip: string
  destinationCity: string
  destinationZip: string
  moveType: MoveType
  costPerCf: number
}

export interface VerdictResult {
  verdict: Verdict
  item_name: string
  item_category: ItemCategory
  condition: Condition
  volume_cf: number
  move_cost_usd: number
  resale_value_usd: number
  replacement_cost_usd: number
  reasoning: string
  confidence: Confidence
  is_sentimental_override: boolean
  unclear_instruction: string | null
}

export interface Decision {
  id: string
  photoDataUrl: string
  itemName: string
  itemCategory: ItemCategory
  condition: Condition
  aiVerdict: Verdict
  userVerdict: Verdict
  volumeCf: number
  moveCostUsd: number
  resaleValueUsd: number
  replacementCostUsd: number
  reasoning: string
  confidence: Confidence
  isSentimental: boolean
  userNote: string
  createdAt: string
}

export interface DashboardStats {
  totalItems: number
  moneySaved: number
  moneyRecoverable: number
  cfSaved: number
  keepCount: number
  sellCount: number
  donateCount: number
  trashCount: number
}

export const VERDICT_COLORS: Record<Verdict, string> = {
  KEEP: '#22c55e',
  SELL: '#f59e0b',
  DONATE: '#3b82f6',
  TRASH: '#ef4444',
  UNCLEAR: '#6b7280',
}

export const VERDICT_BG: Record<Verdict, string> = {
  KEEP: 'bg-verdict-keep',
  SELL: 'bg-verdict-sell',
  DONATE: 'bg-verdict-donate',
  TRASH: 'bg-verdict-trash',
  UNCLEAR: 'bg-verdict-unclear',
}

export const MOVE_TYPE_LABELS: Record<MoveType, string> = {
  'diy-van': 'DIY Van / Truck Rental',
  'hired-local': 'Hired Local Movers',
  'long-distance': 'Long-Distance Truck',
  'cross-country': 'Cross-Country (1,500+ mi)',
}

export const MOVE_COST_DEFAULTS: Record<MoveType, number> = {
  'diy-van': 2.0,
  'hired-local': 5.5,
  'long-distance': 8.0,
  'cross-country': 12.0,
}
