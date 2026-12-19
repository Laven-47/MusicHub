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
            <dd>{{ isFullSong(song) ? '整曲播放' : 'Apple Music 试听' }}</dd>
            <template v-if="song.licenseUrl"
              ><dt>授权许可</dt>
              <dd>
                <a :href="song.licenseUrl" rel="noopener noreferrer" target="_blank">查看许可 ↗</a>
              </dd></template
            >
            <dt>所属专辑</dt>
            <dd>{{ song.collectionName || '未知' }}</dd>
            <dt>歌曲时长</dt>
            <dd>{{ formatDuration(song.trackTimeMillis) }}</dd>
            <dt>发行时间</dt>
            <dd>{{ song.releaseDate?.slice(0, 10) || '未知' }}</dd>
          </dl>
          <div class="actions">
            <PlayButton text :song="song" />
            <HeartButton :song="song" />
            <SourceLink v-if="isFullSong(song)" :song="song" />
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
import { watch } from 'vue'
import { useRoute } from 'vue-router'
import { Disc3, ChevronRight, ExternalLink } from '@lucide/vue'
import { fullDetail } from '../../api/fullMusic'
import { getSongDetail } from '../../api/music'
import { useResource } from '../../utils/useResource'
import SourceLink from '../../components/SourceLink.vue'
import { formatDuration, isFullSong } from '../../utils/format'
import CoverArt from '../../components/CoverArt.vue'
import HeartButton from '../../components/HeartButton.vue'
import PlayButton from '../../components/PlayButton.vue'
import ResultState from '../../components/ResultState.vue'
const route = useRoute()
const { data: song, loading, error, load } = useResource(null)
function loadDetail() {
  const id = route.params.id
  load(() => (id.includes(':') ? fullDetail(id) : getSongDetail(id, route.query.region)))
}
watch([() => route.params.id, () => route.query.region], loadDetail, { immediate: true })
</script>
