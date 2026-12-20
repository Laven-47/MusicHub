export function formatDuration(milliseconds = 0) {
  if (!milliseconds) return '--:--'
  const totalSeconds = Math.round(milliseconds / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

export function formatSeconds(totalSeconds = 0) {
  const value = Math.max(0, Math.floor(totalSeconds || 0))
  const minutes = Math.floor(value / 60)
  const seconds = String(value % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

export function upscaleArtwork(url = '', size = 300) {
  if (!url) return ''
  return url.replace(/100x100bb/i, `${size}x${size}bb`)
}

export function uniqueByTrackId(items = []) {
  const seen = new Set()
  return items.filter((item) => {
    if (!item?.trackId || seen.has(item.trackId)) return false
    seen.add(item.trackId)
    return true
  })
}

export function songLink(song) {
  return { path: '/song/' + song.trackId, query: song.storefront === 'TW' ? { region: 'TW' } : {} }
}

export function alternateSourceSearch(song) {
  return {
    path: '/search',
    query: { q: song.trackName, source: 'tencent' },
  }
}

export function isDomesticSong(song) {
  return song?.source === 'netease'
}

export function sourceLabel(song) {
  if (song?.source === 'netease') return '网易云音乐'
  if (song?.source === 'tencent') return 'QQ 音乐'
  return 'Apple Music'
}

export function audioUrl(song) {
  if (song?.source === 'tencent') return ''
  const url = isDomesticSong(song) ? song.streamUrl : song?.previewUrl
  return typeof url === 'string' ? url.trim() : ''
}

export function playbackDuration(song, duration) {
  if (Number.isFinite(duration) && duration > 0) return duration
  if (!isDomesticSong(song)) return 30
  const seconds = song.trackTimeMillis / 1000
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0
}

export function formatStreamDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--'
  const time = formatDuration(seconds * 1000)
  return seconds <= 31 ? time + ' · 短片段' : time
}
