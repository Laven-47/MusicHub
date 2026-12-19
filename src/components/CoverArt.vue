<template>
  <span class="art">
    <img
      v-if="urls[index]"
      :src="urls[index]"
      :alt="item.trackName || item.collectionName"
      :loading="large ? 'eager' : 'lazy'"
      @error="index++"
    />
    <Disc3 v-else aria-label="暂无封面" />
  </span>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import { Disc3 } from '@lucide/vue'
const props = defineProps({ item: { type: Object, required: true }, large: Boolean })
const index = ref(0)
const urls = computed(() => [
  ...new Set(
    [
      props.large && props.item.artworkUrl600,
      props.item.artworkUrl300,
      props.item.artworkUrl100,
    ].filter(Boolean),
  ),
])
watch(urls, () => (index.value = 0))
</script>
