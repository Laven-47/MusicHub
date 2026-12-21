import axios from 'axios'
import { lyricUrls } from './domesticMusic'

export function parseLyrics(raw) {
  if (typeof raw !== 'string' || /^\s*[<{]/.test(raw)) return []
  const offset = Number(raw.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000
  const lines = []
  const plain = []
  for (const row of raw.split(/\r?\n/)) {
    const tags = [...row.matchAll(/\[(\d+):(\d{2})(?:[.:](\d+))?\]/g)]
    const text = row.replace(/^(?:\[[^\]]*\]\s*)+/, '').trim()
    if (!text) continue
    if (!tags.length) plain.push({ text, time: null })
    for (const [, min, sec, fraction] of tags) {
      lines.push({
        time: Math.max(0, Number(min) * 60 + Number(sec) + Number('0.' + (fraction || 0)) - offset),
        text,
      })
    }
  }
  return lines.length ? lines.sort((a, b) => a.time - b.time) : plain
}

export async function getLyrics(song, signal) {
  const options = { timeout: 6000, signal }
  const urls = lyricUrls(song.trackId)
  if (urls.length) {
    for (const url of urls) {
      try {
        const { data } = await axios.get(url, { ...options, responseType: 'text' })
        const lines = parseLyrics(data)
        if (lines.some((line) => line.time !== null)) return lines
      } catch (error) {
        if (signal.aborted || error.response?.status === 429 || url === urls.at(-1)) throw error
      }
    }
    return []
  }
  if (!song.artistName || !song.trackName) return []
  const { data } = await axios.get('https://lrclib.net/api/search', {
    ...options,
    params: { track_name: song.trackName, artist_name: song.artistName },
  })
  if (!Array.isArray(data)) throw new Error('INVALID_RESPONSE')
  const match = data.find(
    (item) =>
      item?.trackName?.toLowerCase() === song.trackName.toLowerCase() &&
      item.artistName?.toLowerCase() === song.artistName.toLowerCase() &&
      (!song.trackTimeMillis || Math.abs(item.duration - song.trackTimeMillis / 1000) < 5),
  )
  return parseLyrics(match?.plainLyrics || match?.syncedLyrics)
}
