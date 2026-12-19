import axios from 'axios'
import { uniqueByTrackId } from '../utils/format'

const baseURL = 'https://api.audius.co/v1'
const validId = (id) => typeof id === 'string' && /^[A-Za-z0-9]+$/.test(id)

function appParams() {
  const apiKey = import.meta.env.VITE_AUDIUS_API_KEY?.trim()
  return apiKey ? { app_name: 'MusicHub', api_key: apiKey } : { app_name: 'MusicHub' }
}

async function request(path, params) {
  const { data } = await axios.get('/tracks' + path, {
    baseURL,
    params: { ...params, ...appParams() },
    timeout: 9000,
  })
  if (data?.data === undefined) throw new Error('INVALID_RESPONSE')
  return data.data
}

function isTrack(track) {
  return (
    validId(track?.id) &&
    typeof track.title === 'string' &&
    track.title.trim() &&
    typeof track.user?.name === 'string' &&
    track.user.name.trim()
  )
}

function canStream(track) {
  return (
    track.is_streamable === true &&
    track.access?.stream === true &&
    track.is_stream_gated === false &&
    !track.stream_conditions &&
    !track.is_unlisted &&
    !track.is_delete &&
    !track.is_scheduled_release &&
    track.is_available !== false &&
    !track.user.is_deactivated
  )
}

function link(path) {
  return typeof path === 'string' && path.startsWith('/') ? 'https://audius.co' + path : undefined
}

function normalizeTrack(track) {
  const album = track.album_backlink
  // The stream URL returned in metadata is signed and short-lived. Resolve via track ID on play.
  const stream = new URL(baseURL + '/tracks/' + track.id + '/stream')
  for (const [key, value] of Object.entries(appParams())) stream.searchParams.set(key, value)

  return {
    source: 'audius',
    trackId: 'audius:' + track.id,
    trackName: track.title.trim(),
    artistId: track.user.id,
    artistName: track.user.name.trim(),
    collectionId: album?.playlist_id,
    collectionName: album?.playlist_name,
    collectionViewUrl: link(album?.permalink),
    artworkUrl100: track.artwork?.['150x150'],
    artworkUrl300: track.artwork?.['480x480'],
    artworkUrl600: track.artwork?.['1000x1000'],
    streamUrl: stream.href,
    trackTimeMillis: Number.isFinite(track.duration) ? track.duration * 1000 : 0,
    primaryGenreName: track.genre,
    releaseDate: track.release_date,
    trackViewUrl: link(track.permalink),
  }
}

async function list(path, params) {
  const rows = await request(path, params)
  if (!Array.isArray(rows)) throw new Error('INVALID_RESPONSE')
  const valid = rows.filter(isTrack)
  if (rows.length && !valid.length) throw new Error('INVALID_RESPONSE')
  return uniqueByTrackId(valid.filter(canStream).map(normalizeTrack))
}

export function audiusTrending(limit = 24) {
  return list('/trending', { limit })
}

export async function audiusSearch(term, limit = 48) {
  const query = term.trim()
  return query ? list('/search', { query, limit }) : []
}

export async function audiusDetail(id) {
  if (!validId(id)) return null
  try {
    const track = await request('/' + id)
    if (track === null) return null
    if (!isTrack(track) || track.id !== id) throw new Error('INVALID_RESPONSE')
    return canStream(track) ? normalizeTrack(track) : null
  } catch (error) {
    if (error.response?.status === 404) return null
    throw error
  }
}
