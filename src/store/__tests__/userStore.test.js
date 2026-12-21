import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '../userStore'

const HISTORY_KEY = 'musichub:search-history'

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

describe('userStore', () => {
  it('adds keywords to the front of history', () => {
    const store = useUserStore()
    store.addSearchHistory('周杰伦')
    store.addSearchHistory('林俊杰')
    expect(store.searchHistory).toEqual(['林俊杰', '周杰伦'])
  })

  it('deduplicates existing keywords', () => {
    const store = useUserStore()
    store.addSearchHistory('周杰伦')
    store.addSearchHistory('林俊杰')
    store.addSearchHistory('周杰伦')
    expect(store.searchHistory).toEqual(['周杰伦', '林俊杰'])
  })

  it('trims whitespace and ignores empty keywords', () => {
    const store = useUserStore()
    store.addSearchHistory('  周杰伦  ')
    store.addSearchHistory('   ')
    expect(store.searchHistory).toEqual(['周杰伦'])
  })

  it('keeps at most 8 entries', () => {
    const store = useUserStore()
    for (let i = 0; i < 10; i++) {
      store.addSearchHistory(`keyword-${i}`)
    }
    expect(store.searchHistory).toHaveLength(8)
    expect(store.searchHistory[0]).toBe('keyword-9')
  })

  it('persists history to localStorage', () => {
    const store = useUserStore()
    store.addSearchHistory('周杰伦')
    expect(localStorage.getItem(HISTORY_KEY)).toBe(JSON.stringify(['周杰伦']))
  })

  it('clears history and removes it from localStorage', () => {
    const store = useUserStore()
    store.addSearchHistory('周杰伦')
    store.clearSearchHistory()
    expect(store.searchHistory).toEqual([])
    expect(localStorage.getItem(HISTORY_KEY)).toBeNull()
  })

  it('syncs history from a storage event in another tab', () => {
    const store = useUserStore()
    store.addSearchHistory('周杰伦')
    fireStorageEvent(HISTORY_KEY, JSON.stringify(['林俊杰']))
    expect(store.searchHistory).toEqual(['林俊杰'])
  })

  it('restores history from localStorage on init', () => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(['林俊杰']))
    const store = useUserStore()
    expect(store.searchHistory).toEqual(['林俊杰'])
  })
})

it('隔离不同模式的搜索历史，新开页面仍从 Apple 开始', async () => {
  const { useCatalog } = await import('../catalog')
  const user = useUserStore()
  const catalog = useCatalog()
  user.addSearchHistory('晴天')
  catalog.domestic = true
  expect(user.searchHistory).toEqual([])
  user.addSearchHistory('许嵩')
  catalog.domestic = false
  expect(user.searchHistory).toEqual(['晴天'])
  catalog.domestic = true
  setActivePinia(createPinia())
  expect(useCatalog().domestic).toBe(false)
  expect(useUserStore().searchHistory).toEqual(['晴天'])
  useCatalog().domestic = true
  expect(useUserStore().searchHistory).toEqual(['许嵩'])
})
