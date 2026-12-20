import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useMusicStore } from '../musicStore'
import { useCatalog } from '../catalog'

function track(id) {
  return { trackId: id, previewUrl: `https://example.org/${id}.m4a`, storefront: 'TW' }
}

let store
let audio
let AudioMock

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  audio = {
    paused: true,
    pause: vi.fn(() => {
      audio.paused = true
      audio.onpause()
    }),
    play: vi.fn(async () => {
      audio.paused = false
      audio.onplaying()
    }),
    removeAttribute: vi.fn(() => {
      audio.src = ''
    }),
    load: vi.fn(),
  }
  AudioMock = vi.fn(() => audio)
  vi.stubGlobal('Audio', AudioMock)
  store = useMusicStore()
})

afterEach(() => {
  store.$dispose()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('preview playback', () => {
  it('starts synchronously on first tap and shares progress, volume and pause state', async () => {
    store.setCurrentSong(track(1))
    expect(AudioMock).not.toHaveBeenCalled()
    expect(store.recentSongs).toEqual([])
    const pending = store.togglePlayback()
    expect(audio.play).toHaveBeenCalledOnce()
    expect(audio.src).toBe(track(1).previewUrl)
    expect(audio.volume).toBe(0.8)
    await pending
    expect(store.playing).toBe(true)
    audio.duration = 28.5
    audio.onloadedmetadata()
    audio.currentTime = 3
    audio.ontimeupdate()
    expect(store.progress).toBe(3)
    store.seek(33)
    expect(audio.currentTime).toBe(28.5)
    store.seek(5)
    store.setVolume(-1)
    expect(audio.volume).toBe(0)
    await store.togglePlayback(track(1))
    expect(store.playing).toBe(false)
    await store.togglePlayback()
    expect(store.progress).toBe(5)
    expect(AudioMock).toHaveBeenCalledOnce()
  })

  it('ignores stale playback rejections, including an interrupted start', async () => {
    let rejectFirst
    audio.play.mockImplementationOnce(() => new Promise((_, reject) => (rejectFirst = reject)))
    const first = store.togglePlayback(track(1))
    expect(store.buffering).toBe(true)
    await store.togglePlayback(track(2))
    audio.onpause()
    rejectFirst(new Error('superseded'))
    await first
    expect(store.playbackError).toBe('')
    expect(store.playing).toBe(true)
    expect(store.recentSongs).toEqual([track(2)])
    expect(audio.src).toBe(track(2).previewUrl)
    expect(AudioMock).toHaveBeenCalledOnce()
    audio.onwaiting()
    expect(store.buffering).toBe(true)
    await store.togglePlayback()
    expect(store.buffering).toBe(false)
  })

  it('exposes playback failures and retries on the next tap', async () => {
    audio.play.mockRejectedValueOnce(new Error('unsupported'))
    await store.togglePlayback(track(3))
    expect(store.playbackError).toBeTruthy()
    expect(store.recentSongs).toEqual([])
    expect(store.buffering).toBe(false)
    await store.togglePlayback()
    expect(store.playbackError).toBe('')
    expect(store.playing).toBe(true)
    audio.error = { code: 2 }
    audio.onerror()
    expect(store.playbackError).toBeTruthy()
    expect(store.playing).toBe(false)
  })

  it('only queues playable tracks, wraps manual navigation and stops when the preview ends', async () => {
    store.setQueue([track(1), track(1), { trackId: 3 }, track(2)])
    await store.togglePlayback(track(4))
    expect(store.queue).toEqual([track(4), track(1), track(2)])
    store.removeFromQueue(4)
    store.removeFromQueue(1)
    expect(store.queue).toEqual([track(4), track(2)])
    await store.playNext(-1)
    expect(store.currentSong.trackId).toBe(2)
    await store.playNext()
    expect(store.currentSong.trackId).toBe(4)
    audio.ended = true
    audio.onended()
    expect(store.playing).toBe(false)
    expect(store.progress).toBe(0)
    expect(store.currentSong.trackId).toBe(4)
    expect(audio.play).toHaveBeenCalledTimes(3)
  })

  it('keeps 30 distinct recent songs in order and allows clearing them', async () => {
    for (let i = 1; i <= 31; i++) await store.togglePlayback(track(i))
    await store.togglePlayback(track(2))
    expect(store.recentSongs).toHaveLength(30)
    expect(store.recentSongs[0]).toEqual(track(2))
    expect(store.recentSongs[1]).toEqual(track(31))
    expect(store.recentSongs[29]).toEqual(track(3))
    store.$dispose()
    setActivePinia(createPinia())
    store = useMusicStore()
    expect(store.recentSongs).toHaveLength(30)
    store.clearRecent()
    expect(store.recentSongs).toEqual([])
    expect(localStorage.getItem('musichub:recent')).toBeNull()
  })
})

describe('domestic playback', () => {
  const domesticTrack = (id) => ({
    source: 'netease',
    trackId: 'netease:' + id,
    streamUrl: 'https://example.org/' + id + '.mp3',
  })
  beforeEach(() => {
    useCatalog().domestic = true
  })
  const first = domesticTrack(1)
  const second = domesticTrack(2)
  const backedUp = { ...first, fallbackUrl: 'https://other.example.org/1.mp3' }

  it('starts the same song on the backup gateway once, then resumes that stream', async () => {
    audio.play.mockRejectedValueOnce(new Error('unavailable'))
    await store.togglePlayback(backedUp)
    expect(audio.src).toBe(backedUp.fallbackUrl)
    expect(store.recentSongs).toEqual([backedUp])
    expect(store.playbackError).toBe('')
    await store.togglePlayback()
    await store.togglePlayback()
    expect(audio.src).toBe(backedUp.fallbackUrl)
    expect(audio.play).toHaveBeenCalledTimes(3)
    audio.error = { code: 2 }
    audio.onerror()
    expect(audio.play).toHaveBeenCalledTimes(3)
    expect(store.playbackError).toBeTruthy()
  })

  it('handles a media error followed by a stale rejection without cancelling the backup', async () => {
    let rejectFirst
    audio.play.mockImplementationOnce(() => new Promise((_, reject) => (rejectFirst = reject)))
    const pending = store.togglePlayback(backedUp)
    audio.error = { code: 4 }
    audio.onerror()
    rejectFirst(new Error('unsupported'))
    await pending
    expect(audio.src).toBe(backedUp.fallbackUrl)
    expect(store.playing).toBe(true)
    expect(store.playbackError).toBe('')
  })

  it('stops retrying on two failed streams and restarts with the primary on explicit retry', async () => {
    audio.play.mockRejectedValueOnce(new Error()).mockRejectedValueOnce(new Error())
    await store.togglePlayback(backedUp)
    expect(audio.play).toHaveBeenCalledTimes(2)
    expect(store.playbackError).toBeTruthy()
    expect(store.recentSongs).toEqual([])
    await store.togglePlayback()
    expect(audio.src).toBe(first.streamUrl)
    expect(store.playing).toBe(true)
  })

  it('does not retry when user interaction is required', async () => {
    audio.play.mockRejectedValueOnce({ name: 'NotAllowedError' })
    await store.togglePlayback(backedUp)
    expect(audio.play).toHaveBeenCalledOnce()
    expect(store.playbackError).toContain('点击')
  })

  it('times out a stalled gateway and clears pending retries on source switch', async () => {
    vi.useFakeTimers()
    audio.play.mockImplementation(() => new Promise(() => {}))
    store.togglePlayback(backedUp)
    vi.advanceTimersByTime(12000)
    expect(audio.src).toBe(backedUp.fallbackUrl)
    vi.advanceTimersByTime(12000)
    expect(store.playbackError).toBeTruthy()
    store.togglePlayback(backedUp)
    useCatalog().domestic = false
    vi.advanceTimersByTime(24000)
    expect(audio.play).toHaveBeenCalledTimes(3)
    expect(store.playbackError).toBe('')
    expect(store.currentSong).toBeNull()
  })

  it('measures the returned media per song and clamps seeking to the available clip', async () => {
    await store.togglePlayback(first)
    audio.duration = 171
    audio.onloadedmetadata()
    expect(store.duration).toBe(171)
    await store.togglePlayback(second)
    expect(store.duration).toBe(0)
    audio.duration = 30
    audio.ondurationchange()
    store.seek(120)
    expect(store.duration).toBe(30)
    expect(audio.currentTime).toBe(30)
  })

  it('keeps identical numeric IDs from different sources distinct in queue, history and favorites', async () => {
    const songs = [first, second]
    store.setQueue([...songs, first, { source: 'netease', trackId: 'netease:99' }])
    expect(store.queue).toEqual(songs)
    await store.togglePlayback(first)
    expect(audio.src).toBe(first.streamUrl)
    await store.playNext()
    expect(audio.src).toBe(second.streamUrl)
    expect(store.recentSongs).toEqual([second, first])
    songs.forEach((song) => store.toggleFavorite(song))
    expect(store.favorites).toEqual([second, first])
    useCatalog().domestic = false
    expect(store.favorites).toEqual([])
    expect(store.recentSongs).toEqual([])
    store.toggleFavorite(track(1))
    await store.togglePlayback(track(1))
    expect(audio.src).toBe(track(1).previewUrl)
    expect(store.favorites).toEqual([track(1)])
    expect(store.recentSongs).toEqual([track(1)])
    expect(store.queue).toEqual([track(1)])
    useCatalog().domestic = true
    expect(store.favorites).toEqual([second, first])
    expect(store.recentSongs).toEqual([second, first])
    expect(AudioMock).toHaveBeenCalledOnce()
  })

  it('releases media and discards stale playback events on a source switch', async () => {
    await store.togglePlayback(second)
    audio.duration = 224
    audio.onloadedmetadata()
    store.seek(180)
    expect(store.progress).toBe(180)
    useCatalog().domestic = false
    audio.onloadedmetadata()
    audio.ontimeupdate()
    audio.error = { code: 2 }
    audio.onerror()
    expect(audio.paused).toBe(true)
    expect(audio.src).toBe('')
    expect(store.currentSong).toBeNull()
    expect(store.queue).toEqual([])
    expect(store.playbackError).toBe('')
    expect(store.duration).toBe(0)
    expect(store.progress).toBe(0)
    expect(store.playing).toBe(false)
    expect(store.buffering).toBe(false)
    expect(store.recentSongs).toEqual([])
    useCatalog().domestic = true
    expect(store.recentSongs).toEqual([second])
  })

  it('restores each catalog separately after a fresh visit starts on Apple', async () => {
    store.toggleFavorite(second)
    await store.togglePlayback(first)
    store.$dispose()
    setActivePinia(createPinia())
    store = useMusicStore()
    expect(useCatalog().domestic).toBe(false)
    expect(store.favorites).toEqual([])
    expect(store.recentSongs).toEqual([])
    useCatalog().domestic = true
    expect(store.favorites).toEqual([second])
    expect(store.recentSongs).toEqual([first])
    expect(store.currentSong).toBeNull()
    expect(store.queue).toEqual([])
  })

  it('loads fresh stream URLs for paused songs and keeps the queue up to date', async () => {
    await store.togglePlayback(first)
    await store.togglePlayback()
    const fresh = { ...first, streamUrl: first.streamUrl + '?updated' }
    await store.togglePlayback(fresh)
    expect(audio.src).toBe(fresh.streamUrl)
    expect(store.queue).toEqual([fresh])
  })
})
