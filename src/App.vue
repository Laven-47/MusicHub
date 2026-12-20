<template>
  <header class="site-header">
    <div class="container header-row">
      <RouterLink class="brand" to="/" aria-label="MusicHub 首页">
        <img src="/favicon.svg" alt="" width="36" height="36" />MusicHub
      </RouterLink>
      <nav aria-label="主导航">
        <RouterLink
          v-for="[path, label, short] in navigation"
          :key="path"
          :to="path"
          :aria-label="label"
        >
          <span class="nav-long">{{ label }}</span>
          <span class="nav-short">{{ short }}</span>
        </RouterLink>
      </nav>
      <SearchBar />
      <SourceSwitch />
      <RouterLink to="/player" class="icon headphone" title="播放页" aria-label="播放页"
        ><Headphones
      /></RouterLink>
    </div>
  </header>
  <main class="container" :class="{ 'has-player': music.currentSong }">
    <aside v-if="notice" class="notice" role="status">
      {{ notice }} <button class="icon" aria-label="关闭提示" @click="notice = ''"><X /></button>
    </aside>
    <RouterView :key="catalog.domestic && $route.name !== 'song-detail' ? 'domestic' : 'default'" />
  </main>
  <MusicPlayer v-if="music.currentSong && $route.name !== 'player'" compact />
</template>
<script setup>
import { ref, watch } from 'vue'
import { Headphones, X } from '@lucide/vue'
import SourceSwitch from './components/SourceSwitch.vue'
import { useCatalog } from './store/catalog'
import SearchBar from './components/SearchBar.vue'
import MusicPlayer from './components/MusicPlayer.vue'
import { useMusicStore } from './store/musicStore'
import { useUserStore } from './store/userStore'
const catalog = useCatalog()
const music = useMusicStore()
const user = useUserStore()
const navigation = [
  ['/', '发现音乐', '发现'],
  ['/recommend', '为你推荐', '推荐'],
  ['/favorite', '我的收藏', '收藏'],
  ['/recent', '最近播放', '最近'],
]
const notice = ref('')
watch(
  () => music.storageError || user.storageError,
  (msg) => {
    notice.value = msg
  },
  { immediate: true },
)
</script>
