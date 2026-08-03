import { computed, onScopeDispose, ref } from 'vue'
import { defineStore } from 'pinia'

const FAVORITE_KEY = 'musichub:favorites'
const FAVORITE_LIMIT = 200

function readFavorites() {
  try {
    const data = JSON.parse(localStorage.getItem(FAVORITE_KEY) || '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export const useMusicStore = defineStore('music', () => {
  const favorites = ref(readFavorites())
  const currentSong = ref(null)

  const favoriteIds = computed(() => new Set(favorites.value.map((song) => song.trackId)))
  const favoriteCount = computed(() => favorites.value.length)

  function persist() {
    localStorage.setItem(FAVORITE_KEY, JSON.stringify(favorites.value))
  }

  function setCurrentSong(song) {
    currentSong.value = song
  }

  function isFavorite(trackId) {
    return favoriteIds.value.has(trackId)
  }

  function toggleFavorite(song) {
    if (!song?.trackId) return

    if (isFavorite(song.trackId)) {
      favorites.value = favorites.value.filter((item) => item.trackId !== song.trackId)
    } else {
      favorites.value = [song, ...favorites.value].slice(0, FAVORITE_LIMIT)
    }

    persist()
  }

  function removeFavorite(trackId) {
    favorites.value = favorites.value.filter((song) => song.trackId !== trackId)
    persist()
  }

  function onStorage(event) {
    if (event.key !== FAVORITE_KEY) return
    try {
      favorites.value = JSON.parse(event.newValue || '[]')
    } catch {
      favorites.value = []
    }
  }

  window.addEventListener('storage', onStorage)
  onScopeDispose(() => window.removeEventListener('storage', onStorage))

  return {
    favorites,
    currentSong,
    favoriteIds,
    favoriteCount,
    setCurrentSong,
    isFavorite,
    toggleFavorite,
    removeFavorite,
  }
})
