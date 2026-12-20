<template>
  <div class="source-switch" role="group" aria-label="选择音源">
    <button :aria-pressed="!catalog.domestic" title="Apple Music 试听" @click="select(false)">
      Apple<span> 试听</span>
    </button>
    <button :aria-pressed="catalog.domestic" title="网易云音乐 · Meting" @click="select(true)">
      国内<span>音源</span>
    </button>
  </div>
</template>
<script setup>
import { useRoute, useRouter } from 'vue-router'
import { useCatalog } from '../store/catalog'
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
</script>
