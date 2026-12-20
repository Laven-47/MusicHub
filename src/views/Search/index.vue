<template>
  <section class="page">
    <h1>{{ term ? '“' + term + '” 的搜索结果' : '搜索音乐' }}</h1>
    <div v-if="user.searchHistory.length" class="tags">
      <span>搜索历史</span>
      <RouterLink v-for="q in user.searchHistory" :key="q" :to="searchLink(q)" class="tag">{{
        q
      }}</RouterLink>
      <button class="text-btn" @click="user.clearSearchHistory()"><Trash2 />清空</button>
    </div>
    <template v-if="term">
      <nav class="tabs" :aria-label="domestic ? '搜索平台' : '搜索类型'">
        <RouterLink
          v-for="(tab, id) in tabs"
          :key="id"
          :class="{ selected: id === selected }"
          :aria-current-value="id === selected ? 'page' : 'false'"
          :to="searchLink(term, id)"
          >{{ tab.title }}</RouterLink
        >
      </nav>
      <p v-if="selected === 'tencent' && items.length" class="tags">点击歌曲前往 QQ 音乐播放</p>
      <ResultState :loading="loading" :error="error" :empty="emptyMessage" @retry="search">
        <template v-if="domestic" #action>
          <RouterLink class="pill" :to="searchLink(term, alternate)"
            >在{{ tabs[alternate].title }}搜索</RouterLink
          >
        </template>
        <ResultsGrid :type="tabs[selected].type || selected" :items="visible" :queue="items" />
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
      <RouterLink v-for="q in suggestions" :key="q" :to="searchLink(q)" class="tag">{{
        q
      }}</RouterLink>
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
import { domesticArtists } from '../../utils/recommendations'
import { domesticCatalog, qqSearch } from '../../api/domesticMusic'
const domestic = useCatalog().domestic
const suggestions = domestic
  ? domesticArtists.slice(0, 5)
  : ['周杰伦', '林俊杰', 'Taylor Swift', '孙燕姿', '五月天']
const user = useUserStore()
const route = useRoute()
const router = useRouter()
const tabKey = domestic ? 'source' : 'tab'
const tabs = domestic
  ? {
      netease: { title: '网易云音乐', type: 'songs', fetch: domesticCatalog },
      tencent: { title: 'QQ 音乐', type: 'external', fetch: qqSearch },
    }
  : {
      songs: { title: '歌曲', fetch: searchSongs, limit: 60 },
      artists: { title: '歌手', fetch: searchArtists, limit: 20 },
      albums: { title: '专辑', fetch: searchAlbums, limit: 24 },
    }
const size = 12
const term = computed(() => String(route.query.q || '').trim())
const selected = computed(() => {
  const id = route.query[tabKey]
  if (typeof id === 'string' && Object.hasOwn(tabs, id)) return id
  return domestic ? 'netease' : 'songs'
})
const alternate = computed(() => (selected.value === 'netease' ? 'tencent' : 'netease'))
const { data: items, error, loading, load, reset } = useResource()
const emptyMessage = computed(() => {
  if (items.value.length) return ''
  return '没有找到相关' + (domestic ? '歌曲' : tabs[selected.value].title) + '，换个关键词试试吧。'
})
const pageCount = computed(() => Math.ceil(items.value.length / size))
const page = computed(() =>
  Math.max(1, Math.min(parseInt(route.query.page, 10) || 1, pageCount.value)),
)
const visible = computed(() => items.value.slice((page.value - 1) * size, page.value * size))
function searchLink(q, id = domestic ? selected.value : undefined) {
  return { path: '/search', query: id ? { q, [tabKey]: id } : { q } }
}
function goPage(n) {
  router.push({ path: '/search', query: { ...route.query, page: n } })
}
function search() {
  const tab = tabs[selected.value]
  if (term.value) load(() => tab.fetch(term.value, tab.limit))
  else reset()
}
watch(
  term,
  (q) => {
    if (q && route.name === 'search') user.addSearchHistory(q)
  },
  { immediate: true },
)
watch([term, selected], search, { immediate: true })
</script>
