<template>
  <section class="lyrics" aria-label="歌词">
    <header>
      <h2>歌词</h2>
      <small v-if="lines.length">{{ sync ? '同步歌词' : '文本歌词' }}</small>
    </header>
    <p v-if="loading" role="status">正在加载歌词…</p>
    <p v-else-if="error" role="alert">
      歌词暂时无法加载 <button class="text-btn" @click="retry++">重试</button>
    </p>
    <p v-else-if="!lines.length">暂无歌词</p>
    <div v-else ref="pane" tabindex="0" class="lines" aria-label="歌词内容">
      <div
        v-for="(line, index) in lines"
        :key="index"
        :aria-current="index === active ? 'true' : undefined"
      >
        {{ line.text }}
      </div>
    </div>
  </section>
</template>
<script setup>
import { ref, computed, watch } from 'vue'
import { useMusicStore } from '../store/musicStore'
import { getLyrics } from '../api/lyrics'
import { useResource } from '../utils/useResource'
const music = useMusicStore()
const retry = ref(0)
const pane = ref(null)
const { data: lines, loading, error, load } = useResource()
watch(
  [() => music.currentSong?.trackId, retry],
  (_, __, cleanup) => {
    const song = music.currentSong
    if (!song) return
    const controller = new window.AbortController()
    cleanup(() => controller.abort())
    load(() => getLyrics(song, controller.signal))
  },
  { immediate: true },
)
const sync = computed(
  () =>
    music.currentSong?.source === 'netease' && music.duration > 31 && lines.value[0]?.time != null,
)
const active = computed(() =>
  sync.value ? lines.value.findLastIndex((line) => line.time <= music.progress) : -1,
)
watch(
  [active, pane],
  () => {
    const box = pane.value
    if (!box) return
    const row = box.children[active.value]
    box.scrollTo({ top: row ? row.offsetTop - (box.clientHeight - row.offsetHeight) / 2 : 0 })
  },
  { flush: 'post' },
)
</script>
<style scoped>
.lyrics {
  margin-bottom: 32px;
  padding: 20px 24px;
  border-radius: 20px;
  background: var(--soft);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
small,
p,
.lines {
  color: var(--muted);
}
.lines {
  position: relative;
  overflow-y: auto;
  max-height: clamp(200px, 35vh, 360px);
  line-height: 1.65;
  overflow-wrap: anywhere;
  scrollbar-width: thin;
}
.lines div {
  padding: 6px 0;
}
.lines [aria-current] {
  font-weight: 700;
  color: var(--accent);
}
@media (prefers-reduced-motion: no-preference) {
  .lines {
    scroll-behavior: smooth;
  }
}
</style>
