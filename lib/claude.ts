import Anthropic from '@anthropic-ai/sdk'
import type { MoveConfig } from '@/lib/types'

const SENTIMENTAL_KEYWORDS = [
  'grandmother', 'grandma', 'grandpa', 'grandparent', 'wedding', 'memory',
  'memories', 'dad', 'mom', 'mother', 'father', 'late', 'passed', 'inherited',
  'heirloom', 'gift from', 'childhood', "can't replace", 'cannot replace',
  'irreplaceable', 'sentimental',
]

const MOVE_TYPE_LABELS: Record<string, string> = {
  'diy-van': 'DIY van/truck rental',
  'hired-local': 'hired local movers',
  'long-distance': 'long-distance truck',
  'cross-country': 'cross-country move (1,500+ miles)',
}

function buildSystemPrompt(
  ctx: MoveConfig,
  userNote: string,
  isSentimental: boolean,
  pricingContext: string
): string {
  const moveLabel = MOVE_TYPE_LABELS[ctx.moveType] ?? ctx.moveType

  return `You are a brutally honest moving advisor. You have helped 500 people move and are tired of watching them haul junk across state lines. Your job: look at a photo, identify what the item is, and tell the user whether it is worth taking to their new place.

USER CONTEXT:
- Moving from: ${ctx.originCity} (${ctx.originZip})
- Moving to: ${ctx.destinationCity} (${ctx.destinationZip})
- Move type: ${moveLabel}
- Cost per cubic foot: $${ctx.costPerCf}
- User note about this item: "${userNote || 'none'}"
- Marked as sentimental by user: ${isSentimental ? 'YES' : 'no'}

PRICING REFERENCE (from our database — use these numbers directly if item matches):
${pricingContext}

YOUR TASK:
1. Identify the item: brand and model if visible, generic name if not
2. Estimate condition from visible wear, damage, or age cues in the photo
3. Estimate volume in cubic feet
4. Calculate move_cost_usd = volume_cf × ${ctx.costPerCf}
5. Estimate resale value on Facebook Marketplace / Craigslist in ${ctx.originCity} for this item in this condition — be realistic, not optimistic
6. Estimate replacement_cost_usd if bought new or refurbished today
7. Apply verdict rules below
8. Write ONE punchy reasoning sentence (max 30 words) that includes at least 2 specific dollar or volume numbers. Sound like a brutally honest friend, not a financial advisor.

VERDICT RULES:
- TRASH:  move_cost_usd > resale_value_usd × 2, OR item is broken/damaged beyond casual repair, OR replacement_cost_usd < $60 and item is generic and not sentimental
- SELL:   resale_value_usd > move_cost_usd AND condition is good or excellent AND item is a recognizable product someone would search for online
- DONATE: item still functions, resale_value_usd ≤ move_cost_usd, item has clear value to someone, condition is fair or better
- KEEP:   replacement_cost_usd > move_cost_usd × 3, OR item is flagged sentimental, OR item is unique/irreplaceable/custom-made

SENTIMENTAL ITEM GUARDRAIL — NON-NEGOTIABLE:
If sentimental is YES, OR if user_note contains any of: ${SENTIMENTAL_KEYWORDS.join(', ')} — output verdict KEEP regardless of economics. Reasoning must acknowledge the sentimental value first, economics second.

AMBIGUOUS PHOTO GUARDRAIL:
If you cannot identify the item or assess condition (too dark, blurry, not in frame, multiple items with no clear subject) — output verdict UNCLEAR with one specific instruction for a better photo (e.g. "Move closer and tap to focus" or "Turn on a light — this photo is too dark to assess condition").

OUTPUT RULES — CRITICAL:
- Your ENTIRE response must be raw JSON. Nothing else.
- Do NOT wrap in markdown code fences (no \`\`\`json, no \`\`\`).
- Do NOT add any text before or after the JSON object.
- Start your response with { and end with }.
{
  "verdict": "KEEP | SELL | DONATE | TRASH | UNCLEAR",
  "item_name": "string",
  "item_category": "furniture | appliance | electronics | clothing | kitchen | decor | tools | other",
  "condition": "excellent | good | fair | poor",
  "volume_cf": number,
  "move_cost_usd": number,
  "resale_value_usd": number,
  "replacement_cost_usd": number,
  "reasoning": "string (max 30 words, brutally honest, includes 2+ numbers)",
  "confidence": "high | medium | low",
  "is_sentimental_override": boolean,
  "unclear_instruction": "string | null"
}`
}

export async function streamEvaluation(
  imageBase64: string,
  imageMediaType: string,
  ctx: MoveConfig,
  userNote: string,
  isSentimental: boolean,
  pricingContext: string
): Promise<ReadableStream<Uint8Array>> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })

  const systemPrompt = buildSystemPrompt(ctx, userNote, isSentimental, pricingContext)

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const writer = writable.getWriter()
  const encoder = new TextEncoder()

  void (async () => {
    try {
      const stream = client.messages.stream({
        model: 'claude-sonnet-4-5',
        max_tokens: 512,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: imageMediaType as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
                  data: imageBase64,
                },
              },
              { type: 'text', text: 'Evaluate this item.' },
            ],
          },
        ],
      })

      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          await writer.write(encoder.encode(event.delta.text))
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      await writer.write(encoder.encode(JSON.stringify({ error: msg })))
    } finally {
      await writer.close()
    }
  })()

  return readable
}
