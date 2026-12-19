import { defineStore } from 'pinia'
import { useStoredList } from './useStoredList'

const HISTORY_KEY = 'musichub:search-history'
const HISTORY_LIMIT = 8

function normalizeHistory(data) {
  const terms = data.filter((term) => typeof term === 'string').map((term) => term.trim())
  return [...new Set(terms.filter(Boolean))].slice(0, HISTORY_LIMIT)
}

export const useUserStore = defineStore('user', () => {
  const {
    items: searchHistory,
    save,
    storageError,
  } = useStoredList(HISTORY_KEY, '搜索记录', normalizeHistory)

  function addSearchHistory(keyword) {
    const value = keyword.trim()
    if (!value) return
    save(normalizeHistory([value, ...searchHistory.value]))
  }

  function clearSearchHistory() {
    save([])
  }

  return { searchHistory, addSearchHistory, clearSearchHistory, storageError }
})
