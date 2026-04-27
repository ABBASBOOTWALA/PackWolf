import { lookupItem, buildPricingContext } from '@/lib/pricing'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const item = lookupItem(slug)

  if (!item) {
    return new Response(JSON.stringify({ found: false }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const pricing = buildPricingContext(item, 'good', 8.0)

  return new Response(JSON.stringify({ found: true, item, pricing }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=86400',
    },
  })
}
