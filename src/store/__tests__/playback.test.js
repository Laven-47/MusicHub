import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useMusicStore } from '../musicStore'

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
