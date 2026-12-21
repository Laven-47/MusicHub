import { onScopeDispose, ref } from 'vue'
import { audioUrl, isDomesticSong, uniqueByTrackId } from '../utils/format'

export function usePlayback(remember) {
  const currentSong = ref(null)
  const playing = ref(false)
  const buffering = ref(false)
  const progress = ref(0)
  const duration = ref(0)
  const playbackError = ref('')
  const volume = ref(0.8)
  const queue = ref([])
  let audio
  let request = 0
  let startupTimer
  let fallback = ''

  function clearStartup() {
    window.clearTimeout(startupTimer)
    fallback = ''
  }

  function pause() {
    request++
    clearStartup()
    audio?.pause()
    playing.value = false
    buffering.value = false
  }

  function fail(error) {
    // Only switch gateways while starting the same recording. Never restart a
    // song mid-playback or retry a browser's user-gesture restriction.
    if (fallback && error?.name !== 'NotAllowedError') {
      const url = fallback
      clearStartup()
      duration.value = 0
      return start(url)
    }
    pause()
    playbackError.value =
      error?.name === 'NotAllowedError'
        ? '请点击播放按钮继续'
        : isDomesticSong(currentSong.value)
          ? '当前歌曲暂时无法播放'
          : '音频加载失败，请重试或换一首歌'
  }

  function createAudio() {
    const player = new window.Audio()
    player.volume = volume.value
    player.onplaying = () => {
      if (player.paused || !currentSong.value) return
      clearStartup()
      playing.value = true
      buffering.value = false
      remember(currentSong.value)
    }
    player.onwaiting = () => {
      if (!player.paused) buffering.value = true
    }
    player.onpause = () => {
      // A pause queued before switching tracks can arrive after the next play().
      if (!player.paused) return
      playing.value = false
      buffering.value = false
    }
    player.onended = () => {
      if (!player.ended) return
      playing.value = false
      buffering.value = false
      progress.value = 0
    }
    player.ontimeupdate = () => {
      if (player.src && !player.ended) progress.value = player.currentTime
    }
    player.onloadedmetadata = player.ondurationchange = () => {
      duration.value = player.src && Number.isFinite(player.duration) ? player.duration : 0
    }
    player.onerror = () => {
      if (player.src && player.error) fail(player.error)
    }
    return player
  }

  function setCurrentSong(song) {
    if (
      currentSong.value?.trackId !== song?.trackId ||
      audioUrl(currentSong.value) !== audioUrl(song)
    ) {
      pause()
      progress.value = 0
      duration.value = 0
      playbackError.value = ''
      if (audio) {
        audio.removeAttribute('src')
        audio.load()
      }
    }
    currentSong.value = song
    if (audioUrl(song)) {
      const index = queue.value.findIndex((item) => item.trackId === song.trackId)
      if (index < 0) queue.value.unshift(song)
      else queue.value[index] = song
    }
  }

  function togglePlayback(song = currentSong.value) {
    const url = audioUrl(song)
    if (!url) return
    if (song.trackId === currentSong.value?.trackId && (playing.value || buffering.value)) {
      pause()
      return
    }

    setCurrentSong(song)
    const reload = !!playbackError.value || !audio?.src
    if (song.fallbackUrl && (reload || audio?.src === url) && !progress.value)
      fallback = song.fallbackUrl
    return start(reload ? url : '')
  }

  async function start(url) {
    const token = ++request
    buffering.value = true
    try {
      audio ??= createAudio()
      if (url) audio.src = url
      playbackError.value = ''
      if (currentSong.value.fallbackUrl) {
        startupTimer = window.setTimeout(() => {
          if (request === token) fail()
        }, 12000)
      }
      // Call play() within the original tap, including on mobile Safari.
      await audio.play()
    } catch (error) {
      if (request === token) return fail(error)
    }
  }

  function seek(seconds) {
    if (!audio || !duration.value || !Number.isFinite(seconds)) return
    progress.value = Math.min(duration.value, Math.max(0, seconds))
    audio.currentTime = progress.value
  }

  function setVolume(value) {
    if (!Number.isFinite(value)) return
    volume.value = Math.min(1, Math.max(0, value))
    if (audio) audio.volume = volume.value
  }

  function setQueue(songs) {
    queue.value = uniqueByTrackId(songs.filter(audioUrl))
  }

  function removeFromQueue(trackId) {
    if (trackId === currentSong.value?.trackId) return
    queue.value = queue.value.filter((song) => song.trackId !== trackId)
  }

  function playNext(step = 1) {
    const songs = queue.value
    const index = songs.findIndex((song) => song.trackId === currentSong.value?.trackId)
    if (!songs.length || (songs.length === 1 && index === 0)) return
    const next =
      index < 0 ? (step < 0 ? songs.length - 1 : 0) : (index + step + songs.length) % songs.length
    return togglePlayback(songs[next])
  }

  onScopeDispose(() => {
    pause()
    if (audio) {
      audio.removeAttribute('src')
      audio.load()
    }
  })

  return {
    currentSong,
    playing,
    buffering,
    progress,
    duration,
    playbackError,
    volume,
    queue,
    setCurrentSong,
    togglePlayback,
    seek,
    setVolume,
    setQueue,
    playNext,
    removeFromQueue,
  }
}
