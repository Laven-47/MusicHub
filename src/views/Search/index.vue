<template>
  <section class="page">
    <h1>{{ term ? '“' + term + '” 的搜索结果' : '搜索音乐' }}</h1>
    <div v-if="user.searchHistory.length" class="tags">
      <span>搜索历史</span>
      <RouterLink
        v-for="q in user.searchHistory"
        :key="q"
        :to="{ path: '/search', query: { q } }"
        class="tag"
        >{{ q }}</RouterLink
      >
      <button class="text-btn" @click="user.clearSearchHistory()"><Trash2 />清空</button>
    </div>
    <template v-if="term">
      <nav v-if="!full" class="tabs" aria-label="搜索类型">
        <RouterLink
          v-for="(tab, id) in tabs"
          :key="id"
          :class="{ selected: id === type }"
          :to="{ path: '/search', query: { q: term, tab: id } }"
          >{{ tab.title }}</RouterLink
        >
      </nav>
      <p v-else-if="!error" class="search-sources">
        整曲搜索 ·
        {{ result?.providers || '加载中' }}
      </p>
      <SourceNotice :failed="result?.failed" @retry="search" />
      <ResultState
        :loading="loading"
        :error="error"
        :empty="!items.length ? '没有找到相关' + tabs[type].title + '，换个关键词试试吧。' : ''"
        @retry="search"
      >
        <ResultsGrid :type="type" :items="visible" :queue="items" />
        <nav v-if="items.length > size" class="pager" aria-label="搜索结果分页">
          <button class="icon" :disabled="page === 1" aria-label="上一页" @click="goPage(page - 1)">
            <ChevronLeft />
          </button>
          <button
            v-for="n in pageCount"
            :key="n"
            class="icon"
            :aria-current="n === page ? 'page' : undefined"
            @click="goPage(n)"
          >
            {{ n }}
          </button>
          <button
            class="icon btn-next"
            :disabled="page === pageCount"
            aria-label="下一页"
            @click="goPage(page + 1)"
          >
            <ChevronRight />
          </button>
        </nav>
      </ResultState>
    </template>
    <div v-else class="tags">
      <span>试试搜索</span>
      <RouterLink
        v-for="q in suggestions"
        :key="q"
        :to="{ path: '/search', query: { q } }"
        class="tag"
        >{{ q }}</RouterLink
      >
    </div>
  </section>
</template>
<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Trash2, ChevronLeft, ChevronRight } from '@lucide/vue'
import { useUserStore } from '../../store/userStore'
import { searchAlbums, searchArtists, searchSongs } from '../../api/music'
import { useResource } from '../../utils/useResource'
import ResultState from '../../components/ResultState.vue'
import ResultsGrid from '../../components/ResultsGrid.vue'
import { useCatalog } from '../../store/catalog'
import { fullCatalog } from '../../api/fullMusic'
import SourceNotice from '../../components/SourceNotice.vue'
const full = useCatalog().full
const suggestions = full
  ? ['Skrillex', 'Lo-fi', 'Jazz', 'Ambient', 'Electronic']
  : ['周杰伦', '林俊杰', 'Taylor Swift', '孙燕姿', '五月天']
const user = useUserStore()
const route = useRoute()
const router = useRouter()
const tabs = {
  songs: { title: '歌曲', fetch: searchSongs, limit: 60 },
  artists: { title: '歌手', fetch: searchArtists, limit: 20 },
  albums: { title: '专辑', fetch: searchAlbums, limit: 24 },
}
const size = 12
const term = computed(() => String(route.query.q || '').trim())
const type = computed(() =>
  !full && ['artists', 'albums'].includes(route.query.tab) ? route.query.tab : 'songs',
)
const { data: result, error, loading, load, reset } = useResource(null)
const items = computed(() => result.value?.tracks || [])
const pageCount = computed(() => Math.ceil(items.value.length / size))
const page = computed(() =>
  Math.max(1, Math.min(parseInt(route.query.page, 10) || 1, pageCount.value)),
)
const visible = computed(() => items.value.slice((page.value - 1) * size, page.value * size))
function goPage(n) {
  router.push({ path: '/search', query: { ...route.query, page: n } })
}
function search() {
  const tab = tabs[type.value]
  if (term.value)
    load(async () =>
      full
        ? fullCatalog(term.value, tab.limit)
        : { tracks: await tab.fetch(term.value, tab.limit) },
    )
  else reset()
}
watch(
  term,
  (q) => {
    if (q && route.name === 'search') user.addSearchHistory(q)
  },
  { immediate: true },
)
watch([term, type], search, { immediate: true })
</script>
