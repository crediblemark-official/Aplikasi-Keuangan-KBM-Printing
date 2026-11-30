<template>
  <div
    class="kbm-top-progress-wrap"
    :class="{ 'is-active': visible }"
    aria-hidden="true"
  >
    <progress
      v-if="visible"
      class="kbm-top-progress"
      aria-label="Memuat halaman atau menyinkronkan data"
    ></progress>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import { isGlobalLoading } from '../utils/loadingState'

const visible = ref(false)
let hideTimer: ReturnType<typeof setTimeout> | null = null
let minHoldUntil = 0

watch(
  isGlobalLoading,
  (loading) => {
    if (hideTimer) {
      clearTimeout(hideTimer)
      hideTimer = null
    }
    if (loading) {
      visible.value = true
      minHoldUntil = Date.now() + 260
    } else {
      const remaining = Math.max(0, minHoldUntil - Date.now())
      hideTimer = setTimeout(() => {
        visible.value = false
      }, remaining)
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  if (hideTimer) clearTimeout(hideTimer)
})
</script>

<style scoped>
.kbm-top-progress-wrap {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  z-index: 9999;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.18s ease-out;
}

.kbm-top-progress-wrap.is-active {
  opacity: 1;
}

.kbm-top-progress {
  display: block;
  width: 100%;
  height: 3px;
  appearance: none;
  border: 0 solid;
  overflow: clip;
  container-type: inline-size;
  background: rgb(220 38 38 / 0.14);
  --progress-bar-indeterminate-size: 32%;
  --progress-bar-indeterminate-animation-duration: 1.15s;
}

@media (prefers-reduced-motion: reduce) {
  .kbm-top-progress {
    --progress-bar-indeterminate-animation-duration: 10s;
  }
}

.kbm-top-progress::-webkit-progress-bar {
  background: transparent;
}

.kbm-top-progress::-webkit-progress-value {
  background: linear-gradient(90deg, #b91c1c, #dc2626, #ef4444);
  animation: kbm-top-progress-slide var(--progress-bar-indeterminate-animation-duration) infinite linear;
}

.kbm-top-progress::-moz-progress-bar {
  background: linear-gradient(90deg, #b91c1c, #dc2626, #ef4444);
  animation: kbm-top-progress-slide var(--progress-bar-indeterminate-animation-duration) infinite linear;
}

@keyframes kbm-top-progress-slide {
  from,
  to {
    inline-size: var(--progress-bar-indeterminate-size);
    margin-right: auto;
  }
  from {
    translate: -100%;
  }
  to {
    translate: 100cqi;
  }
}
</style>
