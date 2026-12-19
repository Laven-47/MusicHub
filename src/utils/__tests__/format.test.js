import { describe, expect, it } from 'vitest'
import {
  audioUrl,
  formatDuration,
  formatSeconds,
  isFullSong,
  playbackDuration,
  songLink,
  sourceLabel,
  uniqueByTrackId,
  upscaleArtwork,
} from '../format'

describe('formatDuration', () => {
  it('formats milliseconds as m:ss', () => {
    expect(formatDuration(215000)).toBe('3:35')
  })

  it('returns --:-- for zero or missing input', () => {
    expect(formatDuration(0)).toBe('--:--')
    expect(formatDuration()).toBe('--:--')
  })

  it('pads seconds to two digits', () => {
    expect(formatDuration(61000)).toBe('1:01')
  })
})

describe('formatSeconds', () => {
  it('formats seconds as m:ss', () => {
    expect(formatSeconds(215)).toBe('3:35')
  })

  it('handles zero and negative values', () => {
    expect(formatSeconds(0)).toBe('0:00')
    expect(formatSeconds(-5)).toBe('0:00')
  })

  it('pads seconds to two digits', () => {
    expect(formatSeconds(61)).toBe('1:01')
  })
})

describe('upscaleArtwork', () => {
  it('replaces 100x100bb with the requested size', () => {
    const url = 'https://example.com/art/100x100bb.jpg'
    expect(upscaleArtwork(url, 600)).toBe('https://example.com/art/600x600bb.jpg')
  })

  it('handles size suffix variants like -75', () => {
    const url = 'https://example.com/art/100x100bb-75.jpg'
    expect(upscaleArtwork(url, 300)).toBe('https://example.com/art/300x300bb-75.jpg')
  })

  it('handles webp artwork', () => {
    const url = 'https://example.com/art/100x100bb.webp'
    expect(upscaleArtwork(url, 300)).toBe('https://example.com/art/300x300bb.webp')
  })

  it('is case-insensitive', () => {
    const url = 'https://example.com/art/100x100BB.JPG'
    expect(upscaleArtwork(url, 300)).toBe('https://example.com/art/300x300bb.JPG')
  })

  it('returns empty string for empty input', () => {
    expect(upscaleArtwork('')).toBe('')
    expect(upscaleArtwork()).toBe('')
  })

  it('leaves non-iTunes urls unchanged', () => {
    const url = 'https://example.com/art/custom.jpg'
    expect(upscaleArtwork(url, 300)).toBe(url)
  })
})

describe('uniqueByTrackId', () => {
  it('removes duplicate trackIds keeping the first occurrence', () => {
    const items = [{ trackId: 1 }, { trackId: 2 }, { trackId: 1 }]
    expect(uniqueByTrackId(items)).toEqual([{ trackId: 1 }, { trackId: 2 }])
  })

  it('drops items without a trackId', () => {
    const items = [{ trackId: 1 }, { name: 'no id' }]
    expect(uniqueByTrackId(items)).toEqual([{ trackId: 1 }])
  })

  it('returns an empty array for empty input', () => {
    expect(uniqueByTrackId()).toEqual([])
  })
})

describe('song sources', () => {
  const apple = { trackId: 123, trackTimeMillis: 217000, previewUrl: 'apple.m4a', storefront: 'TW' }

  it('keeps legacy Apple preview URLs and regional links', () => {
    expect(audioUrl(apple)).toBe('apple.m4a')
    expect(audioUrl({ ...apple, source: 'apple', streamUrl: 'ignored.mp3' })).toBe('apple.m4a')
    expect(sourceLabel(apple)).toBe('Apple Music')
    expect(isFullSong(apple)).toBe(false)
    expect(playbackDuration(apple)).toBe(30)
    expect(playbackDuration(apple, 27)).toBe(27)
    expect(songLink(apple)).toEqual({ path: '/song/123', query: { region: 'TW' } })
    expect(songLink({ trackId: 123 })).toEqual({ path: '/song/123', query: {} })
  })

  it.each([
    ['audius', 'Audius', 'abc'],
    ['jamendo', 'Jamendo', '123'],
  ])('uses %s stream URLs, duration and namespaced links', (source, label, id) => {
    const song = {
      source,
      trackId: source + ':' + id,
      streamUrl: 'song.mp3',
      trackTimeMillis: 225000,
    }
    expect(isFullSong(song)).toBe(true)
    expect(audioUrl(song)).toBe('song.mp3')
    expect(sourceLabel(song)).toBe(label)
    expect(songLink(song)).toEqual({ path: '/song/' + source + ':' + id, query: {} })
    expect(playbackDuration(song, 0)).toBe(225)
    expect(playbackDuration(song, 226.2)).toBe(226.2)
    expect(playbackDuration({ source })).toBe(0)
    expect(audioUrl({ source, previewUrl: 'wrong.m4a' })).toBe('')
  })

  it('rejects missing or blank audio URLs', () => {
    expect(audioUrl(null)).toBe('')
    expect(audioUrl({ source: 'audius', streamUrl: '   ' })).toBe('')
  })
})
