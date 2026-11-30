<template>
  <div class="border-t border-slate-200 bg-white flex-shrink-0 relative transition-all" :class="collapsed ? 'p-2' : 'p-3'">
    <!-- Collapsed View -->
    <div v-if="collapsed" class="flex flex-col items-center gap-2">
      <!-- Click & Long Press Zone (Avatar only) -->
      <div
        class="relative cursor-pointer select-none"
        @pointerdown="startLongPress"
        @pointerup="cancelLongPress"
        @pointerleave="cancelLongPress"
        @pointercancel="cancelLongPress"
        :title="`${name} (${roleText}) - Tahan 1.5 detik untuk Pengaturan Reset`"
      >
        <div class="relative">
          <div
            class="w-9 h-9 rounded-xl text-white font-bold flex items-center justify-center text-xs shadow-2xs transition-transform"
            :class="[
              avatarBg || 'bg-gradient-to-tr from-red-600 to-rose-600',
              isPressing ? 'scale-95 ring-2 ring-rose-400' : 'hover:scale-105'
            ]"
          >
            {{ userInitial }}
          </div>
          <span
            class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white transition-colors"
            :class="syncStore.isOnline ? 'bg-emerald-500' : 'bg-rose-500'"
            :title="syncStore.isOnline ? 'Online' : 'Offline'"
          ></span>
        </div>
      </div>

      <!-- Quick Logout Button -->
      <button
        type="button"
        @click="emit('logout')"
        title="Keluar / Logout"
        class="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:bg-rose-100 transition-colors cursor-pointer"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
      </button>
    </div>

    <!-- Expanded View -->
    <div
      v-else
      class="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white border border-slate-200 shadow-2xs relative overflow-hidden transition-all select-none"
      :class="{ 'ring-2 ring-indigo-500/50 bg-indigo-50/20': isPressing }"
    >
      <!-- Click & Long Press Zone (Avatar + User Info) -->
      <div
        class="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
        @pointerdown="startLongPress"
        @pointerup="cancelLongPress"
        @pointerleave="cancelLongPress"
        @pointercancel="cancelLongPress"
        title="Tahan 1.5 detik untuk Pengaturan Reset Data"
      >
        <div class="relative flex-shrink-0">
          <div
            class="w-8 h-8 rounded-lg text-white font-bold flex items-center justify-center text-xs shadow-2xs transition-transform"
            :class="[
              avatarBg || 'bg-gradient-to-tr from-red-600 to-rose-600',
              isPressing ? 'scale-95 ring-2 ring-rose-400' : ''
            ]"
          >
            {{ userInitial }}
          </div>
          <span
            class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white transition-colors"
            :class="syncStore.isOnline ? 'bg-emerald-500' : 'bg-rose-500'"
            :title="syncStore.isOnline ? 'Online' : 'Offline'"
          ></span>
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-bold text-slate-800 truncate leading-tight">
            {{ name }}
          </p>
          <p class="text-[10px] font-semibold text-slate-400 leading-none mt-0.5 truncate">{{ roleText }}</p>
        </div>
      </div>

      <!-- Long Press Progress Bar (Secret trigger indicator) -->
      <div
        v-if="isPressing"
        class="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-red-500 via-rose-600 to-amber-500 transition-all pointer-events-none"
        :style="{ width: pressProgress + '%' }"
      ></div>

      <!-- Logout Button (Normal click) -->
      <button
        type="button"
        @click="emit('logout')"
        title="Keluar / Logout"
        class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:bg-rose-100 transition-colors cursor-pointer flex-shrink-0 relative z-10"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
      </button>
    </div>

    <!-- SAFE CACHE MAINTENANCE MODAL (Database Cloud Aman) -->
    <BaseModal
      v-model="showResetModal"
      title="⚙️ Pemeliharaan Cache Lokal"
      subtitle="Muat Ulang Cache Browser (Data Cloud Tetap Aman)"
      max-width="max-w-lg"
    >
      <div class="space-y-4 py-1 text-slate-700 text-xs">
        <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
          <div class="flex items-center gap-2 font-bold text-amber-900 text-xs sm:text-sm">
            <svg class="w-4 h-4 text-amber-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Pembersihan Cache Lokal Browser</span>
          </div>
          <p class="text-[11px] leading-relaxed text-amber-800">
            Fitur ini hanya membersihkan cache lokal browser/perangkat agar data segar ditarik ulang dari server. Data di database PostgreSQL <strong>tetap 100% aman dan tidak dihapus</strong>.
          </p>
        </div>

        <div class="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <label class="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" v-model="resetOptions.cache" class="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer" />
            <div>
              <span class="font-bold text-indigo-900">Bersihkan Cache Lokal Browser &amp; IndexedDB</span>
              <p class="text-[10px] text-slate-500 leading-tight">Mengosongkan cache order/keuangan lokal lalu memuat ulang halaman</p>
            </div>
          </label>
        </div>

        <!-- Error Feedback -->
        <div v-if="errorMessage" class="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          {{ errorMessage }}
        </div>

        <!-- Success Feedback -->
        <div v-if="successMessage" class="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {{ successMessage }}
        </div>
      </div>

      <template #footer>
        <div class="flex items-center justify-end gap-2.5">
          <button
            type="button"
            @click="showResetModal = false"
            :disabled="isSubmitting"
            class="btn-secondary h-9 px-4 text-xs font-bold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            @click="executeReset"
            :disabled="isSubmitting || !resetOptions.cache"
            class="btn-primary h-9 px-4 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <span v-if="isSubmitting" class="flex items-center gap-1.5">
              <span class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              <span>Membersihkan...</span>
            </span>
            <span v-else>Bersihkan Cache</span>
          </button>
        </div>
      </template>
    </BaseModal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useSyncStore } from '../stores/syncStore'

const syncStore = useSyncStore()

const props = withDefaults(
  defineProps<{
    name?: string
    roleText?: string
    avatarBg?: string
    collapsed?: boolean
  }>(),
  {
    name: 'User',
    roleText: 'Aktif',
    avatarBg: '',
    collapsed: false,
  }
)

const emit = defineEmits<{
  (e: 'logout'): void
}>()

const userInitial = computed(() => {
  const n = (props.name || 'User').trim()
  const parts = n.split(' ')
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return n.slice(0, 2).toUpperCase()
})

// Long Press & Reset Data State
const isPressing = ref(false)
const pressProgress = ref(0)
const showResetModal = ref(false)
let pressTimer: ReturnType<typeof setTimeout> | null = null
let progressInterval: ReturnType<typeof setInterval> | null = null
const HOLD_DURATION = 1500

const resetOptions = ref({
  orders: true,
  kas_masuk: true,
  kas_keluar: true,
  clients: false,
  cache: true,
})

const confirmInput = ref('')
const isSubmitting = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const isFormValid = computed(() => {
  const hasTarget =
    resetOptions.value.orders ||
    resetOptions.value.kas_masuk ||
    resetOptions.value.kas_keluar ||
    resetOptions.value.clients ||
    resetOptions.value.cache
  return Boolean(hasTarget && confirmInput.value.trim().length > 0)
})

function startLongPress(e: PointerEvent) {
  if (e.button !== undefined && e.button !== 0) return
  isPressing.value = true
  pressProgress.value = 0

  const startTime = Date.now()
  progressInterval = setInterval(() => {
    const elapsed = Date.now() - startTime
    pressProgress.value = Math.min(100, Math.round((elapsed / HOLD_DURATION) * 100))
  }, 30)

  pressTimer = setTimeout(() => {
    cancelLongPress()
    navigator.vibrate?.([50, 50, 50])
    confirmInput.value = ''
    errorMessage.value = ''
    successMessage.value = ''
    showResetModal.value = true
  }, HOLD_DURATION)
}

function cancelLongPress() {
  isPressing.value = false
  pressProgress.value = 0
  if (pressTimer) {
    clearTimeout(pressTimer)
    pressTimer = null
  }
  if (progressInterval) {
    clearInterval(progressInterval)
    progressInterval = null
  }
}

async function executeReset() {
  if (!resetOptions.value.cache || isSubmitting.value) return
  isSubmitting.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const { clearAllStorage } = await import('../utils/persistentStorage')
    await clearAllStorage()
    const cacheKeys = [
      'kbm_cached_orders_v1',
      'kbm_cached_orders_v2',
      'kbm_cached_kas_masuk_v2',
      'kbm_owner_km_cache_v1',
      'kbm_owner_kk_cache_v1',
      'kbm_owner_orders_cache_v1',
      'kbm_owner_clients_cache_v1',
    ]
    for (const k of cacheKeys) {
      try {
        localStorage.removeItem(k)
        sessionStorage.removeItem(k)
      } catch {}
    }

    successMessage.value = '✅ Cache lokal berhasil dibersihkan. Memuat ulang...'
    setTimeout(() => {
      showResetModal.value = false
      window.location.reload()
    }, 900)
  } catch (err: any) {
    errorMessage.value = err?.message || 'Gagal membersihkan cache lokal.'
  } finally {
    isSubmitting.value = false
  }
}
</script>
