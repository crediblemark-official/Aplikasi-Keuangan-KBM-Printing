<template>
  <div class="w-full min-h-full bg-white pb-20" role="status" :aria-label="label">
    <!-- Header Skeleton Strip -->
    <div class="w-full px-4 sm:px-6 py-5 border-b border-slate-200 space-y-3">
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <div class="kbm-skeleton h-5 w-28 rounded-md"></div>
          <div class="kbm-skeleton h-5 w-20 rounded-full"></div>
        </div>
        <div class="flex items-center gap-2 text-xs font-semibold text-red-600">
          <div class="w-3.5 h-3.5 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
          <span>{{ label }}</span>
        </div>
      </div>
      <div class="kbm-skeleton h-6 w-2/3 sm:w-1/3 rounded-md"></div>
      <div class="kbm-skeleton h-4 w-1/2 sm:w-1/4 rounded-md"></div>
    </div>

    <!-- Metric Strip Skeleton -->
    <div class="grid grid-cols-1 sm:grid-cols-3 border-b border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
      <div v-for="idx in 3" :key="idx" class="px-4 sm:px-6 py-4 space-y-2">
        <div class="kbm-skeleton h-3 w-24 rounded"></div>
        <div class="kbm-skeleton h-6 w-36 rounded-md"></div>
      </div>
    </div>

    <!-- Main 2-Column Skeleton -->
    <div class="grid grid-cols-1 lg:grid-cols-12 border-b border-slate-200">
      <div class="lg:col-span-5 p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-slate-200 space-y-3">
        <div class="kbm-skeleton h-4 w-32 rounded"></div>
        <div class="kbm-skeleton h-20 w-full rounded-xl"></div>
        <div class="kbm-skeleton h-14 w-full rounded-xl"></div>
      </div>
      <div class="lg:col-span-7 p-4 sm:p-6 space-y-3">
        <div class="kbm-skeleton h-4 w-40 rounded"></div>
        <div class="grid grid-cols-2 gap-3">
          <div class="kbm-skeleton h-12 rounded-xl"></div>
          <div class="kbm-skeleton h-12 rounded-xl"></div>
        </div>
        <div class="kbm-skeleton h-11 w-full rounded-xl"></div>
        <div class="kbm-skeleton h-24 w-full rounded-xl"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
  }>(),
  {
    label: 'Memuat data...',
  }
)
</script>

<style scoped>
.kbm-skeleton {
  background: #e2e8f0;
  animation: kbm-skeleton-pulse 1.35s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .kbm-skeleton {
    animation-duration: 6s;
  }
}

@keyframes kbm-skeleton-pulse {
  0%,
  100% {
    opacity: 0.45;
  }
  50% {
    opacity: 0.9;
  }
}
</style>
