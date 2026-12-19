<template>
  <section class="page">
    <div class="section-head">
      <h1>
        {{ recent ? '最近播放' : '我的收藏' }} <small>{{ songs.length }} 首</small>
      </h1>
      <RouterLink v-if="!recent" class="text-btn" to="/recommend"
        >为你推荐<ChevronRight
      /></RouterLink>
      <button v-else-if="songs.length" class="text-btn" @click="confirm.showModal()">
        <Trash2 />清空记录
      </button>
    </div>
    <ResultState
      :empty="
        songs.length
          ? ''
          : recent
            ? '最近播放的歌曲会出现在这里。'
            : '点击歌曲旁的爱心，收藏喜欢的音乐。'
      "
    >
      <template #action><RouterLink class="pill" to="/">发现音乐</RouterLink></template>
      <ResultsGrid :items="songs" />
    </ResultState>
    <dialog ref="confirm" aria-label="清空记录">
      <p>确定清空当前音源的播放记录吗？</p>
      <form method="dialog" class="actions">
        <button autofocus class="pill outline">取消</button>
        <button class="pill" @click="music.clearRecent()">清空</button>
      </form>
    </dialog>
  </section>
</template>
<script setup>
import { computed, ref } from 'vue'
import { ChevronRight, Trash2 } from '@lucide/vue'
import { useMusicStore } from '../../store/musicStore'
import ResultsGrid from '../../components/ResultsGrid.vue'
import ResultState from '../../components/ResultState.vue'
const props = defineProps({ recent: Boolean })
const confirm = ref(null)
const music = useMusicStore()
const songs = computed(() => (props.recent ? music.recentSongs : music.favorites))
</script>
