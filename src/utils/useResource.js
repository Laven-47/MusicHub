import { ref, onScopeDispose } from 'vue'
import { errorMessage } from '../api/music'

// Consumers can share a request. Only its latest observer may update a given view.
export function useResource(initial = []) {
  const data = ref(initial)
  const loading = ref(false)
  const error = ref('')
  let revision = 0
  function reset() {
    revision++
    data.value = initial
    loading.value = false
    error.value = ''
  }
  async function load(fetchData) {
    reset()
    const token = revision
    loading.value = true
    try {
      const result = await fetchData()
      if (token === revision) data.value = result
    } catch (e) {
      if (token === revision) error.value = errorMessage(e)
    } finally {
      if (token === revision) loading.value = false
    }
  }
  onScopeDispose(() => revision++)
  return { data, loading, error, load, reset }
}
