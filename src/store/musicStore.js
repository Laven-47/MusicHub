import { computed } from 'vue'
import { defineStore } from 'pinia'
import { uniqueByTrackId } from '../utils/format'
import { usePlayback } from './usePlayback'
import { useStoredList } from './useStoredList'

const FAVORITE_LIMIT = 200
const RECENT_LIMIT = 30

export const useMusicStore = defineStore('music', () => {
  const favoriteList = useStoredList('musichub:favorites', '收藏', (list) =>
    uniqueByTrackId(list).slice(0, FAVORITE_LIMIT),
  )
  const recentList = useStoredList('musichub:recent', '最近试听', (list) =>
    uniqueByTrackId(list).slice(0, RECENT_LIMIT),
  )
  const storageError = computed(
    () => favoriteList.storageError.value || recentList.storageError.value,
  )
  const favorites = favoriteList.items
  const recentSongs = recentList.items
  const favoriteIds = computed(() => new Set(favorites.value.map((song) => song.trackId)))
  const favoriteCount = computed(() => favorites.value.length)

  function isFavorite(trackId) {
    return favoriteIds.value.has(trackId)
  }

  function toggleFavorite(song) {
    if (!song?.trackId) return
    if (isFavorite(song.trackId)) removeFavorite(song.trackId)
    else favoriteList.save([song, ...favorites.value].slice(0, FAVORITE_LIMIT))
  }

  function removeFavorite(trackId) {
    favoriteList.save(favorites.value.filter((song) => song.trackId !== trackId))
  }

  function remember(song) {
    if (recentSongs.value[0]?.trackId === song.trackId) return
    recentList.save(uniqueByTrackId([song, ...recentSongs.value]).slice(0, RECENT_LIMIT))
  }

  function clearRecent() {
    recentList.save([])
  }

  return {
    favorites,
    favoriteIds,
    favoriteCount,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    recentSongs,
    clearRecent,
    storageError,
    ...usePlayback(remember),
  }
})
