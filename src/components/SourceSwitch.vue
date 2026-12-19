<template>
  <div class="source-switch" role="group" aria-label="选择音源">
    <button :aria-pressed="!catalog.full" title="Apple Music 试听" @click="select(false)">
      Apple<span> 试听</span>
    </button>
    <button :aria-pressed="catalog.full" title="Audius 与 Jamendo 整曲播放" @click="select(true)">
      <span>多源</span>整曲
    </button>
  </div>
</template>
<script setup>
import { useRoute, useRouter } from 'vue-router'
import { useCatalog } from '../store/catalog'
const route = useRoute()
const router = useRouter()
const catalog = useCatalog()
function select(full) {
  if (full === catalog.full) return
  catalog.full = full
  // Keep the search intent, not the old source's tab and page.
  if (route.name === 'search') router.replace({ name: 'search', query: { q: route.query.q } })
  if (['song-detail', 'player'].includes(route.name)) router.push('/')
}
</script>
