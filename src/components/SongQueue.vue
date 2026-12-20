<template>
  <div
    v-for="song in music.queue"
    :key="song.trackId"
    class="queue-row"
    :class="{ selected: song.trackId === music.currentSong?.trackId }"
  >
    <div class="track-summary">
      <CoverArt :item="song" />
      <div>
        <button class="track-title" @click="music.togglePlayback(song)">
          <strong class="truncate">{{ song.trackName }}</strong>
          <span class="truncate byline">{{ song.artistName }}</span>
        </button>
        <SourceLink v-if="isDomesticSong(song)" :song="song" />
      </div>
    </div>
    <PlayButton :song="song" />
    <button
      v-if="song.trackId !== music.currentSong?.trackId"
      class="icon"
      :aria-label="'移出播放列表 ' + song.trackName"
      @click="music.removeFromQueue(song.trackId)"
    >
      <X :size="17" />
    </button>
  </div>
</template>
<script setup>
import { X } from '@lucide/vue'
import { useMusicStore } from '../store/musicStore'
import CoverArt from './CoverArt.vue'
import PlayButton from './PlayButton.vue'
import { isDomesticSong } from '../utils/format'
import SourceLink from './SourceLink.vue'
const music = useMusicStore()
</script>

<style scoped>
.track-summary {
  position: relative;
}
.track-title {
  display: block;
  text-align: left;
  max-width: 100%;
}
.track-title:active:not(:disabled) {
  transform: none;
}
.track-title::after {
  content: '';
  position: absolute;
  inset: 0;
}
.source-link {
  position: relative;
}
</style>
