<template>
  <div v-if="failed" class="notice" role="status">
    {{ failed }} 暂时无法加载，已保留其他音源的结果。
    <button class="text-btn" @click="$emit('retry')">重试</button>
  </div>
</template>
<script setup>
defineProps({ failed: { type: String, default: '' } })
defineEmits(['retry'])
</script>
