<template>
  <button
    class="icon heart"
    :class="{ liked }"
    :aria-pressed="liked"
    :aria-label="label"
    :title="label"
    @click="music.toggleFavorite(song)"
  >
    <Heart :fill="liked ? 'currentColor' : 'none'" />
  </button>
</template>
<script setup>
import { computed } from 'vue'
import { Heart } from '@lucide/vue'
import { useMusicStore } from '../store/musicStore'
const props = defineProps({ song: { type: Object, required: true } })
const music = useMusicStore()
const liked = computed(() => music.isFavorite(props.song.trackId))
const label = computed(() => (liked.value ? '取消收藏 ' : '收藏 ') + props.song.trackName)
</script>
