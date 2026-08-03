import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useMusicStore } from '../musicStore'

const FAVORITE_KEY = 'musichub:favorites'

function makeSong(trackId) {
  return { trackId, trackName: `song-${trackId}`, artistName: 'artist' }
}

function fireStorageEvent(key, newValue) {
  const event = new Event('storage')
  Object.defineProperty(event, 'key', { value: key })
  Object.defineProperty(event, 'newValue', { value: newValue })
  window.dispatchEvent(event)
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('musicStore', () => {
  it('toggles a song into and out of favorites', () => {
    const store = useMusicStore()
    const song = makeSong(1)
    store.toggleFavorite(song)
    expect(store.favoriteIds.has(1)).toBe(true)
    expect(store.favoriteCount).toBe(1)
    store.toggleFavorite(song)
    expect(store.favoriteCount).toBe(0)
  })

  it('persists favorites to localStorage', () => {
    const store = useMusicStore()
    store.toggleFavorite(makeSong(1))
    expect(JSON.parse(localStorage.getItem(FAVORITE_KEY))).toEqual([
      { trackId: 1, trackName: 'song-1', artistName: 'artist' },
    ])
  })

  it('restores favorites from localStorage on init', () => {
    localStorage.setItem(FAVORITE_KEY, JSON.stringify([makeSong(9)]))
    const store = useMusicStore()
    expect(store.isFavorite(9)).toBe(true)
  })

  it('ignores invalid JSON in localStorage', () => {
    localStorage.setItem(FAVORITE_KEY, '{broken')
    const store = useMusicStore()
    expect(store.favoriteCount).toBe(0)
  })

  it('caps favorites at 200', () => {
    const store = useMusicStore()
    for (let i = 0; i < 205; i++) {
      store.toggleFavorite(makeSong(i))
    }
    expect(store.favoriteCount).toBe(200)
    expect(store.isFavorite(204)).toBe(true)
    expect(store.isFavorite(0)).toBe(false)
  })

  it('syncs favorites from a storage event in another tab', () => {
    const store = useMusicStore()
    store.toggleFavorite(makeSong(1))
    fireStorageEvent(FAVORITE_KEY, JSON.stringify([makeSong(2)]))
    expect(store.favoriteIds.has(2)).toBe(true)
    expect(store.favoriteIds.has(1)).toBe(false)
  })

  it('ignores storage events for other keys', () => {
    const store = useMusicStore()
    store.toggleFavorite(makeSong(1))
    fireStorageEvent('other-key', JSON.stringify([makeSong(2)]))
    expect(store.favoriteIds.has(1)).toBe(true)
  })

  it('setCurrentSong updates the current song', () => {
    const store = useMusicStore()
    store.setCurrentSong(makeSong(3))
    expect(store.currentSong.trackId).toBe(3)
  })

  it('removeFavorite removes a single song', () => {
    const store = useMusicStore()
    store.toggleFavorite(makeSong(1))
    store.toggleFavorite(makeSong(2))
    store.removeFavorite(1)
    expect(store.favoriteIds.has(1)).toBe(false)
    expect(store.favoriteIds.has(2)).toBe(true)
  })
})
