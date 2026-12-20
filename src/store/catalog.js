import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { useStoredList } from './useStoredList'

// Deliberately session-only. Opening the site again starts with Apple's catalog.
export const useCatalog = defineStore('catalog', () => {
  const domestic = ref(false)
  return { domestic }
})

// Existing Apple keys stay untouched. Each catalog keeps its own limits and storage events.
export function useCatalogList(key, label, normalize) {
  const catalog = useCatalog()
  const apple = useStoredList(key, label, normalize)
  const domestic = useStoredList(key + ':domestic', label, normalize)
  const selected = computed(() => (catalog.domestic ? domestic : apple))
  return {
    items: computed(() => selected.value.items.value),
    storageError: computed(() => selected.value.storageError.value),
    save: (list) => selected.value.save(list),
  }
}
