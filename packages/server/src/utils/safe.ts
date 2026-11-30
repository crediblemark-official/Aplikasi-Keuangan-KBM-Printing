const MAX_PROOF_DATA_URL_LEN = 450_000

/** Current YYYY-MM-DD in Asia/Jakarta (WIB) */
export function getWibDateISO(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/** Current YYYYMM in Asia/Jakarta (WIB) */
export function getWibPeriodYYYYMM(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date)
  const yyyy = parts.find((p) => p.type === 'year')?.value || String(date.getFullYear())
  const mm = parts.find((p) => p.type === 'month')?.value || String(date.getMonth() + 1).padStart(2, '0')
  return `${yyyy}${mm}`
}

/** Normalize PostgreSQL DATE/TIMESTAMP or string into YYYY-MM-DD (WIB-safe) */
export function formatPgDate(val: unknown): string {
  if (!val) return getWibDateISO()
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? getWibDateISO() : getWibDateISO(val)
  }
  const s = String(val).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.substring(0, 10)
  }
  const parsed = new Date(s)
  return Number.isNaN(parsed.getTime()) ? getWibDateISO() : getWibDateISO(parsed)
}

/** Parse JSON array column/field safely without throwing on non-JSON strings */
export function safeJsonArray<T = any>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[]
  if (typeof val === 'string') {
    const trimmed = val.trim()
    if (!trimmed) return []
    try {
      const parsed = JSON.parse(trimmed)
      return Array.isArray(parsed) ? (parsed as T[]) : [parsed as T]
    } catch {
      return []
    }
  }
  return []
}

/** Validate compressed image Data URL before persisting to TEXT link columns */
export function extractSafeProofDataUrl(fotoBase64: unknown): string {
  if (typeof fotoBase64 !== 'string') return ''
  const trimmed = fotoBase64.trim()
  if (!trimmed.startsWith('data:image/')) return ''
  if (trimmed.length > MAX_PROOF_DATA_URL_LEN) return ''
  return trimmed
}
