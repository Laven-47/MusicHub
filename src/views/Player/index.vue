<template>
  <section class="page">
    <ResultState :empty="!music.currentSong ? '选择一首歌，开始播放。' : ''">
      <template #action><RouterLink to="/" class="pill">发现音乐</RouterLink></template>
      <div class="listening">
        <MusicPlayer />
        <section>
          <LyricsPanel />
          <div class="section-head">
            <h2>
              播放列表 <small>{{ music.queue.length }} 首</small>
            </h2>
          </div>
          <SongQueue />
        </section>
      </div>
    </ResultState>
  </section>
</template>
<script setup>
import MusicPlayer from '../../components/MusicPlayer.vue'
import LyricsPanel from '../../components/LyricsPanel.vue'
import ResultState from '../../components/ResultState.vue'
import SongQueue from '../../components/SongQueue.vue'
import { useMusicStore } from '../../store/musicStore'
const music = useMusicStore()
</script>
