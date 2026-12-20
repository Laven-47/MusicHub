<template>
  <div class="source-switch" role="group" aria-label="选择音源">
    <button :aria-pressed="!catalog.domestic" title="Apple Music 试听" @click="select(false)">
      Apple<span> 试听</span>
    </button>
    <button :aria-pressed="catalog.domestic" title="网易云音乐 · Meting" @click="select(true)">
      国内<span>音源</span>
    </button>
  </div>
</template>
<script setup>
import { useCatalogSwitch } from '../utils/useCatalogSwitch'
const { catalog, select } = useCatalogSwitch()
</script>
