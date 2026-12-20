<template>
  <div v-if="loading" class="grid" role="status" aria-label="加载中">
    <div v-for="n in 6" :key="n" class="skeleton" />
  </div>
  <div v-else-if="error" role="alert" class="empty">
    <CloudOff />
    <p>{{ error }}</p>
    <div class="actions">
      <button class="pill outline" @click="$emit('retry')"><RefreshCw :size="16" />重试</button>
      <button class="text-btn" @click="select(!catalog.domestic)">
        {{ catalog.domestic ? '切换到 Apple 试听' : '切换到国内音源' }}
      </button>
    </div>
  </div>
  <div v-else-if="empty" class="empty" role="status">
    <Music2 />
    <p>{{ empty }}</p>
    <slot name="action" />
  </div>
  <slot v-else />
</template>
<script setup>
import { CloudOff, RefreshCw, Music2 } from '@lucide/vue'
import { useCatalogSwitch } from '../utils/useCatalogSwitch'
const { catalog, select } = useCatalogSwitch()
defineProps({
  loading: Boolean,
  error: { type: String, default: '' },
  empty: { type: String, default: '' },
})
defineEmits(['retry'])
</script>
