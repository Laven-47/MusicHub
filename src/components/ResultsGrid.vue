<template>
  <div v-if="type === 'artists'" class="artists">
    <RouterLink
      v-for="artist in items"
      :key="artist.artistId"
      :to="{ path: '/search', query: { q: artist.artistName } }"
      class="artist"
    >
      <span class="avatar">{{ Array.from(artist.artistName)[0] }}</span>
      <strong class="title truncate">{{ artist.artistName }}</strong>
      <span class="byline truncate">{{ artist.primaryGenreName || '歌手' }}</span>
    </RouterLink>
  </div>
  <div v-else-if="type === 'albums' || type === 'external'" class="grid">
    <a
      v-for="item in items"
      :key="item.trackId || item.collectionId"
      class="album"
      :href="item.trackViewUrl || item.collectionViewUrl"
      target="_blank"
      rel="noopener noreferrer"
    >
      <CoverArt :item="item" />
      <div class="caption">
        <strong class="title truncate" :title="item.trackName || item.collectionName">{{
          item.trackName || item.collectionName
        }}</strong
        ><ArrowUpRight v-if="item.trackViewUrl || item.collectionViewUrl" :size="16" />
      </div>
      <span class="byline truncate">{{ item.artistName }}</span>
    </a>
  </div>
  <div v-else class="grid">
    <MusicCard v-for="song in items" :key="song.trackId" :song="song" :songs="queue || items" />
  </div>
</template>
<script setup>
import { ArrowUpRight } from '@lucide/vue'
import MusicCard from './MusicCard.vue'
import CoverArt from './CoverArt.vue'
defineProps({
  type: { type: String, default: 'songs' },
  items: { type: Array, required: true },
  queue: { type: Array, default: null },
})
</script>
