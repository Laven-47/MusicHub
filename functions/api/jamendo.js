const api = 'https://api.jamendo.com/v3.0/tracks/'
const validId = /^[1-9]\d{0,14}$/

function query(params) {
  for (const key of params.keys()) {
    if (!['id', 'q', 'limit'].includes(key) || params.getAll(key).length > 1) return null
  }
  const limit = params.get('limit') ?? '12'
  if (!/^[1-9]\d{0,2}$/.test(limit) || Number(limit) > 200) return null
  if (params.has('id')) {
    const id = params.get('id')
    return validId.test(id) && !params.has('q') ? { id, limit: '1' } : null
  }
  if (params.has('q')) {
    const search = params.get('q').trim()
    return search && search.length <= 200 ? { search, limit } : null
  }
  return { order: 'popularity_week', limit }
}

// Only return public media URLs. Some Jamendo responses include a client identifier
// in the optional "from" attribution parameter.
function publicUrl(raw, domain, clientId) {
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (!['https:', 'http:'].includes(url.protocol) || url.port || url.username || url.password)
      return ''
    if (url.hostname !== domain && !url.hostname.endsWith('.' + domain)) return ''
    url.protocol = 'https:'
    for (const [key, value] of [...url.searchParams]) {
      if (/^(client_id|access_token|token)$/i.test(key) || value.includes(clientId)) {
        url.searchParams.delete(key)
      }
    }
    return url.href.includes(clientId) ? '' : url.href
  } catch {
    return ''
  }
}

function normalize(row, clientId) {
  if (
    !validId.test(row?.id) ||
    typeof row.name !== 'string' ||
    !row.name.trim() ||
    typeof row.artist_name !== 'string' ||
    !row.artist_name.trim()
  )
    return null
  const streamUrl = publicUrl(row.audio, 'jamendo.com', clientId)
  if (!streamUrl) return null
  const cover = publicUrl(row.image || row.album_image, 'jamendo.com', clientId)
  return {
    source: 'jamendo',
    trackId: 'jamendo:' + row.id,
    trackName: row.name,
    artistName: row.artist_name,
    artistId: row.artist_id,
    collectionName: row.album_name,
    collectionId: row.album_id,
    artworkUrl100: cover,
    artworkUrl300: cover,
    artworkUrl600: cover,
    streamUrl,
    trackTimeMillis: Number(row.duration) > 0 ? Number(row.duration) * 1000 : 0,
    primaryGenreName: row.musicinfo?.tags?.genres?.[0] || '',
    releaseDate: row.releasedate,
    trackViewUrl: 'https://www.jamendo.com/track/' + row.id,
    licenseUrl: publicUrl(row.license_ccurl, 'creativecommons.org', clientId),
  }
}

function failure(status, error) {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return failure(405, 'method_not_allowed')
  const args = query(new URL(request.url).searchParams)
  if (!args) return failure(400, 'invalid_query')
  const clientId = env?.JAMENDO_CLIENT_ID?.trim()
  if (!clientId) {
    return Response.json(
      { configured: false, results: [] },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const url = new URL(api)
  for (const [key, value] of Object.entries({
    client_id: clientId,
    format: 'json',
    audioformat: 'mp31',
    include: 'musicinfo',
    imagesize: '300',
    ...args,
  }))
    url.searchParams.set(key, value)
  const signal = globalThis.AbortSignal.timeout(7000)
  try {
    const response = await fetch(url.href, { signal, redirect: 'error' })
    if (!response.ok) return failure(response.status === 429 ? 429 : 502, 'jamendo_error')
    const data = await response.json()
    if (data?.headers?.status !== 'success' || !Array.isArray(data.results)) {
      return failure(502, 'jamendo_error')
    }
    const results = data.results
      .filter((row) => !args.id || String(row?.id) === args.id)
      .map((row) => normalize(row, clientId))
      .filter(Boolean)
    return Response.json(
      { configured: true, results },
      { headers: { 'Cache-Control': 'private, max-age=60' } },
    )
  } catch {
    return signal.aborted ? failure(504, 'upstream_timeout') : failure(502, 'jamendo_error')
  }
}
