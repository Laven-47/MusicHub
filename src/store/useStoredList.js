import { onScopeDispose, ref } from 'vue'

// Lists stay usable in memory when storage is blocked or the quota is exhausted.
export function useStoredList(key, label, normalize) {
  const items = ref([])
  const storageError = ref('')

  function restore(raw) {
    try {
      const data = JSON.parse(raw || '[]')
      items.value = Array.isArray(data) ? normalize(data) : []
    } catch {
      items.value = []
    }
  }

  try {
    restore(localStorage.getItem(key))
  } catch {
    storageError.value = `无法读取${label}，当前页面仍可使用`
  }

  function save(list) {
    items.value = list
    try {
      if (list.length) localStorage.setItem(key, JSON.stringify(list))
      else localStorage.removeItem(key)
      storageError.value = ''
    } catch {
      storageError.value = `${label}更改仅在本页生效，刷新后可能丢失`
    }
  }

  function onStorage(event) {
    if (event.key !== key && event.key !== null) return
    restore(event.newValue)
    storageError.value = ''
  }

  window.addEventListener('storage', onStorage)
  onScopeDispose(() => window.removeEventListener('storage', onStorage))

  return { items, save, storageError }
}
