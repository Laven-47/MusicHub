<template>
  <section
    v-if="song"
    class="music-player"
    :class="{ compact }"
    :aria-label="isDomesticSong(song) ? '音乐播放器' : '试听播放器'"
  >
    <div class="player-inner" :class="{ container: compact }">
      <div class="player-info">
        <div class="track-summary">
          <RouterLink :to="target" class="cover-target" tabindex="-1">
            <CoverArt :item="song" :large="!compact" />
          </RouterLink>
          <div>
            <RouterLink :to="target">
              <strong class="truncate">{{ song.trackName }}</strong>
            </RouterLink>
            <div class="byline">
              <span class="truncate">{{ song.artistName }}</span>
              <SourceLink v-if="isDomesticSong(song)" :song="song" />
            </div>
          </div>
        </div>
        <HeartButton :song="song" />
      </div>
      <div class="transport">
        <div class="controls">
          <button
            class="icon prev"
            aria-label="上一首"
            :disabled="music.queue.length < 2"
            @click="music.playNext(-1)"
          >
            <SkipBack fill="currentColor" />
          </button>
          <PlayButton :song="song" />
          <button
            class="icon next"
            aria-label="下一首"
            :disabled="music.queue.length < 2"
            @click="music.playNext()"
          >
            <SkipForward fill="currentColor" />
          </button>
        </div>
        <div class="timeline">
          <span>{{ formatSeconds(music.progress) }}</span>
          <input
            :aria-label="isDomesticSong(song) ? '播放进度' : '试听进度'"
            type="range"
            :disabled="!music.duration"
            min="0"
            step="0.1"
            :max="duration || 1"
            :value="music.progress"
            :style="{ '--fill': (duration ? (100 * music.progress) / duration : 0) + '%' }"
            @input="music.seek($event.target.valueAsNumber)"
          />
          <span>{{
            isDomesticSong(song) ? formatStreamDuration(duration) : formatSeconds(duration)
          }}</span>
        </div>
      </div>
      <div class="player-options">
        <button class="icon volume" :aria-label="music.volume ? '静音' : '取消静音'" @click="mute">
          <Volume2 v-if="music.volume" /><VolumeX v-else />
        </button>
        <input
          class="volume"
          type="range"
          min="0"
          max="1"
          step="0.01"
          :value="music.volume"
          aria-label="音量"
          :style="{ '--fill': music.volume * 100 + '%' }"
          @input="music.setVolume($event.target.valueAsNumber)"
        />
        <button
          v-if="compact"
          class="icon list-btn"
          title="播放列表"
          aria-label="播放列表"
          @click="queue.showModal()"
        >
          <ListMusic />
        </button>
        <RouterLink v-else class="text-btn" :to="songLink(song)"
          >歌曲详情<ChevronRight
        /></RouterLink>
      </div>
    </div>
    <div v-if="music.playbackError" role="alert" class="audio-error">
      {{ music.playbackError }} <button @click="music.togglePlayback()">重试</button>
      <template v-if="isDomesticSong(song)">
        · <RouterLink :to="alternateSourceSearch(song)">去 QQ 音乐搜</RouterLink>
      </template>
    </div>
    <dialog
      v-if="compact"
      ref="queue"
      class="queue-dialog"
      aria-label="播放列表"
      @click.self="queue.close()"
    >
      <div>
        <div class="section-head">
          <h2>播放列表</h2>
          <button class="icon" aria-label="关闭" @click="queue.close()"><X /></button>
        </div>
        <SongQueue />
      </div>
    </dialog>
  </section>
</template>
<script setup>
import { computed, ref } from 'vue'
import { SkipBack, SkipForward, ListMusic, Volume2, VolumeX, X, ChevronRight } from '@lucide/vue'
import { useMusicStore } from '../store/musicStore'
import {
  alternateSourceSearch,
  formatSeconds,
  formatStreamDuration,
  isDomesticSong,
  playbackDuration,
  songLink,
} from '../utils/format'
import CoverArt from './CoverArt.vue'
import PlayButton from './PlayButton.vue'
import HeartButton from './HeartButton.vue'
import SongQueue from './SongQueue.vue'
import SourceLink from './SourceLink.vue'
const props = defineProps({ compact: Boolean })
const music = useMusicStore()
const song = computed(() => music.currentSong)
const target = computed(() => (props.compact ? '/player' : songLink(song.value)))
const duration = computed(() => playbackDuration(song.value, music.duration))
const queue = ref(null)
let previous = 0.8
function mute() {
  if (music.volume) {
    previous = music.volume
    music.setVolume(0)
  } else music.setVolume(previous)
}
</script>

<style scoped>
.cover-target {
  display: block;
  flex-shrink: 0;
}
.byline {
  display: flex;
  align-items: center;
  gap: 8px;
}
.source-link {
  flex-shrink: 0;
}
@media (max-width: 500px) {
  .compact .byline {
    display: block;
  }
}
</style>
