<template>
  <a
    v-if="song.trackViewUrl"
    :href="song.trackViewUrl"
    target="_blank"
    rel="noopener noreferrer"
    class="source-link"
    :aria-label="sourceLabel(song) + ' · ' + song.trackName"
  >
    {{ sourceLabel(song) }}<ArrowUpRight :size="13" />
  </a>
  <span v-else class="source-link">{{ sourceLabel(song) }}</span>
</template>
<script setup>
import { ArrowUpRight } from '@lucide/vue'
import { sourceLabel } from '../utils/format'
defineProps({ song: { type: Object, required: true } })
</script>
