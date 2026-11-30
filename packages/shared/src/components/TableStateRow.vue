<template>
  <template v-if="loading">
    <tr>
      <td :colspan="colspan" class="py-3 px-4 bg-red-50/50 border-b border-red-100/80">
        <div class="flex items-center justify-center gap-2 text-red-600 font-semibold text-xs">
          <div class="w-3.5 h-3.5 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
          <span>{{ loadingText }}</span>
        </div>
      </td>
    </tr>
    <tr v-for="rowIdx in skeletonRows" :key="'sk-' + rowIdx" class="pointer-events-none" aria-hidden="true">
      <td v-for="colIdx in colspan" :key="colIdx" class="py-3.5 px-3">
        <div
          class="kbm-row-skeleton h-3.5 rounded"
          :style="{ width: colIdx === 1 ? '68%' : colIdx === colspan ? '74%' : (colIdx % 2 === 0 ? '82%' : '58%') }"
        ></div>
      </td>
    </tr>
  </template>
  <tr v-else-if="isEmpty">
    <td :colspan="colspan" class="text-center py-10 text-slate-400 font-medium text-xs">
      {{ emptyText }}
    </td>
  </tr>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    colspan: number
    loading?: boolean
    isEmpty?: boolean
    loadingText?: string
    emptyText?: string
    skeletonRows?: number
  }>(),
  {
    loading: false,
    isEmpty: false,
    loadingText: 'Memuat data...',
    emptyText: 'Tidak ada data untuk ditampilkan',
    skeletonRows: 5,
  }
)
</script>

<style scoped>
.kbm-row-skeleton {
  background: #e2e8f0;
  animation: kbm-row-pulse 1.35s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .kbm-row-skeleton {
    animation-duration: 6s;
  }
}

@keyframes kbm-row-pulse {
  0%,
  100% {
    opacity: 0.45;
  }
  50% {
    opacity: 0.9;
  }
}
</style>
