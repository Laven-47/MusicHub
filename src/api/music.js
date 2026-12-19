import axios from 'axios'
import { uniqueByTrackId, upscaleArtwork } from '../utils/format'
import { ITUNES_URL, readResults, validSongIds } from './itunes'

const cache = new Map()
const pending = new Map()
const retryAt = new Map()
const timeoutCodes = ['ECONNABORTED', 'ETIMEDOUT']

export function errorMessage(error) {
  if (error?.message === 'JAMENDO_NOT_CONFIGURED') return '此站点暂未启用 Jamendo，无法加载这首歌。'
  const status = error?.response?.status
  if (status === 429 || error?.message === 'RATE_LIMITED') {
    return '音乐服务请求过于频繁，请稍后再试。'
  }
  if (timeoutCodes.includes(error?.code) || status === 504) {
    return '音乐服务响应超时，请稍后重试。'
  }
  if (error?.message === 'INVALID_RESPONSE') return '音乐服务返回了异常数据，请稍后重试。'
  if (error?.code === 'ERR_NETWORK') return '无法连接音乐服务，请检查网络后重试。'
  return '音乐服务暂时不可用，请稍后重试。'
}

async function request(baseURL, path, params) {
  if (Date.now() < retryAt.get(baseURL)) throw new Error('RATE_LIMITED')

  try {
    const { data } = await axios.get(path, {
      baseURL,
      params,
      timeout: baseURL === ITUNES_URL ? 5000 : 8500,
    })
    return readResults(data, params.entity)
  } catch (error) {
    if (error.response?.status === 429) {
      const after = error.response.headers?.['retry-after']
      const until = /^\d+$/.test(after) ? Date.now() + Number(after) * 1000 : Date.parse(after)
      retryAt.set(baseURL, until > Date.now() ? until : Date.now() + 30000)
    }
    throw error
  }
}

async function fetchResults(path, params) {
  try {
    return await request(ITUNES_URL, path, params)
  } catch (error) {
    // Retry transport failures and invalid upstream responses once. In particular, a 429 must
    // not trigger more requests via another endpoint or storefront.
    if (
      error.code === 'ERR_NETWORK' ||
      error.message === 'INVALID_RESPONSE' ||
      timeoutCodes.includes(error.code) ||
      error.response?.status >= 500
    ) {
      return request('/api', path, params)
    }
    throw error
  }
}

function query(path, params) {
  const key = JSON.stringify([path, params])
  const hit = cache.get(key)
  if (hit?.expires > Date.now()) return Promise.resolve(hit.rows)
  if (pending.has(key)) return pending.get(key)

  const result = fetchResults(path, params)
    .then((rows) => {
      cache.delete(key)
      if (cache.size >= 100) cache.delete(cache.keys().next().value)
      cache.set(key, { rows, expires: Date.now() + (rows.length ? 300000 : 60000) })
      return rows
    })
    .finally(() => pending.delete(key))

  pending.set(key, result)
  return result
}

function normalizeSong(item, storefront) {
  return {
    trackId: item.trackId,
    trackName: item.trackName,
    artistId: item.artistId,
    artistName: item.artistName,
    collectionId: item.collectionId,
    collectionName: item.collectionName,
    artworkUrl100: item.artworkUrl100,
    artworkUrl300: upscaleArtwork(item.artworkUrl100, 300),
    artworkUrl600: upscaleArtwork(item.artworkUrl100, 600),
    previewUrl: item.previewUrl,
    trackTimeMillis: item.trackTimeMillis,
    primaryGenreName: item.primaryGenreName,
    releaseDate: item.releaseDate,
    country: item.country,
    storefront,
    trackViewUrl: item.trackViewUrl,
    collectionViewUrl: item.collectionViewUrl,
  }
}

function normalizeArtist(item) {
  return {
    artistId: item.artistId,
    artistName: item.artistName,
    primaryGenreName: item.primaryGenreName,
    artistLinkUrl: item.artistLinkUrl,
  }
}

function normalizeAlbum(item) {
  return {
    collectionId: item.collectionId,
    collectionName: item.collectionName,
    artistName: item.artistName,
    artworkUrl100: item.artworkUrl100,
    artworkUrl300: upscaleArtwork(item.artworkUrl100, 300),
    releaseDate: item.releaseDate,
    primaryGenreName: item.primaryGenreName,
    collectionViewUrl: item.collectionViewUrl,
  }
}

async function search(term, limit, entity, normalize) {
  term = term.trim()
  if (!term) return []
  const storefronts = entity === 'musicArtist' ? ['CN'] : ['CN', 'TW']
  for (const country of storefronts) {
    const rows = await query('/search', { term, media: 'music', entity, country, limit })
    if (rows.length) return rows.map((row) => normalize(row, country))
  }
  return []
}

export async function searchSongs(term, limit = 48) {
  return uniqueByTrackId(await search(term, limit, 'song', normalizeSong))
}

export function searchArtists(term, limit = 20) {
  return search(term, limit, 'musicArtist', normalizeArtist)
}

export function searchAlbums(term, limit = 24) {
  return search(term, limit, 'album', normalizeAlbum)
}

export async function getSongsByIds(ids, storefront = 'CN') {
  if (!validSongIds(ids)) return []
  const orderedIds = [...new Set(ids.map(String))]
  const id = orderedIds.join(',')
  for (const country of storefront === 'TW' ? ['TW', 'CN'] : ['CN', 'TW']) {
    const rows = await query('/lookup', { id, country })
    const tracks = new Map(
      rows
        .filter((row) => !row.kind || row.kind === 'song')
        .map((row) => [String(row.trackId), row]),
    )
    const songs = orderedIds
      .filter((key) => tracks.has(key))
      .map((key) => normalizeSong(tracks.get(key), country))
    if (songs.length) return songs
  }
  return []
}

export async function getSongDetail(trackId, storefront = 'CN') {
  const [song] = await getSongsByIds([trackId], storefront)
  return song ?? null
}
