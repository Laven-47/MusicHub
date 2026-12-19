import { audiusDetail, audiusSearch, audiusTrending } from './audius'
import { jamendoDetail, jamendoSearch, jamendoTrending } from './jamendo'
import { uniqueByTrackId } from '../utils/format'

const requests = new Map()
let jamendoDisabled = false

// Cache catalog lookups briefly. Failed sources remain retryable independently.
function cached(key, read) {
  const hit = requests.get(key)
  if (hit && hit.until > Date.now()) return hit.promise
  if (requests.size >= 64) requests.delete(requests.keys().next().value)
  const promise = read().catch((error) => {
    if (requests.get(key)?.promise === promise) requests.delete(key)
    throw error
  })
  requests.set(key, { promise, until: Date.now() + 60000 })
  return promise
}

function mix(primary, extra, limit) {
  const tracks = []
  for (let i = 0; i * 2 < primary.length || i < extra.length; i++) {
    tracks.push(...primary.slice(i * 2, i * 2 + 2))
    if (extra[i]) tracks.push(extra[i])
  }
  return uniqueByTrackId(tracks).slice(0, limit)
}

// Take two Audius results for each Jamendo track, retaining order within each service.
// A single provider can fill all slots when the other returns fewer tracks.
export async function fullCatalog(term = '', limit = 60) {
  const q = term.trim()
  const key = JSON.stringify([q, limit])
  const [audius, jamendo] = await Promise.allSettled([
    cached('a' + key, () => (q ? audiusSearch(q, limit) : audiusTrending(limit))),
    jamendoDisabled
      ? []
      : cached('j' + key, () => (q ? jamendoSearch(q, limit) : jamendoTrending(limit))),
  ])
  if (jamendo.reason?.message === 'JAMENDO_NOT_CONFIGURED') jamendoDisabled = true
  if (audius.status === 'rejected' && (jamendoDisabled || jamendo.status === 'rejected'))
    throw audius.reason
  const failed =
    audius.status === 'rejected'
      ? 'Audius'
      : !jamendoDisabled && jamendo.status === 'rejected'
        ? 'Jamendo'
        : ''
  return {
    tracks: mix(audius.value || [], jamendo.value || [], limit),
    failed,
    providers: [
      audius.status === 'fulfilled' && 'Audius',
      !jamendoDisabled && jamendo.status === 'fulfilled' && 'Jamendo',
    ]
      .filter(Boolean)
      .join(' · '),
  }
}

export async function fullDetail(trackId) {
  const match = /^(audius|jamendo):([A-Za-z0-9]+)$/.exec(trackId)
  if (!match) return null
  const [, source, id] = match
  return source === 'audius' ? audiusDetail(id) : jamendoDetail(id)
}
