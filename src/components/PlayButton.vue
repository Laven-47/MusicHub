<template>
  <button
    class="play"
    :class="{ pill: text, icon: !text, active }"
    :aria-label="label + ' ' + song.trackName"
    :title="label"
    :disabled="!song.previewUrl"
    @click="toggle"
  >
    <LoaderCircle v-if="active && music.buffering" class="spin" />
    <component :is="active ? Pause : Play" v-else fill="currentColor" stroke-width="1.5" />
    <template v-if="text">{{ label }}</template>
  </button>
</template>
<script setup>
import { computed } from 'vue'
import { Play, Pause, LoaderCircle } from '@lucide/vue'
import { useMusicStore } from '../store/musicStore'
const props = defineProps({
  song: { type: Object, required: true },
  songs: { type: Array, default: null },
  text: Boolean,
})
const music = useMusicStore()
const current = computed(() => music.currentSong?.trackId === props.song.trackId)
const active = computed(() => current.value && (music.playing || music.buffering))
const label = computed(() => {
  if (!props.song.previewUrl) return '暂无试听'
  if (active.value) return '暂停'
  if (current.value && music.playbackError) return '重试'
  return current.value && music.progress > 0 && music.progress < music.duration
    ? '继续试听'
    : '立即试听'
})
function toggle() {
  if (props.songs && !active.value) music.setQueue(props.songs)
  music.togglePlayback(props.song)
}
</script>
