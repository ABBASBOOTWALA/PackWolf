import { streamEvaluation } from '@/lib/claude'
import { getMoveCostPerCf, getPricingForPrompt } from '@/lib/pricing'
import type { MoveConfig } from '@/lib/types'

export const maxDuration = 30

export async function POST(req: Request) {
  try {
    const body = await req.json() as {
      imageBase64: string
      imageMediaType: string
      moveContext: MoveConfig
      userNote?: string
      isSentimental?: boolean
    }

    const { imageBase64, imageMediaType, moveContext, userNote = '', isSentimental = false } = body

    if (!imageBase64) {
      return new Response(JSON.stringify({ error: 'No image provided' }), { status: 400 })
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      return new Response(JSON.stringify({ error: 'ANTHROPIC_API_KEY not configured' }), { status: 500 })
    }

    // Ensure costPerCf is set
    const costPerCf = getMoveCostPerCf(moveContext.moveType, moveContext.costPerCf)
    const ctxWithCost: MoveConfig = { ...moveContext, costPerCf }

    // Get pricing context from seed database (item name unknown at this stage —
    // Claude will identify it; pricing is estimated and flagged low confidence)
    const pricingContext = getPricingForPrompt(null, costPerCf)

    const stream = await streamEvaluation(
      imageBase64,
      imageMediaType || 'image/jpeg',
      ctxWithCost,
      userNote,
      isSentimental,
      pricingContext
    )

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error'
    return new Response(JSON.stringify({ error: message }), { status: 500 })
  }
}
