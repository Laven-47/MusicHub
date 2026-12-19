import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useMusicStore } from '../musicStore'
import { useUserStore } from '../userStore'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

afterEach(() => {
  useMusicStore().$dispose()
  useUserStore().$dispose()
  vi.restoreAllMocks()
})

it('keeps searches and favorites working when storage is blocked and recovers after a write', () => {
  for (const method of ['getItem', 'setItem', 'removeItem']) {
    vi.spyOn(window.Storage.prototype, method).mockImplementation(() => {
      throw new Error('Storage blocked')
    })
  }
  const user = useUserStore()
  const music = useMusicStore()
  user.addSearchHistory('光年之外')
  expect(user.searchHistory).toEqual(['光年之外'])
  user.clearSearchHistory()
  expect(user.searchHistory).toEqual([])
  expect(user.storageError).toBeTruthy()
  music.toggleFavorite({ trackId: 9 })
  expect(music.isFavorite(9)).toBe(true)
  expect(music.storageError).toBeTruthy()
  vi.restoreAllMocks()
  user.addSearchHistory('华语')
  expect(user.storageError).toBe('')
  music.removeFavorite(9)
  music.clearRecent()
  expect(music.storageError).toBe('')
})

it('filters malformed entries on load and on updates from another tab', () => {
  const key = 'musichub:search-history'
  localStorage.setItem(key, JSON.stringify([null, {}, ' 海 ', '海']))
  localStorage.setItem('musichub:favorites', JSON.stringify([null, { trackId: 11 }]))
  expect(useMusicStore().favorites).toEqual([{ trackId: 11 }])
  expect(useUserStore().searchHistory).toEqual(['海'])
  window.dispatchEvent(new window.StorageEvent('storage', { key, newValue: '42' }))
  expect(useUserStore().searchHistory).toEqual([])
  window.dispatchEvent(new window.StorageEvent('storage', { key: null }))
  expect(useMusicStore().favorites).toEqual([])
})
