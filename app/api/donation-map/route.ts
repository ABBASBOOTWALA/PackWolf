export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const zip = searchParams.get('zip')
  const city = searchParams.get('city')

  if (!process.env.GOOGLE_PLACES_API_KEY) {
    // Return static fallback suggestions when API key is not configured
    return new Response(
      JSON.stringify({
        configured: false,
        suggestions: [
          { name: 'Goodwill', url: 'https://www.goodwill.org/donate/donate-stuff/' },
          { name: 'Salvation Army', url: 'https://www.salvationarmyusa.org/usn/ways-to-give/donate-goods/' },
          { name: 'Habitat for Humanity ReStore', url: 'https://www.habitat.org/restores' },
          { name: 'Facebook Marketplace (Free)', url: 'https://www.facebook.com/marketplace' },
        ],
      }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  }

  const query = zip ? `donation centers near ${zip}` : `donation centers near ${city}`
  const url = new URL('https://maps.googleapis.com/maps/api/place/textsearch/json')
  url.searchParams.set('query', query)
  url.searchParams.set('key', process.env.GOOGLE_PLACES_API_KEY)

  try {
    const resp = await fetch(url.toString())
    const data = await resp.json() as {
      results?: Array<{ name: string; formatted_address: string; rating?: number; place_id: string }>
    }

    const places = (data.results ?? []).slice(0, 5).map(p => ({
      name: p.name,
      address: p.formatted_address,
      rating: p.rating,
      mapsUrl: `https://www.google.com/maps/place/?q=place_id:${p.place_id}`,
    }))

    return new Response(JSON.stringify({ configured: true, places }), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      },
    })
  } catch {
    return new Response(JSON.stringify({ error: 'Places lookup failed' }), { status: 500 })
  }
}
