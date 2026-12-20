<template>
  <form role="search" class="finder" @submit.prevent="submit">
    <button aria-label="搜索" class="icon"><Search :size="19" /></button>
    <input
      ref="input"
      v-model="term"
      enterkeyhint="search"
      autocomplete="off"
      maxlength="120"
      :placeholder="label"
      :aria-label="label"
      @keydown.esc="input.blur()"
    />
    <button v-if="term" class="icon" type="button" aria-label="清空搜索" @click="clear">
      <X :size="16" />
    </button>
    <kbd v-else>/</kbd>
  </form>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { Search, X } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import { useCatalog } from '../store/catalog'
const catalog = useCatalog()
const label = computed(() => (catalog.domestic ? '搜索歌曲或歌手' : '搜索歌曲、歌手或专辑'))
const route = useRoute()
const router = useRouter()
const input = ref(null)
const term = ref('')
watch(
  () => [route.name, route.query.q],
  () => {
    term.value = route.name === 'search' ? String(route.query.q || '') : ''
  },
  { immediate: true },
)
function submit() {
  const q = term.value.trim()
  const query = q ? { q } : {}
  if (q && catalog.domestic && route.query.source === 'tencent') query.source = 'tencent'
  router.push({ path: '/search', query })
  if (q) input.value.blur()
  else input.value.focus()
}
function clear() {
  term.value = ''
  if (route.name === 'search') submit()
  else input.value.focus()
}
function shortcut(event) {
  if (
    event.key !== '/' ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.target.matches('input, textarea, [contenteditable]') ||
    document.querySelector('dialog[open]')
  )
    return
  event.preventDefault()
  input.value.focus()
  input.value.select()
}
onMounted(() => window.addEventListener('keydown', shortcut))
onUnmounted(() => window.removeEventListener('keydown', shortcut))
</script>
