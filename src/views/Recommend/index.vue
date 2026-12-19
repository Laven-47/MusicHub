<template>
  <section class="page">
    <div class="section-head">
      <h1>为你推荐</h1>
      <button class="text-btn" :disabled="loading" @click="refresh">
        <RefreshCw :class="{ spin: loading }" />换一批
      </button>
    </div>
    <div class="tags">
      <span>灵感来自</span>
      <RouterLink v-for="q in terms" :key="q" class="tag" :to="{ path: '/search', query: { q } }">{{
        q
      }}</RouterLink>
    </div>
    <p v-if="partial" role="status">
      部分推荐暂时无法加载。<button class="text-btn" @click="refresh">重试</button>
    </p>
    <ResultState
      :loading="loading"
      :error="error"
      :empty="!visible.length ? '没有新的推荐，试试搜索其他喜欢的音乐。' : ''"
      @retry="refresh"
    >
      <template #action><RouterLink class="pill" to="/search">去搜索</RouterLink></template>
      <ResultsGrid :items="visible" />
    </ResultState>
  </section>
</template>
<script setup>
import { computed, ref } from 'vue'
import { RefreshCw } from '@lucide/vue'
import { useCatalog } from '../../store/catalog'
import { fullCatalog } from '../../api/fullMusic'
import { getFullTerms, getRecommendationTerms } from '../../utils/recommendations'
import { useMusicStore } from '../../store/musicStore'
import { useUserStore } from '../../store/userStore'
import { searchSongs } from '../../api/music'
import { uniqueByTrackId } from '../../utils/format'
import { useResource } from '../../utils/useResource'
import ResultState from '../../components/ResultState.vue'
import ResultsGrid from '../../components/ResultsGrid.vue'
const full = useCatalog().full
const music = useMusicStore()
const user = useUserStore()
const terms = ref([])
const { data: songs, loading, error, load } = useResource()
const partial = ref(false)
const offset = ref(0)
const visible = computed(() =>
  [...songs.value.slice(offset.value), ...songs.value.slice(0, offset.value)].slice(0, 18),
)
function refresh() {
  if (loading.value) return
  const suggest = full ? getFullTerms : getRecommendationTerms
  terms.value = suggest({
    favorites: music.favorites,
    searchHistory: user.searchHistory,
  })
  partial.value = false
  const next = songs.value.length ? offset.value + 18 : 0
  load(async () => {
    const batches = await Promise.allSettled(
      terms.value.map(async (q) =>
        full ? fullCatalog(q, 18) : { tracks: await searchSongs(q, 18) },
      ),
    )
    const responses = batches
      .filter((batch) => batch.status === 'fulfilled')
      .map((batch) => batch.value)
    if (!responses.length) throw batches[0].reason
    partial.value = responses.length < batches.length || responses.some((item) => item.failed)
    const results = responses.map((item) => item.tracks)
    const interleaved = Array.from({ length: 18 }, (_, i) => results.map((list) => list[i])).flat()
    const available = uniqueByTrackId(interleaved).filter((song) => !music.isFavorite(song.trackId))
    offset.value = available.length ? next % available.length : 0
    return available
  })
}
refresh()
</script>
