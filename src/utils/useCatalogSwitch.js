import { useRoute, useRouter } from 'vue-router'
import { useCatalog } from '../store/catalog'

export function useCatalogSwitch() {
  const route = useRoute()
  const router = useRouter()
  const catalog = useCatalog()
  function select(domestic) {
    if (domestic === catalog.domestic) return
    catalog.domestic = domestic
    // Keep the search intent, not the old source's tab and page.
    if (route.name === 'search') router.replace({ name: 'search', query: { q: route.query.q } })
    if (['song-detail', 'player'].includes(route.name)) router.push('/')
  }
  return { catalog, select }
}
