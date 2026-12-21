import { ITUNES_URL, readResults, validSongIds } from '../../src/api/itunes.js'

const keys = {
  '/api/search': ['term', 'media', 'entity', 'country', 'limit'],
  '/api/lookup': ['id', 'country'],
}

function upstreamUrl({ pathname, searchParams: params }) {
  const allowed = keys[pathname]
  for (const key of params.keys()) {
    if (!allowed.includes(key) || params.getAll(key).length > 1) return null
  }
  const country = params.get('country') ?? 'CN'
  if (!['CN', 'TW'].includes(country)) return null

  if (pathname === '/api/lookup') {
    const id = params.get('id')
    if (!id || !validSongIds(id.split(','))) return null
    const url = new URL('/lookup', ITUNES_URL)
    url.searchParams.set('country', country)
    url.searchParams.set('id', id)
    return url
  }

  const term = params.get('term')?.trim()
  const entity = params.get('entity') ?? 'song'
  const limit = params.get('limit') ?? '48'
  if (!term || term.length > 200 || (params.get('media') ?? 'music') !== 'music') return null
  if (!['song', 'musicArtist', 'album'].includes(entity)) return null
  if (!/^[1-9]\d{0,2}$/.test(limit) || Number(limit) > 200) return null

  const url = new URL('/search', ITUNES_URL)
  url.searchParams.set('term', term)
  url.searchParams.set('media', 'music')
  url.searchParams.set('entity', entity)
  url.searchParams.set('country', country)
  url.searchParams.set('limit', limit)
  return url
}

function failure(status, error, headers = {}) {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

export async function onRequest({ request, waitUntil }) {
  const url = new URL(request.url)
  if (!keys[url.pathname]) return failure(404, 'not_found')
  if (request.method !== 'GET') return failure(405, 'method_not_allowed', { Allow: 'GET' })
  const upstream = upstreamUrl(url)
  if (!upstream) return failure(400, 'invalid_query')

  // Pages has a per-location Cache API. Vite uses the same function without it.
  const cache = globalThis.caches?.default
  url.search = upstream.search
  const hit = await cache?.match(url.href).catch(() => null)
  if (hit) return hit

  const signal = globalThis.AbortSignal.timeout(7000)
  try {
    const response = await fetch(upstream.href, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MusicHub/1.0 (+https://github.com/Laven-47/MusicHub)',
      },
      signal,
    })
    if (!response.ok) {
      const after = response.headers.get('Retry-After')
      return failure(response.status, 'upstream_error', after ? { 'Retry-After': after } : {})
    }

    const results = readResults(await response.json(), upstream.searchParams.get('entity'))
    const output = Response.json(
      { resultCount: results.length, results },
      {
        headers: { 'Cache-Control': 'public, max-age=' + (results.length ? 300 : 60) },
      },
    )
    if (cache && waitUntil) waitUntil(cache.put(url.href, output.clone()).catch(() => {}))
    return output
  } catch {
    return signal.aborted ? failure(504, 'upstream_timeout') : failure(502, 'invalid_upstream')
  }
}
