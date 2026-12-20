<template>
  <section class="page">
    <ResultState
      :loading="loading"
      :error="error"
      :empty="!song ? '没有找到这首歌' : ''"
      @retry="loadDetail"
    >
      <template #action><RouterLink class="pill" to="/search">去搜索</RouterLink></template>
      <div v-if="song" class="detail">
        <CoverArt :item="song" large />
        <div>
          <p class="eyebrow"><Disc3 :size="18" />{{ song.primaryGenreName || '单曲' }}</p>
          <h1>{{ song.trackName }}</h1>
          <RouterLink class="artist-link" :to="{ path: '/search', query: { q: song.artistName } }"
            >{{ song.artistName }}<ChevronRight :size="16"
          /></RouterLink>
          <dl>
            <dt>音源</dt>
            <dd>
              <SourceLink v-if="isDomesticSong(song)" :song="song" />
              <template v-else>Apple Music 试听</template>
            </dd>
            <template v-if="song.collectionName">
              <dt>所属专辑</dt>
              <dd>{{ song.collectionName }}</dd>
            </template>
            <template v-if="isDomesticSong(song)">
              <dt>可播时长</dt>
              <dd>{{ streamDuration ? formatStreamDuration(streamDuration) : '播放后显示' }}</dd>
            </template>
            <template v-else-if="song.trackTimeMillis">
              <dt>歌曲时长</dt>
              <dd>{{ formatDuration(song.trackTimeMillis) }}</dd>
            </template>
            <template v-if="song.releaseDate">
              <dt>发行时间</dt>
              <dd>{{ song.releaseDate.slice(0, 10) }}</dd>
            </template>
          </dl>
          <div class="actions">
            <PlayButton text :song="song" />
            <HeartButton :song="song" />
            <RouterLink
              v-if="isDomesticSong(song)"
              class="text-btn"
              :to="alternateSourceSearch(song)"
              >去 QQ 音乐搜<ChevronRight
            /></RouterLink>
            <a
              v-else-if="song.trackViewUrl"
              class="text-btn"
              :href="song.trackViewUrl"
              target="_blank"
              rel="noopener noreferrer"
              >Apple Music <ExternalLink
            /></a>
          </div>
        </div>
      </div>
    </ResultState>
  </section>
</template>
<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Disc3, ChevronRight, ExternalLink } from '@lucide/vue'
import { domesticDetail } from '../../api/domesticMusic'
import { getSongDetail } from '../../api/music'
import { useMusicStore } from '../../store/musicStore'
import { useResource } from '../../utils/useResource'
import SourceLink from '../../components/SourceLink.vue'
import {
  alternateSourceSearch,
  formatDuration,
  formatStreamDuration,
  isDomesticSong,
} from '../../utils/format'
import CoverArt from '../../components/CoverArt.vue'
import HeartButton from '../../components/HeartButton.vue'
import PlayButton from '../../components/PlayButton.vue'
import ResultState from '../../components/ResultState.vue'
const route = useRoute()
const music = useMusicStore()
const { data: song, loading, error, load } = useResource(null)
const streamDuration = computed(() =>
  music.currentSong?.trackId === song.value?.trackId ? music.duration : 0,
)
function loadDetail() {
  const id = route.params.id
  load(() => (id.includes(':') ? domesticDetail(id) : getSongDetail(id, route.query.region)))
}
watch([() => route.params.id, () => route.query.region], loadDetail, { immediate: true })
</script>
