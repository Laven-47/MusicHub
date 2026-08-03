import { onScopeDispose, ref } from 'vue'
import { defineStore } from 'pinia'

const HISTORY_KEY = 'musichub:search-history'
const HISTORY_LIMIT = 8

function readHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export const useUserStore = defineStore('user', () => {
  const searchHistory = ref(readHistory())

  function persist() {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(searchHistory.value))
  }

  function addSearchHistory(keyword) {
    const value = keyword.trim()
    if (!value) return
    searchHistory.value = [value, ...searchHistory.value.filter((item) => item !== value)].slice(
      0,
      HISTORY_LIMIT,
    )
    persist()
  }

  function clearSearchHistory() {
    searchHistory.value = []
    localStorage.removeItem(HISTORY_KEY)
  }

  function onStorage(event) {
    if (event.key !== HISTORY_KEY) return
    try {
      searchHistory.value = JSON.parse(event.newValue || '[]')
    } catch {
      searchHistory.value = []
    }
  }

  window.addEventListener('storage', onStorage)
  onScopeDispose(() => window.removeEventListener('storage', onStorage))

  return {
    searchHistory,
    addSearchHistory,
    clearSearchHistory,
  }
})
