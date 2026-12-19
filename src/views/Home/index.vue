<template>
  <section class="hero" :class="{ 'full-hero': full }" aria-label="今日精选">
    <div class="eyebrow"><AudioLines :size="19" /> {{ full ? '整曲精选' : '今日精选' }}</div>
    <template v-if="featured">
      <h1>
        <RouterLink :to="songLink(featured)" :title="featured.trackName" class="truncate">{{
          featured.trackName
        }}</RouterLink>
      </h1>
      <p class="truncate">
        {{ featured.artistName }}<span>·</span><SourceLink v-if="full" :song="featured" /><template
          v-else
          >{{ featured.collectionName }}</template
        >
      </p>
      <div class="hero-actions">
        <PlayButton text :song="featured" :songs="songs" />
        <HeartButton :song="featured" />
      </div>
      <div v-if="highlights.length > 1" class="slide-controls">
        <button class="icon" aria-label="上一首精选" @click="changeSlide(-1)">
          <ChevronLeft />
        </button>
        <span>0{{ slide + 1 }} / 0{{ highlights.length }}</span>
        <button class="icon" aria-label="下一首精选" @click="changeSlide(1)">
          <ChevronRight />
        </button>
      </div>
    </template>
    <template v-else>
      <h1>发现好音乐</h1>
      <RouterLink to="/search" class="pill">搜索歌曲<Search :size="16" /></RouterLink>
    </template>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>
        {{ full ? '热门单曲' : '华语经典' }}
        <small v-if="full && result">{{ result.providers }}</small>
      </h2>
      <button
        v-if="songs.length > 6"
        class="text-btn"
        @click="batch = (batch + 1) % Math.ceil(songs.length / 6)"
      >
        <RefreshCw />换一批
      </button>
    </div>
    <SourceNotice :failed="result?.failed" @retry="loadSongs" />
    <ResultState
      :loading="loading"
      :error="error"
      :empty="!songs.length ? '暂时没有精选歌曲' : ''"
      @retry="loadSongs"
    >
      <ResultsGrid :items="visibleSongs" :queue="songs" />
    </ResultState>
  </section>
  <section v-if="full" class="section">
    <h2>探索风格</h2>
    <div class="tags">
      <RouterLink
        v-for="q in [
          'Lo-fi',
          'Electronic',
          'Hip-Hop',
          'Acoustic',
          'Jazz',
          'Ambient',
          'Rock',
          'Pop',
        ]"
        :key="q"
        :to="{ path: '/search', query: { q } }"
        class="tag"
        >{{ q }}</RouterLink
      >
    </div>
  </section>
  <section v-for="row in discovery" :key="row.type" class="section">
    <div class="section-head">
      <h2>{{ row.title }}</h2>
      <RouterLink class="text-btn" :to="{ path: '/search', query: { q: row.term, tab: row.type } }"
        >查看更多<ChevronRight
      /></RouterLink>
    </div>
    <ResultState
      :loading="row.loading"
      :error="row.error"
      :empty="!row.data.length ? '暂无内容' : ''"
      @retry="row.reload"
    >
      <ResultsGrid :type="row.type" :items="row.data" />
    </ResultState>
  </section>
</template>
<script setup>
import { ref, computed, reactive } from 'vue'
import { AudioLines, ChevronLeft, ChevronRight, RefreshCw, Search } from '@lucide/vue'
import { getSongsByIds, searchAlbums, searchArtists } from '../../api/music'
import { useMusicStore } from '../../store/musicStore'
import { useResource } from '../../utils/useResource'
import { fullCatalog } from '../../api/fullMusic'
import { useCatalog } from '../../store/catalog'
import SourceLink from '../../components/SourceLink.vue'
import SourceNotice from '../../components/SourceNotice.vue'
import { songLink, audioUrl } from '../../utils/format'
import PlayButton from '../../components/PlayButton.vue'
import HeartButton from '../../components/HeartButton.vue'
import ResultState from '../../components/ResultState.vue'
import ResultsGrid from '../../components/ResultsGrid.vue'

// Selected tracks in listening order. Titles, availability and previews come from Apple.
const picks = [
  535824738, 541857030, 1071753628, 1443352467, 1081381266, 6775779188, 536115195, 905226302,
  1694849138, 542922095, 1158763996, 1487768988, 1624001324, 1443147414, 1788007696, 1443352465,
  183919743, 1422581998,
]
const music = useMusicStore()
const full = useCatalog().full
const { data: result, loading, error, load } = useResource(null)
const songs = computed(() => result.value?.tracks || [])
const batch = ref(0)
const slide = ref(0)
const highlights = computed(() => songs.value.filter(audioUrl).slice(0, 5))
const featured = computed(() => highlights.value[slide.value])
const visibleSongs = computed(() => {
  const start = batch.value * 6
  return [...songs.value.slice(start), ...songs.value.slice(0, start)].slice(0, 6)
})
function changeSlide(n) {
  slide.value = (slide.value + n + highlights.value.length) % highlights.value.length
}
async function loadSongs() {
  slide.value = 0
  batch.value = 0
  await load(async () => (full ? fullCatalog('', 18) : { tracks: await getSongsByIds(picks) }))
  if (!music.currentSong && featured.value) {
    music.setQueue(songs.value)
    music.setCurrentSong(featured.value)
  }
}
function section(title, type, term, search) {
  const resource = useResource()
  const reload = () => resource.load(() => search(term, 6))
  reload()
  return reactive({ title, type, term, ...resource, reload })
}
loadSongs()
const discovery = full
  ? []
  : [
      section('专辑精选', 'albums', '周杰伦', searchAlbums),
      section('人气歌手', 'artists', 'pop', searchArtists),
    ]
</script>
