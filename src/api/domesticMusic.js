import axios from 'axios'
import { uniqueByTrackId } from '../utils/format'

const meting = 'https://meting-api-omega.vercel.app/api'
const mirror = 'https://api.qijieya.cn/meting/'
const searchApi = 'https://api.vkeys.cn/v2/music/'
const chart = '3778678'
const requests = new Map()
const validId = (id) =>
  (typeof id === 'string' || Number.isSafeInteger(id)) && /^[1-9]\d{0,19}$/.test(id)
const text = (value) => (typeof value === 'string' ? value.trim() : '')

// Reuse the same search across pagination, recommendations and navigation.
// Never persist an expired CDN redirect or cache a failed request.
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

function parseUrl(value) {
  try {
    const url = new URL(value)
    if (['http:', 'https:'].includes(url.protocol) && !url.port && !url.username && !url.password)
      return url
  } catch {
    // Missing or malformed artwork is allowed.
  }
}

function metingId(url, type) {
  if (!url || ![meting, mirror].includes(url.origin + url.pathname)) return
  const params = url.searchParams
  if (params.get('server') !== 'netease' || params.get('type') !== type) return
  return params.get('id')
}

function media(endpoint, type, id) {
  return endpoint + '?server=netease&type=' + type + '&id=' + id
}

function artwork(value, size) {
  const url = parseUrl(value)
  if (!url) return ''
  if (/^p\d+\.music\.126\.net$/.test(url.hostname))
    return 'https://' + url.hostname + url.pathname + '?param=' + size + 'y' + size
  const id = metingId(url, 'pic')
  return validId(id) ? media(mirror, 'pic', id) + '&cover=' + size : ''
}

function neteaseSong(id, name, artist, cover) {
  if (!validId(id) || !text(name)) return null
  return {
    source: 'netease',
    trackId: 'netease:' + id,
    trackName: text(name),
    artistName: text(artist) || '未知歌手',
    artworkUrl100: artwork(cover, 100),
    artworkUrl300: artwork(cover, 300),
    artworkUrl600: artwork(cover, 600),
    trackViewUrl: 'https://music.163.com/song?id=' + id,
    streamUrl: media(mirror, 'url', id),
    fallbackUrl: media(meting, 'url', id),
  }
}

function normalize(rows, convert) {
  if (!Array.isArray(rows)) throw new Error('INVALID_RESPONSE')
  const songs = uniqueByTrackId(rows.map(convert))
  if (rows.length && !songs.length) throw new Error('INVALID_RESPONSE')
  return songs
}

async function metingTracks(endpoint, type, id) {
  const { data } = await axios.get(endpoint, {
    params: { server: 'netease', type, id },
    timeout: 5500,
  })
  return normalize(data, (row) =>
    neteaseSong(
      metingId(parseUrl(row?.url), 'url'),
      row?.title || row?.name,
      row?.author || row?.artist,
      row?.pic,
    ),
  )
}

// QQ search is only a directory of links to the original platform.
function qqLink(row) {
  const mid = text(row?.mid)
  if (!/^[A-Za-z0-9]{1,24}$/.test(mid) || !text(row.song)) return null
  const cover = parseUrl(row.cover)
  const image =
    cover?.hostname === 'y.qq.com' && /^\/music\/photo_new\/\w+\.jpg$/.test(cover.pathname)
      ? 'https://y.gtimg.cn' + cover.pathname.replace(/R\d+x\d+/, 'R300x300')
      : ''
  return {
    source: 'tencent',
    trackId: 'tencent:' + mid,
    trackName: text(row.song),
    artistName: text(row.singer) || '未知歌手',
    artworkUrl300: image,
    trackViewUrl: 'https://y.qq.com/n/ryqq/songDetail/' + mid,
  }
}

async function searchLinks(source, word) {
  const { data } = await axios.get(searchApi + source, { params: { word, num: 30 }, timeout: 6500 })
  if (data?.code !== 200) throw new Error('INVALID_RESPONSE')
  return normalize(
    data.data,
    source === 'tencent'
      ? qqLink
      : (row) => neteaseSong(row?.id, row?.song, row?.singer, row?.cover),
  )
}

async function lookup(type, id) {
  try {
    const songs = await metingTracks(meting, type, id)
    if (songs.length || type !== 'playlist') return songs
  } catch (error) {
    if (error.response?.status === 429) throw error
  }
  // The second Meting gateway serves playlists and individual tracks but its
  // search is unreliable. Use a separate public catalog for search failures.
  return type === 'search' ? searchLinks('netease', id) : metingTracks(mirror, type, id)
}

export async function domesticCatalog(term = '', limit = 30) {
  const q = term.trim()
  const songs = await cached('catalog:' + q, () =>
    q ? lookup('search', q) : lookup('playlist', chart),
  )
  return songs.slice(0, limit)
}

export async function domesticDetail(trackId) {
  const id = /^netease:([1-9]\d{0,19})$/.exec(trackId)?.[1]
  if (!id) return null
  const songs = await cached(trackId, () => lookup('song', id))
  return songs.find((song) => song.trackId === trackId) ?? null
}

export async function qqSearch(term) {
  const q = term.trim()
  return q ? cached('qq:' + q, () => searchLinks('tencent', q)) : []
}
