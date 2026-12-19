<template>
  <div
    v-for="song in music.queue"
    :key="song.trackId"
    class="queue-row"
    :class="{ selected: song.trackId === music.currentSong?.trackId }"
  >
    <button class="track-summary" @click="music.togglePlayback(song)">
      <CoverArt :item="song" />
      <div>
        <strong class="truncate">{{ song.trackName }}</strong
        ><span class="truncate byline">{{ song.artistName }}</span>
      </div>
    </button>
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
const music = useMusicStore()
</script>
