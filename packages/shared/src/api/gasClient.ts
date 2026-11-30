import type { ApiResponse } from '../types'
import { useSyncStore } from '../stores/syncStore'
import { beginNetworkRequest, endNetworkRequest } from '../utils/loadingState'

let suppressSyncLog = false

export function setSuppressSyncLog(val: boolean) {
  suppressSyncLog = val
}

function tryLogSync(item: {
  entity_type: import('../types/sync').SyncEntityType
  title: string
  subtitle?: string
  status: import('../types/sync').SyncStatus
  action: string
  nominal?: number
  payload: Record<string, unknown>
  error_message?: string
}) {
  if (suppressSyncLog) return
  try {
    const syncStore = useSyncStore()
    syncStore.addLog(item)
  } catch {
    // Silently ignore if called before Pinia is installed
  }
}

function notifyNetworkStatus(isOnline: boolean) {
  try {
    const syncStore = useSyncStore()
    syncStore.setOnlineStatus(isOnline)
  } catch {
    // Silently ignore if called before Pinia is installed
  }
}

// ============================================================
// GAS API CLIENT
// Konfigurasi GAS_URL dapat diatur via .env (VITE_GAS_URL)
// atau GitHub Secrets saat build CI/CD.
// ============================================================

const rawGasUrl = (import.meta.env?.VITE_GAS_URL as string | undefined)?.trim()
// Cegah penggunaan Google Apps Script (legacy) yang datanya sudah tidak aktif sejak Oktober
const isLegacyGas = Boolean(rawGasUrl && rawGasUrl.includes('script.google.com'))

export const CONFIG = {
  GAS_URL:
    (rawGasUrl && !isLegacyGas)
      ? rawGasUrl
      : 'https://kbm-api.karyabaktimakmur.workers.dev/api',
  APP_NAME:
    ((import.meta.env?.VITE_APP_NAME as string | undefined)?.trim()) ||
    'KBM Percetakan',
}

// ---- Timeout helper dengan AbortController agar koneksi menggantung benar-benar diputus ----
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  ms = 30000,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('Request timeout')), ms)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (err: any) {
    if (err?.name === 'AbortError' || err?.message === 'Request timeout') {
      throw new Error('Request timeout')
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

// ---- GET request ----
export async function gasGet<T = unknown>(
  action: string,
  params: Record<string, string | number | boolean | undefined | null> = {},
  timeoutMs = 30000,
): Promise<ApiResponse<T>> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    notifyNetworkStatus(false)
    return {
      success: false,
      error: 'Koneksi internet terputus (Offline)',
      isOffline: true,
    }
  }

  const url = new URL(CONFIG.GAS_URL)
  url.searchParams.set('action', action)
  if (action === 'ping') {
    url.searchParams.set('_t', String(Date.now()))
  }
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, String(v))
    }
  })

  const track = action !== 'ping'
  if (track) beginNetworkRequest()

  try {
    const res = await fetchWithTimeout(
      url.toString(),
      {
        method: 'GET',
        redirect: 'follow',
      },
      timeoutMs,
    )
    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`
      try {
        const errJson = await res.json()
        if (errJson?.error) errMsg = errJson.error
      } catch {}
      notifyNetworkStatus(true)
      return {
        success: false,
        error: errMsg,
        isOffline: false,
      }
    }
    const data = await res.json()
    notifyNetworkStatus(true)
    return data
  } catch (err) {
    notifyNetworkStatus(false)
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine
    return {
      success: false,
      error: isOffline ? 'Koneksi internet terputus (Offline)' : (err instanceof Error ? err.message : 'Terjadi kesalahan jaringan'),
      isOffline,
    }
  } finally {
    if (track) endNetworkRequest()
  }
}

// ---- POST request ----
export async function gasPost<T = unknown>(
  action: string,
  body: Record<string, unknown> = {},
  timeoutMs = 30000,
): Promise<ApiResponse<T>> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    notifyNetworkStatus(false)
    return {
      success: false,
      error: 'Koneksi internet terputus (Offline)',
      isOffline: true,
    }
  }

  const track = action !== 'ping'
  if (track) beginNetworkRequest()

  try {
    const res = await fetchWithTimeout(
      CONFIG.GAS_URL,
      {
        method: 'POST',
        // Menggunakan text/plain;charset=utf-8 menghindari browser mengirim CORS preflight OPTIONS request
        // yang tidak didukung oleh Google Apps Script Web App
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify({ action, ...body }),
        redirect: 'follow',
      },
      timeoutMs,
    )
    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`
      try {
        const errJson = await res.json()
        if (errJson?.error) errMsg = errJson.error
      } catch {}
      notifyNetworkStatus(true)
      return {
        success: false,
        error: errMsg,
        isOffline: false,
      }
    }
    const data = await res.json()
    notifyNetworkStatus(true)
    return data
  } catch (err) {
    notifyNetworkStatus(false)
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine
    return {
      success: false,
      error: isOffline ? 'Koneksi internet terputus (Offline)' : (err instanceof Error ? err.message : 'Terjadi kesalahan jaringan'),
      isOffline,
    }
  } finally {
    if (track) endNetworkRequest()
  }
}

// ---- Typed API helpers ----
export const api = {
  // Health & Ping (Super cepat & hemat kuota, dengan fallback cerdas jika GAS belum di-redeploy)
  ping: async () => {
    const res = await gasGet<{ message?: string; timestamp?: number }>('ping', {}, 8000)
    if (res.success) return res as ApiResponse<{ message: string; timestamp: number }>
    // Jika server GAS merespon pesan "Action tidak dikenal: ping", berarti server aktif dan terhubung!
    if (res.error && res.error.includes('Action tidak dikenal')) {
      return { success: true, message: 'pong', timestamp: Date.now() } as unknown as ApiResponse<{ message: string; timestamp: number }>
    }
    // Fallback: cek ke endpoint getClients yang sudah pasti ada di GAS deployment lama
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      const fallbackRes = await gasGet('getClients', {}, 8000)
      if (fallbackRes.success) {
        return { success: true, message: 'pong', timestamp: Date.now() } as unknown as ApiResponse<{ message: string; timestamp: number }>
      }
    }
    return res as ApiResponse<{ message: string; timestamp: number }>
  },


  // Orders
  getOrders: (params?: { id_order?: string; status?: string; search?: string; nocache?: boolean | string }) =>
    gasGet<import('../types').Order[]>('getOrders', params ?? {}),
  createOrder: async (
    order: Omit<import('../types').Order, 'id_order' | 'status_order'> & { id_order?: string; tanggal?: string },
    options?: { skipOfflineLog?: boolean },
  ) => {
    const res = await gasPost<{ id_order: string; nomor_invoice: string }>('createOrder', { order })
    const isOfflineErr = !res.success && Boolean(res.isOffline || (typeof navigator !== 'undefined' && !navigator.onLine))
    if (!(options?.skipOfflineLog && isOfflineErr)) {
      tryLogSync({
        entity_type: 'ORDER',
        title: `Order: ${order.nama_penerbit} — ${order.judul_penulis}`,
        subtitle: `Oplah ${order.jml_pcs} pcs • ${order.ukuran}`,
        nominal: order.total_harga,
        status: res.success ? 'SYNCED' : 'FAILED',
        action: 'createOrder',
        payload: { order },
        error_message: res.error,
      })
    }
    return res
  },
  updateOrderStatus: async (id_order: string, status: string, actor?: string) => {
    const res = await gasPost('updateOrderStatus', { id_order, status, actor })
    tryLogSync({
      entity_type: 'ORDER',
      title: `Update Status: ${id_order}`,
      subtitle: `Status baru: ${status}`,
      nominal: 0,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'updateOrderStatus',
      payload: { id_order, status, actor },
      error_message: res.error,
    })
    return res
  },
  updateOrder: async (order: Partial<import('../types').Order> & { id_order: string }, actor?: string) => {
    const res = await gasPost<{ id_order: string }>('updateOrder', { order, actor })
    tryLogSync({
      entity_type: 'ORDER',
      title: `Update Order: ${order.nama_penerbit || order.id_order}`,
      subtitle: `ID: ${order.id_order}`,
      nominal: order.total_harga || 0,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'updateOrder',
      payload: { order, actor },
      error_message: res.error,
    })
    return res
  },
  getOrderLogs: (id_order: string) =>
    gasGet<import('../types').OrderLog[]>('getOrderLogs', { id_order }),
  deleteOrder: async (id_order: string, permanent = false, actor?: string) => {
    const res = await gasPost<{ id_order: string }>('deleteOrder', { id_order, permanent, actor })
    tryLogSync({
      entity_type: 'ORDER',
      title: permanent ? `Hapus Permanen Order: ${id_order}` : `Batalkan Order: ${id_order}`,
      subtitle: `ID: ${id_order}`,
      nominal: 0,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'deleteOrder',
      payload: { id_order, permanent, actor },
      error_message: res.error,
    })
    return res
  },

  // Kas Masuk
  getKasMasuk: (params?: { status?: string; id_order?: string; nocache?: boolean | string }) =>
    gasGet<import('../types').KasMasuk[]>('getKasMasuk', params ?? {}),
  createKasMasuk: async (
    data: {
      id_order: string | null
      jenis_pembayaran: string
      nominal: number
      metode: string
      diinput_oleh: string
      keterangan?: string
      foto_base64?: string
      foto_filename?: string
      nama_penerbit?: string
      tanggal?: string
      status_verifikasi?: string
    },
    options?: { skipOfflineLog?: boolean },
  ) => {
    const res = await gasPost<{ id_kas_masuk: string }>('createKasMasuk', data)
    const isOfflineErr = !res.success && Boolean(res.isOffline || (typeof navigator !== 'undefined' && !navigator.onLine))
    if (!(options?.skipOfflineLog && isOfflineErr)) {
      // Jangan simpan blob foto_base64 ke localStorage jika sudah sukses tersinkron agar tidak memenuhi kuota 5MB
      const logPayload = res.success && data.foto_base64
        ? { ...data, foto_base64: undefined }
        : data
      tryLogSync({
        entity_type: 'KAS_MASUK',
        title: `Kas Masuk: ${data.jenis_pembayaran} (${data.metode})`,
        subtitle: data.keterangan || (data.nama_penerbit ? `Penerbit ${data.nama_penerbit}` : data.id_order ? `Order ${data.id_order}` : 'Non-Order'),
        nominal: data.nominal,
        status: res.success ? 'SYNCED' : 'FAILED',
        action: 'createKasMasuk',
        payload: logPayload as any,
        error_message: res.error,
      })
    }
    return res
  },
  verifyKasMasuk: async (id_kas_masuk: string, verified_by: string) => {
    const res = await gasPost('verifyKasMasuk', { id_kas_masuk, verified_by })
    tryLogSync({
      entity_type: 'VERIFIKASI',
      title: `Verifikasi Kas Masuk: ${id_kas_masuk}`,
      subtitle: `Diverifikasi oleh ${verified_by}`,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'verifyKasMasuk',
      payload: { id_kas_masuk, verified_by },
      error_message: res.error,
    })
    return res
  },
  rejectKasMasuk: async (id_kas_masuk: string, alasan: string, rejected_by: string) => {
    const res = await gasPost('rejectKasMasuk', { id_kas_masuk, alasan, rejected_by })
    tryLogSync({
      entity_type: 'VERIFIKASI',
      title: `Tolak Verifikasi Kas Masuk: ${id_kas_masuk}`,
      subtitle: `${alasan || 'Mutasi tidak ada'} (${rejected_by})`,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'rejectKasMasuk',
      payload: { id_kas_masuk, alasan, rejected_by },
      error_message: res.error,
    })
    return res
  },
  updateKasMasuk: async (data: {
    id_kas_masuk: string
    tanggal?: string
    nominal?: number
    metode?: string
    keterangan?: string
    nama_penerbit?: string
    jenis_pembayaran?: string
    status_verifikasi?: string
    id_order?: string | null
  }) => {
    const res = await gasPost<{ success: boolean; message?: string }>('updateKasMasuk', data)
    tryLogSync({
      entity_type: 'KAS_MASUK',
      title: `Update Kas Masuk: ${data.id_kas_masuk}`,
      subtitle: data.keterangan || (data.nama_penerbit ? `Penerbit ${data.nama_penerbit}` : ''),
      nominal: data.nominal || 0,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'updateKasMasuk',
      payload: data as any,
      error_message: res.error,
    })
    return res
  },
  deleteKasMasuk: async (id_kas_masuk: string) => {
    const res = await gasPost<{ success: boolean; message?: string }>('deleteKasMasuk', { id_kas_masuk })
    tryLogSync({
      entity_type: 'KAS_MASUK',
      title: `Batalkan Kas Masuk: ${id_kas_masuk}`,
      subtitle: `ID: ${id_kas_masuk}`,
      nominal: 0,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'deleteKasMasuk',
      payload: { id_kas_masuk },
      error_message: res.error,
    })
    return res
  },

  // Kas Keluar
  getKasKeluar: (params?: { periode?: string; nocache?: boolean | string }) =>
    gasGet<import('../types').KasKeluar[]>('getKasKeluar', params ?? {}),
  createKasKeluar: async (data: {
    tanggal?: string
    kategori: string
    rincian: string
    nominal: number
    sumber_kas: string
    diinput_oleh: string
    foto_base64?: string
    foto_filename?: string
  }) => {
    const res = await gasPost<{ id_kas_keluar: string }>('createKasKeluar', data)
    const logPayload = res.success && data.foto_base64
      ? { ...data, foto_base64: undefined }
      : data
    tryLogSync({
      entity_type: 'KAS_KELUAR',
      title: `Kas Keluar: ${data.kategori}`,
      subtitle: data.rincian,
      nominal: data.nominal,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'createKasKeluar',
      payload: logPayload as any,
      error_message: res.error,
    })
    return res
  },
  processOrderRefund: async (payload: {
    mode: 'REFUND' | 'DEPOSIT'
    id_order: string
    nama_penerbit?: string
    tanggal?: string
    nominal?: number
    sumber_kas?: string
    rincian?: string
    diinput_oleh?: string
    foto_base64?: string
    foto_filename?: string
  }) => {
    const res = await gasPost<{ id_kas_keluar?: string; id_kas_masuk?: string; nominal?: number }>('processOrderRefund', payload)
    tryLogSync({
      entity_type: payload.mode === 'REFUND' ? 'KAS_KELUAR' : 'KAS_MASUK',
      title: payload.mode === 'REFUND' ? `Refund Order: ${payload.id_order}` : `Alih Deposit Order: ${payload.id_order}`,
      subtitle: payload.rincian || payload.nama_penerbit || payload.id_order,
      nominal: payload.nominal || 0,
      status: res.success ? 'SYNCED' : 'FAILED',
      action: 'processOrderRefund',
      payload: { ...payload, foto_base64: res.success ? undefined : payload.foto_base64 },
      error_message: res.error,
    })
    return res
  },
  updateKasKeluar: (data: {
    id_kas_keluar: string
    tanggal?: string
    kategori?: string
    rincian?: string
    nominal?: number
    sumber_kas?: string
    penerima?: string
  }) => gasPost<{ success: boolean; message?: string }>('updateKasKeluar', data),
  deleteKasKeluar: (id_kas_keluar: string) =>
    gasPost<{ success: boolean; message?: string }>('deleteKasKeluar', { id_kas_keluar }),

  // Laporan
  getSummaryReport: (periode: string) =>
    gasGet<import('../types').SummaryReport>('getSummaryReport', { periode }),

  // Invoice
  savePDFtoDrive: (pdf_base64: string, id_order: string, nomor_invoice: string) =>
    gasPost<{ file_id: string; drive_url: string }>('savePDFtoDrive', {
      pdf_base64,
      id_order,
      nomor_invoice,
    }),

  // Clients
  getClients: (params?: { nocache?: boolean | string }) =>
    gasGet<import('../types').Client[]>('getClients', params ?? {}),

  // Bundle Finansial Terpadu (1 round-trip HTTP)
  getFinanceBundle: (params?: { nocache?: boolean | string }) =>
    gasGet<{
      orders: import('../types').Order[]
      kas_masuk: import('../types').KasMasuk[]
      kas_keluar: import('../types').KasKeluar[]
      clients: import('../types').Client[]
    }>('getFinanceBundle', params ?? {}),

  // Reset & Maintenance
  resetData: (payload: {
    pin?: string
    confirmation?: string
    reset_orders?: boolean
    reset_kas_masuk?: boolean
    reset_kas_keluar?: boolean
    reset_clients?: boolean
    reset_all?: boolean
  }) => gasPost<{ cleared: string[] }>('resetData', payload),

  // Manual Backup PostgreSQL ke Google Sheets
  syncBackupToSheets: () =>
    gasPost<{ message: string; timestamp: number }>('syncBackup', {}),

  // Manual Pull / Import dari Google Sheets ke PostgreSQL
  syncFromSheets: () =>
    gasPost<{
      orders: number
      kas_masuk: number
      kas_keluar: number
      clients: number
    }>('syncFromSheets', {}),

  // KBM Business AI Advisor via Ollama Cloud
  aiChat: (payload: {
    messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>
    model?: string
  }) =>
    gasPost<{
      message: string
      thinking?: string
      model: string
    }>('aiChat', payload as any, 60000),

  // Company & Invoice Settings (PostgreSQL backend)
  getCompanySettings: () =>
    gasGet<import('../stores/companyStore').CompanyProfile>('getCompanySettings'),

  updateCompanySettings: (data: Partial<import('../stores/companyStore').CompanyProfile>) =>
    gasPost<{ success: boolean; data?: any; message?: string }>('updateCompanySettings', data),
}
