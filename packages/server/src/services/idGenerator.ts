import { sql } from '../db'
import { getWibPeriodYYYYMM } from '../utils/safe'

const LOCK_KEYS: Record<'ORD' | 'KM' | 'KK', number> = {
  ORD: 400101,
  KM: 400102,
  KK: 400103,
}

export async function generateId(
  prefix: 'ORD' | 'KM' | 'KK',
  client: any = sql
): Promise<string> {
  const period = getWibPeriodYYYYMM()
  const pattern = `${prefix}-${period}-%`

  // Lock per-prefix selama transaksi aktif untuk mencegah race condition / ID duplikat
  try {
    const lockKey = LOCK_KEYS[prefix] || 400100
    await client`SELECT pg_advisory_xact_lock(${lockKey});`
  } catch (err) {
    // Fallback bila engine DB tidak mendukung advisory lock
    console.warn(`[generateId] Advisory lock skipped:`, err)
  }

  let rows: { max_seq: number | string | null }[] = []
  if (prefix === 'ORD') {
    rows = await client`
      SELECT COALESCE(MAX(CAST(substring(id_order from '-(\\d+)$') AS INTEGER)), 0) AS max_seq
      FROM orders
      WHERE id_order LIKE ${pattern};
    `
  } else if (prefix === 'KM') {
    rows = await client`
      SELECT COALESCE(MAX(CAST(substring(id_kas_masuk from '-(\\d+)$') AS INTEGER)), 0) AS max_seq
      FROM kas_masuk
      WHERE id_kas_masuk LIKE ${pattern};
    `
  } else {
    rows = await client`
      SELECT COALESCE(MAX(CAST(substring(id_kas_keluar from '-(\\d+)$') AS INTEGER)), 0) AS max_seq
      FROM kas_keluar
      WHERE id_kas_keluar LIKE ${pattern};
    `
  }

  const lastSeq = Number(rows[0]?.max_seq) || 0
  const nextSeq = lastSeq + 1

  return `${prefix}-${period}-${String(nextSeq).padStart(3, '0')}`
}
