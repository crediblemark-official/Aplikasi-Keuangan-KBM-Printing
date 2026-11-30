// ============================================================
// FORMATTERS — Utility functions
// ============================================================

/**
 * Format angka ke format Rupiah Indonesia
 * @example formatRupiah(5000000) → "Rp 5.000.000"
 */
export function formatRupiah(nominal: number, withPrefix = true): string {
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(nominal)
  return withPrefix ? `Rp\u00A0${formatted}` : formatted
}

/**
 * Format ISO date string ke tanggal Indonesia (zona waktu Asia/Jakarta)
 * @example formatTanggal("2026-09-19") → "19 Sep 2026"
 */
export function formatTanggal(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return '-'
  const raw = dateStr instanceof Date ? dateStr.toISOString() : String(dateStr).trim()
  if (!raw) return '-'
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00+07:00` : raw
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/**
 * Format datetime ke format pendek (zona waktu Asia/Jakarta)
 * @example formatDatetime("2026-09-19T10:30:00") → "19 Sep 2026, 10:30"
 */
export function formatDatetime(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return '-'
  const raw = dateStr instanceof Date ? dateStr.toISOString() : String(dateStr).trim()
  if (!raw) return '-'
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00+07:00` : raw
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/**
 * Parse string rupiah ke angka
 * @example parseRupiah("Rp 5.000.000") → 5000000
 */
export function parseRupiah(str: string): number {
  return parseInt(str.replace(/[^\d]/g, ''), 10) || 0
}

/**
 * Format sebuah Date ke string YYYY-MM-DD di zona waktu tertentu.
 * Default Asia/Jakarta agar konsisten dengan zona waktu server GAS.
 */
export function toDateStringInTimeZone(date: Date, timeZone = 'Asia/Jakarta'): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/**
 * Get current date as YYYY-MM-DD (zona waktu Asia/Jakarta — WIB)
 */
export function getTodayISO(): string {
  return toDateStringInTimeZone(new Date())
}

/**
 * Get current month as YYYY-MM (zona waktu Asia/Jakarta — WIB)
 */
export function getCurrentPeriode(): string {
  return toDateStringInTimeZone(new Date()).slice(0, 7)
}

/**
 * Get start and end date for a given YYYY-MM
 */
export function getMonthDateRange(monthStr: string): { startDate: string; endDate: string } {
  const [yearStr, mStr] = monthStr.split('-')
  const year = parseInt(yearStr, 10)
  const month = parseInt(mStr, 10)
  const startDate = `${monthStr}-01`
  // Last day of month
  const lastDay = new Date(year, month, 0).getDate()
  const endDate = `${monthStr}-${String(lastDay).padStart(2, '0')}`
  return { startDate, endDate }
}

/**
 * Get start and end date for a given YYYY
 */
export function getYearDateRange(yearStr: string): { startDate: string; endDate: string } {
  return {
    startDate: `${yearStr}-01-01`,
    endDate: `${yearStr}-12-31`,
  }
}

/**
 * Check if a date string falls inside the active date filter
 */
export function isDateInFilterRange(
  dateStr: string | undefined | null,
  filter?: { mode: string; startDate?: string; endDate?: string } | null
): boolean {
  if (!filter || filter.mode === 'ALL') return true
  if (!filter.startDate && !filter.endDate) return true
  if (!dateStr) return false
  const d = String(dateStr).substring(0, 10)
  if (filter.startDate && d < filter.startDate) return false
  if (filter.endDate && d > filter.endDate) return false
  return true
}


/**
 * Format metode bayar untuk display
 */
export function formatMetode(metode: string): string {
  const map: Record<string, string> = {
    KASIR_TUNAI: '💵 Tunai',
    TUNAI: '💵 Tunai',
    BANK: '🏦 Bank',
    TRANSFER: '🏦 Bank',
    QRIS: '📱 QRIS',
    SALDO_DEPOSIT: '💳 Saldo Deposit',
  }
  return map[metode] ?? (metode.toUpperCase().includes('BANK') ? '🏦 Bank' : metode)
}

/**
 * Format kategori kas keluar untuk display
 */
export function formatKategori(kategori: string): string {
  const map: Record<string, string> = {
    BAHAN_BAKU: 'Bahan Baku Kertas',
    OPERASIONAL: 'Operasional / Listrik',
    GAJI: 'Gaji & Lembur',
    KONSUMSI: 'Konsumsi',
    REFUND: 'Refund / Pengembalian',
    LAIN_LAIN: 'Lain-lain',
  }
  return map[kategori] ?? kategori
}

/**
 * Format jenis pembayaran untuk display
 */
export function formatJenisPembayaran(jenis: string): string {
  const map: Record<string, string> = {
    DP: 'Uang Muka (DP)',
    PELUNASAN: 'Pelunasan',
    DEPOSIT: 'Deposit Penerbit',
    NON_ORDER: 'Non-Order / Lainnya',
  }
  return map[jenis] ?? jenis
}

/**
 * Format jenis kertas untuk display
 */
export function formatKertas(kertas: string): string {
  const map: Record<string, string> = {
    BP_57: 'Bookpaper 57g (BP 57)',
    BP_72: 'Bookpaper 72g (BP 72)',
    HVS_70: 'HVS 70g Putih',
    HVS_80: 'HVS 80g Putih',
    BOOKPAPER_55G: 'Bookpaper 55g',
    'BOOKPAPER_57.5G': 'Bookpaper 57.5g',
    HVS_70G: 'HVS 70g Putih',
    HVS_80G: 'HVS 80g Putih',
    ART_PAPER_120G: 'Art Paper 120g',
    ART_CARTON_210G: 'Art Carton 210g',
    LAIN_LAIN: 'Kertas Khusus',
  }
  return map[kertas] ?? kertas
}

/**
 * Format kombinasi kertas (mendukung 2 jenis kertas jika BW & Warna berbeda)
 */
export function formatKertasOrder(order: { kertas: string; kertas_bw?: string; kertas_fc?: string; cetak_bw?: number; cetak_fc?: number }): string {
  const bwKertas = order.kertas_bw || order.kertas
  const fcKertas = order.kertas_fc || order.kertas
  const hasBw = (order.cetak_bw || 0) > 0
  const hasFc = (order.cetak_fc || 0) > 0

  if (hasBw && hasFc && bwKertas !== fcKertas) {
    return `${formatKertas(bwKertas)} (BW) + ${formatKertas(fcKertas)} (Warna)`
  }
  return formatKertas(bwKertas || order.kertas)
}

/**
 * Format finishing array untuk display
 */
export function formatFinishing(finishing: string[] | string | undefined | null): string {
  if (!finishing) return '-'
  let arr: string[] = []
  if (Array.isArray(finishing)) {
    arr = finishing
  } else if (typeof finishing === 'string') {
    try {
      const parsed = JSON.parse(finishing)
      if (Array.isArray(parsed)) arr = parsed
      else arr = [finishing]
    } catch {
      arr = [finishing]
    }
  }
  const map: Record<string, string> = {
    SOFT_COVER: 'Soft Cover',
    HARD_COVER: 'Hard Cover',
    CETAK_COVER: 'Cetak Cover',
    BINDING_POTONG: 'Binding + Potong Rapi',
    LAMINASI_DOFF: 'Laminasi Doff',
    LAMINASI_GLOSSY: 'Laminasi Glossy',
    PACKING_DUS: 'Packing Dus',
    PACKING_DUS_KECIL: 'Dus Kecil',
    PACKING_DUS_BESAR: 'Dus Besar',
    SHRINK_WRAP: 'Shrink Wrap',
    SPIRAL: 'Spiral',
    JILID_LEM: 'Jilid Lem Panas',
  }
  return arr.map((f) => map[f] ?? f).join(', ')
}

/**
 * Hitung persentase DP
 */
export function hitungPersentaseDP(nominal: number, total: number): number {
  if (total === 0) return 0
  return Math.round((nominal / total) * 100)
}

/**
 * Hitung status piutang
 */
export function hitungStatusBayar(
  totalMasuk: number,
  totalHarga: number,
  statusOrder?: string,
): 'LUNAS' | 'DP' | 'KURANG_BAYAR' | 'BELUM_BAYAR' | 'BATAL' | 'BATAL_ADA_DANA' {
  if (statusOrder === 'BATAL') {
    return totalMasuk > 0 ? 'BATAL_ADA_DANA' : 'BATAL'
  }
  if (totalMasuk <= 0) return 'BELUM_BAYAR'
  if (totalMasuk >= totalHarga) return 'LUNAS'
  return 'DP'
}

/**
 * Status verifikasi agregat untuk badge "sudut pandang owner":
 * - 'VERIFIED' jika semua pembayaran tercatat (non-BATAL) sudah diverifikasi
 * - 'PENDING'   jika ada pembayaran yang belum diverifikasi
 * - ''          jika belum ada pembayaran sama sekali
 */
export function getVerificationStatus(
  payments: Array<{ status_verifikasi?: string | null; jenis_pembayaran?: string | null }>,
): 'VERIFIED' | 'PENDING' | '' {
  const relevant = (payments || []).filter(
    (k) =>
      k.status_verifikasi &&
      String(k.status_verifikasi).toUpperCase() !== 'BATAL' &&
      k.jenis_pembayaran !== 'DEPOSIT',
  )
  if (relevant.length === 0) return ''
  const allVerified = relevant.every(
    (k) => String(k.status_verifikasi).toUpperCase() === 'VERIFIED',
  )
  return allVerified ? 'VERIFIED' : 'PENDING'
}

/**
 * Apakah entri kas masuk merupakan uang masuk riil (bukan pemakaian saldo deposit)
 */
export function isRealCashInflow(k: { status_verifikasi?: string | null; metode?: string | null }): boolean {
  return Boolean(
    k &&
      String(k.status_verifikasi || '').toUpperCase() === 'VERIFIED' &&
      k.metode !== 'SALDO_DEPOSIT',
  )
}

/**
 * Apakah entri kas masuk dihitung sebagai pembayaran tagihan order (mengecualikan BATAL, DEPOSIT, NON_ORDER)
 */
export function isOrderPaymentRow(k: {
  status_verifikasi?: string | null
  jenis_pembayaran?: string | null
}): boolean {
  return Boolean(
    k &&
      String(k.status_verifikasi || '').toUpperCase() !== 'BATAL' &&
      k.jenis_pembayaran !== 'DEPOSIT' &&
      k.jenis_pembayaran !== 'NON_ORDER',
  )
}

/**
 * Ubah file_id Google Drive / URL / Data URL menjadi URL yang dapat dibuka.
 */
export function resolveProofUrl(fileOrLink?: string | null): string {
  const val = String(fileOrLink || '').trim()
  if (!val) return ''
  if (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('data:image/')) {
    return val
  }
  return `https://drive.google.com/file/d/${val}/view`
}

/**
 * Buka lampiran bukti/nota secara aman (mendukung URL HTTP, Google Drive ID, maupun Data URL base64).
 */
export function openProofFile(fileOrLink?: string | null): void {
  const resolved = resolveProofUrl(fileOrLink)
  if (!resolved || typeof window === 'undefined') return

  if (resolved.startsWith('data:image/')) {
    try {
      const [header, base64Data] = resolved.split(',')
      const mimeMatch = header.match(/data:([^;]+)/)
      const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg'
      const binary = atob(base64Data || '')
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
      }
      const blob = new Blob([bytes], { type: mime })
      const blobUrl = URL.createObjectURL(blob)
      window.open(blobUrl, '_blank', 'noopener')
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
      return
    } catch {
      // Fallback if atob fails
    }
  }

  window.open(resolved, '_blank', 'noopener')
}
