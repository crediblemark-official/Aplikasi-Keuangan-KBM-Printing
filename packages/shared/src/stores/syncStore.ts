import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { SyncLogItem, SyncStatus, SyncEntityType } from '../types/sync'
import { api, CONFIG, setSuppressSyncLog } from '../api/gasClient'

const STORAGE_KEY = 'kbm_sync_queue_v1'

export const useSyncStore = defineStore('sync', () => {
  const logs = ref<SyncLogItem[]>(loadLogsFromStorage())
  const isSyncingAll = ref(false)
  const isCheckingHealth = ref(false)
  const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const gasLatencyMs = ref<number | null>(null)
  const lastSyncedAt = ref<string | null>(loadLastSyncedAt())

  // Listeners for network status
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      isOnline.value = true
      checkServerHealth()
      // Auto-trigger sync when network recovers
      syncAllPending()
    })
    window.addEventListener('offline', () => {
      isOnline.value = false
      gasLatencyMs.value = null
    })

    // Local check every 2 seconds (0 network bytes, 0 GAS quota) for instant offline detection
    setInterval(() => {
      if (typeof navigator !== 'undefined' && !navigator.onLine && isOnline.value) {
        isOnline.value = false
        gasLatencyMs.value = null
      }
    }, 2000)

    // Check health when tab regains focus
    window.addEventListener('focus', () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        isOnline.value = false
        gasLatencyMs.value = null
      } else {
        checkServerHealth()
      }
    })
  }

  function setOnlineStatus(status: boolean) {
    isOnline.value = status
    if (!status) {
      gasLatencyMs.value = null
    }
  }

  // ---- Getters ----
  const totalCount = computed(() => logs.value.length)
  const syncedCount = computed(
    () => logs.value.filter((l) => l.status === 'SYNCED').length,
  )
  const pendingCount = computed(
    () => logs.value.filter((l) => l.status === 'PENDING' || l.status === 'SYNCING').length,
  )
  const failedCount = computed(
    () => logs.value.filter((l) => l.status === 'FAILED').length,
  )

  const syncPercentage = computed(() => {
    if (totalCount.value === 0) return 100
    return Math.round((syncedCount.value / totalCount.value) * 100)
  })

  const isAllSynced = computed(() => pendingCount.value === 0 && failedCount.value === 0)

  // ---- Storage Helpers ----
  function saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs.value))
    } catch (e) {
      console.warn('Failed to persist sync logs to localStorage:', e)
    }
  }

  function deduplicateLogs(items: SyncLogItem[]): SyncLogItem[] {
    const seen = new Set<string>()
    const result: SyncLogItem[] = []

    for (const item of items) {
      if (item.status === 'FAILED' || item.status === 'PENDING') {
        const payloadKey = `${item.action}_${JSON.stringify(item.payload)}`
        if (seen.has(payloadKey)) {
          continue
        }
        seen.add(payloadKey)
      }
      result.push(item)
    }
    return result
  }

  function loadLogsFromStorage(): SyncLogItem[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          const deduped = deduplicateLogs(parsed)
          if (deduped.length !== parsed.length) {
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped))
            } catch {}
          }
          return deduped
        }
      }
    } catch (e) {
      console.warn('Failed to load sync logs from localStorage:', e)
    }

    return []
  }

  function loadLastSyncedAt(): string | null {
    try {
      return localStorage.getItem('kbm_last_synced_at')
    } catch {
      return null
    }
  }

  function recordLastSynced() {
    const time = new Date().toISOString()
    lastSyncedAt.value = time
    try {
      localStorage.setItem('kbm_last_synced_at', time)
    } catch {}
  }

  // ---- Actions ----
  function addLog(item: {
    entity_type: SyncEntityType
    title: string
    subtitle?: string
    status: SyncStatus
    action: string
    nominal?: number
    payload: Record<string, unknown>
    error_message?: string
  }): string {
    const id = `sync_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    const now = new Date().toISOString()

    const newLog: SyncLogItem = {
      id,
      entity_type: item.entity_type,
      title: item.title,
      subtitle: item.subtitle,
      nominal: item.nominal,
      status: item.status,
      action: item.action,
      payload: item.payload,
      created_at: now,
      synced_at: item.status === 'SYNCED' ? now : undefined,
      attempts: item.status === 'SYNCED' ? 1 : 0,
      error_message: item.error_message,
    }

    logs.value.unshift(newLog)
    if (item.status === 'SYNCED') recordLastSynced()
    saveToStorage()
    return id
  }

  function updateLog(id: string, updates: Partial<SyncLogItem>) {
    const idx = logs.value.findIndex((l) => l.id === id)
    if (idx !== -1) {
      logs.value[idx] = { ...logs.value[idx], ...updates }
      if (updates.status === 'SYNCED') recordLastSynced()
      saveToStorage()
    }
  }

  function removeLog(id: string) {
    logs.value = logs.value.filter((l) => l.id !== id)
    saveToStorage()
  }

  function clearSuccessfulLogs() {
    logs.value = logs.value.filter((l) => l.status !== 'SYNCED')
    saveToStorage()
  }

  function clearFailedLogs() {
    // PROTEKSI DATA: Data input baru (createOrder, createKasMasuk, createKasKeluar)
    // TIDAK BOLEH DIHAPUS karena merupakan data transaksi nyata yang harus tersinkron ke Sheet!
    logs.value = logs.value.filter((l) => {
      if (l.status !== 'FAILED') return true
      const isCriticalCreation =
        l.action === 'createOrder' ||
        l.action === 'createKasMasuk' ||
        l.action === 'createKasKeluar'
      return isCriticalCreation
    })
    saveToStorage()
  }

  function clearAllLogs() {
    logs.value = []
    saveToStorage()
  }

  function cleanDuplicates() {
    logs.value = deduplicateLogs(logs.value)
    saveToStorage()
  }

  let shouldAbortSync = false

  function stopSync() {
    shouldAbortSync = true
    isSyncingAll.value = false
  }

  async function checkServerHealth(): Promise<number | null> {
    if (isCheckingHealth.value) return gasLatencyMs.value
    isCheckingHealth.value = true
    const start = performance.now()
    try {
      const res = await api.ping()
      if (res.success || (res as any).data || (res.error && res.error.includes('Action tidak dikenal'))) {
        const ms = Math.round(performance.now() - start)
        gasLatencyMs.value = ms
        isOnline.value = true
        return ms
      } else {
        const browserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
        if (browserOnline && !res.isOffline) {
          isOnline.value = true
          return null
        }
        isOnline.value = false
        gasLatencyMs.value = null
        return null
      }
    } catch (e) {
      console.warn('Health check failed:', e)
      const browserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
      if (browserOnline) {
        isOnline.value = true
      } else {
        isOnline.value = false
      }
      gasLatencyMs.value = null
      return null
    } finally {
      isCheckingHealth.value = false
    }
  }

  async function retrySync(id: string): Promise<boolean> {
    const item = logs.value.find((l) => l.id === id)
    if (!item) return false

    updateLog(id, { status: 'SYNCING', attempts: (item.attempts || 0) + 1 })

    // Suppress automatic logging to avoid creating duplicate log entries during retry
    setSuppressSyncLog(true)
    try {
      let res: { success: boolean; error?: string; isOffline?: boolean; data?: any } = { success: false }

      switch (item.action) {
        case 'createOrder': {
          const orderData = item.payload.order as any
          const createRes = await api.createOrder(orderData)
          res = createRes
          if (createRes.success && createRes.data && item.payload.temp_id_order) {
            const tempId = item.payload.temp_id_order
            const realId = createRes.data.id_order

            // Rekonsiliasi antrean lain yang masih menggunakan temp_id_order (top-level maupun nested order)
            logs.value.forEach((l) => {
              const p = l.payload as any
              if (!p) return
              if (p.id_order === tempId) {
                p.id_order = realId
              }
              if (p.order && p.order.id_order === tempId) {
                p.order.id_order = realId
              }
            })
            saveToStorage()

            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('kbm_order_synced', {
                  detail: {
                    temp_id: tempId,
                    real_id: realId,
                    nomor_invoice: createRes.data.nomor_invoice,
                  },
                }),
              )
            }
          }
          break
        }
        case 'createKasMasuk': {
          const kmRes = await api.createKasMasuk(item.payload as any)
          res = kmRes
          if (kmRes.success && kmRes.data && item.payload.temp_id_kas_masuk) {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('kbm_kas_masuk_synced', {
                  detail: {
                    temp_id: item.payload.temp_id_kas_masuk,
                    real_id: kmRes.data.id_kas_masuk,
                  },
                }),
              )
            }
          }
          break
        }
        case 'createKasKeluar': {
          res = await api.createKasKeluar(item.payload as any)
          break
        }
        case 'updateOrderStatus': {
          const { id_order, status, actor } = item.payload as any
          res = await api.updateOrderStatus(id_order, status, actor)
          break
        }
        case 'updateOrder': {
          const orderData = (item.payload.order || item.payload) as any
          const actor = (item.payload as any).actor
          res = await api.updateOrder(orderData, actor)
          break
        }
        case 'deleteOrder': {
          const { id_order, permanent, actor } = item.payload as any
          res = await api.deleteOrder(id_order, permanent, actor)
          break
        }
        case 'verifyKasMasuk': {
          const { id_kas_masuk, verified_by } = item.payload as any
          res = await api.verifyKasMasuk(id_kas_masuk, verified_by)
          break
        }
        case 'rejectKasMasuk': {
          const { id_kas_masuk, alasan, rejected_by } = item.payload as any
          res = await api.rejectKasMasuk(id_kas_masuk, alasan, rejected_by)
          break
        }
        case 'updateKasMasuk': {
          res = await api.updateKasMasuk(item.payload as any)
          break
        }
        case 'deleteKasMasuk': {
          const { id_kas_masuk } = item.payload as any
          res = await api.deleteKasMasuk(id_kas_masuk)
          break
        }
        case 'updateKasKeluar': {
          res = await api.updateKasKeluar(item.payload as any)
          break
        }
        case 'processOrderRefund': {
          res = await api.processOrderRefund(item.payload as any)
          break
        }
        default:
          res = { success: false, error: `Action sync '${item.action}' tidak didukung untuk retry` }
      }

      if (res.success) {
        updateLog(id, {
          status: 'SYNCED',
          synced_at: new Date().toISOString(),
          error_message: undefined,
        })
        return true
      } else {
        updateLog(id, {
          status: 'FAILED',
          error_message: res.error || 'Server menolak transaksi',
        })
        return false
      }
    } catch (err: any) {
      updateLog(id, {
        status: 'FAILED',
        error_message: err?.message || 'Gagal tersambung ke jaringan',
      })
      return false
    } finally {
      setSuppressSyncLog(false)
    }
  }

  async function syncAllPending() {
    if (isSyncingAll.value) return
    isSyncingAll.value = true
    shouldAbortSync = false

    try {
      // 1. Data input baru (createOrder, createKasMasuk, createKasKeluar) WAJIB SELALU di-sync
      const newCreationItems = logs.value.filter(
        (l) =>
          (l.status === 'PENDING' || l.status === 'FAILED') &&
          (l.action === 'createOrder' || l.action === 'createKasMasuk' || l.action === 'createKasKeluar')
      )

      // 2. Data antrean PENDING lainnya
      const otherPending = logs.value.filter(
        (l) => l.status === 'PENDING' && !newCreationItems.some((n) => n.id === l.id)
      )

      // 3. Status update gagal yang masih wajar di-retry
      const retryableFailed = logs.value.filter(
        (l) =>
          l.status === 'FAILED' &&
          !newCreationItems.some((n) => n.id === l.id) &&
          (l.attempts || 0) < 5 &&
          !l.error_message?.toLowerCase().includes('tidak ditemukan'),
      )

      const itemsToSync = [...newCreationItems, ...otherPending, ...retryableFailed]

      for (const item of itemsToSync) {
        if (shouldAbortSync) break
        await retrySync(item.id)
      }
      await checkServerHealth()
    } finally {
      isSyncingAll.value = false
      shouldAbortSync = false
    }
  }

  return {
    logs,
    isSyncingAll,
    isCheckingHealth,
    isOnline,
    gasLatencyMs,
    lastSyncedAt,
    totalCount,
    syncedCount,
    pendingCount,
    failedCount,
    syncPercentage,
    isAllSynced,
    addLog,
    updateLog,
    removeLog,
    clearSuccessfulLogs,
    clearFailedLogs,
    clearAllLogs,
    cleanDuplicates,
    stopSync,
    checkServerHealth,
    setOnlineStatus,
    retrySync,
    syncAllPending,
  }
})
