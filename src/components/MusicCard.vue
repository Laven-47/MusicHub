<template>
  <article class="song-card">
    <div class="cover-wrap">
      <RouterLink :to="link"><CoverArt :item="song" /></RouterLink>
      <PlayButton :song="song" :songs="songs" />
    </div>
    <div class="caption">
      <RouterLink class="title truncate" :title="song.trackName" :to="link">{{
        song.trackName
      }}</RouterLink>
      <HeartButton :song="song" />
    </div>
    <RouterLink class="byline truncate" :to="{ path: '/search', query: { q: song.artistName } }">{{
      song.artistName
    }}</RouterLink>
    <SourceLink v-if="isDomesticSong(song)" :song="song" />
  </article>
</template>
<script setup>
import { computed } from 'vue'
import SourceLink from './SourceLink.vue'
import { songLink, isDomesticSong } from '../utils/format'
import CoverArt from './CoverArt.vue'
import HeartButton from './HeartButton.vue'
import PlayButton from './PlayButton.vue'
const props = defineProps({
  song: { type: Object, required: true },
  songs: { type: Array, required: true },
})
const link = computed(() => songLink(props.song))
</script>
