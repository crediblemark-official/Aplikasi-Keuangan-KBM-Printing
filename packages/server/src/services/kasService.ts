import { sql } from '../db'
import { generateId } from './idGenerator'
import { extractSafeProofDataUrl, formatPgDate, getWibDateISO } from '../utils/safe'

const DEPOSIT_LOCK_KEY = 400104

// ---- KAS MASUK ----

export async function handleGetKasMasuk(params: Record<string, string> = {}) {
  const id_order = params.id_order && params.id_order !== 'undefined' ? params.id_order.trim() : ''
  const status = params.status && params.status !== 'all' ? params.status.trim() : ''

  let query = sql`SELECT * FROM kas_masuk`
  if (id_order && status) {
    query = sql`SELECT * FROM kas_masuk WHERE id_order = ${id_order} AND status_verifikasi = ${status} ORDER BY tanggal DESC, id_kas_masuk DESC;`
  } else if (id_order) {
    query = sql`SELECT * FROM kas_masuk WHERE id_order = ${id_order} ORDER BY tanggal DESC, id_kas_masuk DESC;`
  } else if (status) {
    query = sql`SELECT * FROM kas_masuk WHERE status_verifikasi = ${status} ORDER BY tanggal DESC, id_kas_masuk DESC;`
  } else {
    query = sql`SELECT * FROM kas_masuk ORDER BY tanggal DESC, id_kas_masuk DESC;`
  }

  const rows = await query
  const data = rows.map((k: any) => ({
    ...k,
    nominal: Number(k.nominal) || 0,
    tanggal: formatPgDate(k.tanggal),
  }))

  return { success: true, data }
}

export async function handleCreateKasMasuk(body: any) {
  const nominal = Number(body.nominal)
  if (!Number.isFinite(nominal) || nominal <= 0) {
    return { success: false, error: 'Nominal kas masuk harus lebih besar dari 0' }
  }

  return await sql.begin(async (tx) => {
    let nama_penerbit = body.nama_penerbit ? String(body.nama_penerbit).trim() : ''
    const targetOrderId = body.id_order && String(body.id_order).trim() ? String(body.id_order).trim() : null

    // Validasi eksistensi order bila id_order disertakan
    if (targetOrderId) {
      const [ord] = await tx`SELECT id_order, nama_penerbit FROM orders WHERE id_order = ${targetOrderId} LIMIT 1;`
      if (!ord) {
        return { success: false, error: `Order tujuan '${targetOrderId}' tidak ditemukan` }
      }
      if (!nama_penerbit) nama_penerbit = String(ord.nama_penerbit || '').trim()
    }

    const metode = body.metode || 'BANK'
    if (metode === 'SALDO_DEPOSIT') {
      if (!nama_penerbit) {
        return { success: false, error: 'Nama penerbit wajib tersedia untuk pembayaran via Saldo Deposit' }
      }
      try {
        await tx`SELECT pg_advisory_xact_lock(${DEPOSIT_LOCK_KEY});`
      } catch {}
      const pubKey = nama_penerbit.toLowerCase()
      const [balRow] = await tx`
        SELECT
          COALESCE(SUM(CASE WHEN jenis_pembayaran = 'DEPOSIT' AND status_verifikasi = 'VERIFIED' THEN nominal ELSE 0 END), 0) AS total_deposit,
          COALESCE(SUM(CASE WHEN metode = 'SALDO_DEPOSIT' AND status_verifikasi = 'VERIFIED' THEN nominal ELSE 0 END), 0) AS total_terpakai
        FROM kas_masuk
        WHERE LOWER(TRIM(COALESCE(nama_penerbit, ''))) = ${pubKey};
      `
      const availableBalance = Math.max(0, (Number(balRow?.total_deposit) || 0) - (Number(balRow?.total_terpakai) || 0))
      if (nominal > availableBalance) {
        return {
          success: false,
          error: `Saldo deposit penerbit '${nama_penerbit}' tidak mencukupi (tersedia Rp ${availableBalance.toLocaleString('id-ID')})`,
        }
      }
    }

    const id_kas_masuk = await generateId('KM', tx)
    const tanggal = body.tanggal
      ? String(body.tanggal).trim().substring(0, 10)
      : getWibDateISO()

    const status_verifikasi = body.status_verifikasi || (body.diinput_oleh === 'OWNER' ? 'VERIFIED' : 'PENDING')
    const proofDataUrl = extractSafeProofDataUrl(body.foto_base64)
    const linkBukti = (body.link_bukti && String(body.link_bukti).trim()) || proofDataUrl || ''

    await tx`
      INSERT INTO kas_masuk (
        id_kas_masuk, tanggal, id_order, nama_penerbit, jenis_pembayaran,
        nominal, metode, diinput_oleh, status_verifikasi, file_id_bukti, link_bukti, keterangan
      ) VALUES (
        ${id_kas_masuk}, ${tanggal}, ${targetOrderId}, ${nama_penerbit},
        ${body.jenis_pembayaran || 'DP'}, ${nominal}, ${metode},
        ${body.diinput_oleh || 'KASIR'}, ${status_verifikasi}, ${body.file_id_bukti || ''},
        ${linkBukti}, ${body.keterangan || ''}
      );
    `

    return { success: true, data: { id_kas_masuk } }
  })
}

export async function handleVerifyKasMasuk(body: any) {
  const { id_kas_masuk } = body
  if (!id_kas_masuk) return { success: false, error: 'id_kas_masuk wajib diisi' }

  const updated = await sql`
    UPDATE kas_masuk
    SET status_verifikasi = 'VERIFIED',
        updated_at = NOW()
    WHERE id_kas_masuk = ${id_kas_masuk}
    RETURNING id_kas_masuk;
  `
  if (updated.length === 0) {
    return { success: false, error: `Kas masuk '${id_kas_masuk}' tidak ditemukan` }
  }
  return { success: true, data: { id_kas_masuk } }
}

export async function handleRejectKasMasuk(body: any) {
  const { id_kas_masuk, alasan, rejected_by } = body
  if (!id_kas_masuk) return { success: false, error: 'id_kas_masuk wajib diisi' }

  const note = alasan && String(alasan).trim() ? String(alasan).trim() : 'Mutasi tidak ada'
  const actor = rejected_by ? ` (oleh ${rejected_by})` : ''
  const rejectTag = `[GAGAL VERIFIKASI: ${note}${actor}]`

  const updated = await sql`
    UPDATE kas_masuk
    SET status_verifikasi = 'BATAL',
        keterangan = CASE
          WHEN keterangan IS NULL OR TRIM(keterangan) = '' THEN ${rejectTag}
          ELSE keterangan || ' | ' || ${rejectTag}
        END,
        updated_at = NOW()
    WHERE id_kas_masuk = ${id_kas_masuk}
    RETURNING id_kas_masuk;
  `
  if (updated.length === 0) {
    return { success: false, error: `Kas masuk '${id_kas_masuk}' tidak ditemukan` }
  }
  return { success: true, message: 'Verifikasi kas masuk ditolak', data: { id_kas_masuk } }
}

export async function handleUpdateKasMasuk(body: any) {
  const { id_kas_masuk } = body
  if (!id_kas_masuk) return { success: false, error: 'id_kas_masuk wajib diisi' }

  let nominalVal: number | null = null
  if (body.nominal !== undefined && body.nominal !== null) {
    nominalVal = Number(body.nominal)
    if (!Number.isFinite(nominalVal) || nominalVal <= 0) {
      return { success: false, error: 'Nominal kas masuk harus lebih besar dari 0' }
    }
  }

  // Validasi order tujuan jika id_order diperbarui dan tidak kosong
  if (body.id_order !== undefined && body.id_order !== null && String(body.id_order).trim() !== '') {
    const targetOrderId = String(body.id_order).trim()
    const exists = await sql`SELECT 1 FROM orders WHERE id_order = ${targetOrderId} LIMIT 1;`
    if (!exists.length) {
      return { success: false, error: `Order tujuan '${targetOrderId}' tidak ditemukan` }
    }
  }

  const updated = await sql`
    UPDATE kas_masuk SET
      tanggal = COALESCE(${body.tanggal ? String(body.tanggal).substring(0, 10) : null}, tanggal),
      nominal = COALESCE(${nominalVal}, nominal),
      metode = COALESCE(${body.metode ?? null}, metode),
      keterangan = COALESCE(${body.keterangan ?? null}, keterangan),
      nama_penerbit = COALESCE(${body.nama_penerbit ?? null}, nama_penerbit),
      id_order = ${body.id_order !== undefined ? (body.id_order && String(body.id_order).trim() ? String(body.id_order).trim() : null) : sql`id_order`},
      jenis_pembayaran = COALESCE(${body.jenis_pembayaran ?? null}, jenis_pembayaran),
      status_verifikasi = COALESCE(${body.status_verifikasi ?? null}, status_verifikasi),
      updated_at = NOW()
    WHERE id_kas_masuk = ${id_kas_masuk}
    RETURNING id_kas_masuk;
  `
  if (updated.length === 0) {
    return { success: false, error: `Kas masuk '${id_kas_masuk}' tidak ditemukan` }
  }
  return { success: true, message: 'Kas masuk berhasil diperbarui' }
}

export async function handleDeleteKasMasuk(body: any) {
  const { id_kas_masuk } = body
  if (!id_kas_masuk) return { success: false, error: 'id_kas_masuk wajib diisi' }

  const updated = await sql`
    UPDATE kas_masuk
    SET status_verifikasi = 'BATAL', updated_at = NOW()
    WHERE id_kas_masuk = ${id_kas_masuk}
    RETURNING id_kas_masuk;
  `
  if (updated.length === 0) {
    return { success: false, error: `Kas masuk '${id_kas_masuk}' tidak ditemukan` }
  }
  return { success: true, message: 'Kas masuk berhasil dibatalkan' }
}

// ---- KAS KELUAR ----

export async function handleGetKasKeluar() {
  const rows = await sql`SELECT * FROM kas_keluar ORDER BY tanggal DESC, id_kas_keluar DESC;`
  const data = rows.map((k: any) => ({
    ...k,
    nominal: Number(k.nominal) || 0,
    tanggal: formatPgDate(k.tanggal),
  }))
  return { success: true, data }
}

export async function handleCreateKasKeluar(body: any) {
  const nominal = Number(body.nominal)
  if (!Number.isFinite(nominal) || nominal <= 0) {
    return { success: false, error: 'Nominal kas keluar harus lebih besar dari 0' }
  }

  return await sql.begin(async (tx) => {
    const id_kas_keluar = await generateId('KK', tx)
    const tanggal = body.tanggal
      ? String(body.tanggal).trim().substring(0, 10)
      : getWibDateISO()

    const proofDataUrl = extractSafeProofDataUrl(body.foto_base64)
    const linkNota = (body.link_nota && String(body.link_nota).trim()) || proofDataUrl || ''

    await tx`
      INSERT INTO kas_keluar (
        id_kas_keluar, tanggal, kategori, rincian, nominal, sumber_kas,
        diinput_oleh, file_id_nota, link_nota
      ) VALUES (
        ${id_kas_keluar}, ${tanggal}, ${body.kategori || 'OPERASIONAL'}, ${body.rincian || ''},
        ${nominal}, ${body.sumber_kas || 'BANK'}, ${body.diinput_oleh || 'KASIR'},
        ${body.file_id_nota || ''}, ${linkNota}
      );
    `
    return { success: true, data: { id_kas_keluar } }
  })
}

export async function handleUpdateKasKeluar(body: any) {
  const { id_kas_keluar } = body
  if (!id_kas_keluar) return { success: false, error: 'id_kas_keluar wajib diisi' }

  let nominalVal: number | null = null
  if (body.nominal !== undefined && body.nominal !== null) {
    nominalVal = Number(body.nominal)
    if (!Number.isFinite(nominalVal) || nominalVal <= 0) {
      return { success: false, error: 'Nominal kas keluar harus lebih besar dari 0' }
    }
  }

  const updated = await sql`
    UPDATE kas_keluar SET
      tanggal = COALESCE(${body.tanggal ? String(body.tanggal).substring(0, 10) : null}, tanggal),
      kategori = COALESCE(${body.kategori ?? null}, kategori),
      rincian = COALESCE(${body.rincian ?? null}, rincian),
      nominal = COALESCE(${nominalVal}, nominal),
      sumber_kas = COALESCE(${body.sumber_kas ?? null}, sumber_kas),
      updated_at = NOW()
    WHERE id_kas_keluar = ${id_kas_keluar}
    RETURNING id_kas_keluar;
  `
  if (updated.length === 0) {
    return { success: false, error: `Kas keluar '${id_kas_keluar}' tidak ditemukan` }
  }
  return { success: true, message: 'Kas keluar berhasil diperbarui' }
}

export async function handleDeleteKasKeluar(body: any) {
  const { id_kas_keluar } = body
  if (!id_kas_keluar) return { success: false, error: 'id_kas_keluar wajib diisi' }
  const deleted = await sql`DELETE FROM kas_keluar WHERE id_kas_keluar = ${id_kas_keluar} RETURNING id_kas_keluar;`
  if (deleted.length === 0) {
    return { success: false, error: `Kas keluar '${id_kas_keluar}' tidak ditemukan` }
  }
  return { success: true, message: 'Kas keluar berhasil dihapus' }
}

// ---- ATOMIC ORDER REFUND / CONVERT TO DEPOSIT ----

export async function handleProcessOrderRefund(body: any) {
  const mode = body.mode === 'DEPOSIT' ? 'DEPOSIT' : 'REFUND'
  const id_order = body.id_order ? String(body.id_order).trim() : ''
  if (!id_order) return { success: false, error: 'id_order wajib diisi' }

  const tanggal = body.tanggal ? String(body.tanggal).trim().substring(0, 10) : getWibDateISO()
  const actor = body.diinput_oleh || 'OWNER'

  return await sql.begin(async (tx) => {
    const [ord] = await tx`SELECT id_order, nama_penerbit, total_harga, status_order FROM orders WHERE id_order = ${id_order} LIMIT 1;`
    if (!ord) {
      return { success: false, error: `Order ${id_order} tidak ditemukan` }
    }

    const activePayments = await tx`
      SELECT id_kas_masuk, nominal, metode, keterangan, jenis_pembayaran, status_verifikasi, nama_penerbit
      FROM kas_masuk
      WHERE id_order = ${id_order}
        AND COALESCE(status_verifikasi, 'PENDING') != 'BATAL'
        AND jenis_pembayaran != 'DEPOSIT'
      ORDER BY tanggal ASC, id_kas_masuk ASC;
    `

    const totalMasuk = activePayments.reduce((s: number, p: any) => s + (Number(p.nominal) || 0), 0)
    const isOrderBatal = ord.status_order === 'BATAL'
    const maxRefundable = isOrderBatal ? totalMasuk : Math.max(0, totalMasuk - (Number(ord.total_harga) || 0))

    if (maxRefundable <= 0 || activePayments.length === 0) {
      return { success: false, error: 'Tidak ada dana aktif yang dapat direfund atau dialihkan' }
    }

    if (mode === 'REFUND') {
      const refundNominal = Number(body.nominal)
      if (!Number.isFinite(refundNominal) || refundNominal <= 0) {
        return { success: false, error: 'Nominal refund harus lebih besar dari 0' }
      }
      if (refundNominal > maxRefundable) {
        return {
          success: false,
          error: `Nominal refund (Rp ${refundNominal.toLocaleString('id-ID')}) melebihi dana yang dapat dikembalikan (Rp ${maxRefundable.toLocaleString('id-ID')})`,
        }
      }

      const id_kas_keluar = await generateId('KK', tx)
      const rincian = (body.rincian && String(body.rincian).trim()) ||
        (isOrderBatal
          ? `Refund pembatalan order ${id_order} (${ord.nama_penerbit})`
          : `Refund kelebihan bayar order ${id_order} (${ord.nama_penerbit})`)
      const linkNota = extractSafeProofDataUrl(body.foto_base64)

      await tx`
        INSERT INTO kas_keluar (
          id_kas_keluar, tanggal, kategori, rincian, nominal, sumber_kas,
          diinput_oleh, file_id_nota, link_nota
        ) VALUES (
          ${id_kas_keluar}, ${tanggal}, 'REFUND', ${rincian},
          ${refundNominal}, ${body.sumber_kas || 'BANK'}, ${actor}, '', ${linkNota}
        );
      `

      if (isOrderBatal && refundNominal >= maxRefundable) {
        for (const payment of activePayments) {
          await tx`
            UPDATE kas_masuk
            SET status_verifikasi = 'BATAL',
                keterangan = CASE
                  WHEN keterangan IS NULL OR TRIM(keterangan) = '' THEN ${`[Direfund penuh via ${id_kas_keluar}]`}
                  ELSE keterangan || ' | ' || ${`[Direfund penuh via ${id_kas_keluar}]`}
                END,
                updated_at = NOW()
            WHERE id_kas_masuk = ${payment.id_kas_masuk};
          `
        }
      } else {
        let remaining = refundNominal
        for (const payment of activePayments) {
          if (remaining <= 0) break
          const oldNom = Number(payment.nominal) || 0
          if (oldNom <= 0) continue
          const deduct = Math.min(oldNom, remaining)
          const newNom = oldNom - deduct
          const tag = `[Disesuaikan dari Rp ${oldNom.toLocaleString('id-ID')}, direfund Rp ${deduct.toLocaleString('id-ID')}]`
          if (newNom <= 0) {
            await tx`
              UPDATE kas_masuk
              SET nominal = 0,
                  status_verifikasi = 'BATAL',
                  keterangan = CASE
                    WHEN keterangan IS NULL OR TRIM(keterangan) = '' THEN ${tag}
                    ELSE keterangan || ' | ' || ${tag}
                  END,
                  updated_at = NOW()
              WHERE id_kas_masuk = ${payment.id_kas_masuk};
            `
          } else {
            await tx`
              UPDATE kas_masuk
              SET nominal = ${newNom},
                  keterangan = CASE
                    WHEN keterangan IS NULL OR TRIM(keterangan) = '' THEN ${tag}
                    ELSE keterangan || ' | ' || ${tag}
                  END,
                  updated_at = NOW()
              WHERE id_kas_masuk = ${payment.id_kas_masuk};
            `
          }
          remaining -= deduct
        }
      }

      return { success: true, data: { id_kas_keluar, nominal: refundNominal } }
    } else {
      const publisherName = (body.nama_penerbit && String(body.nama_penerbit).trim()) || String(ord.nama_penerbit || '').trim()
      if (!publisherName) {
        return { success: false, error: 'Nama penerbit wajib diisi untuk saldo deposit' }
      }

      if (isOrderBatal) {
        for (const payment of activePayments) {
          const note = `Saldo deposit dialihkan dari pembatalan order ${id_order}. ${payment.keterangan || ''}`.trim()
          await tx`
            UPDATE kas_masuk
            SET id_order = NULL,
                nama_penerbit = ${publisherName},
                jenis_pembayaran = 'DEPOSIT',
                status_verifikasi = 'VERIFIED',
                keterangan = ${note},
                updated_at = NOW()
            WHERE id_kas_masuk = ${payment.id_kas_masuk};
          `
        }
        return { success: true, data: { nominal: maxRefundable } }
      } else {
        const depositNominal = maxRefundable
        let remaining = depositNominal
        for (const payment of activePayments) {
          if (remaining <= 0) break
          const oldNom = Number(payment.nominal) || 0
          if (oldNom <= 0) continue
          const deduct = Math.min(oldNom, remaining)
          const newNom = oldNom - deduct
          const tag = `[Disesuaikan dari Rp ${oldNom.toLocaleString('id-ID')}, dialihkan ke deposit Rp ${deduct.toLocaleString('id-ID')}]`
          if (newNom <= 0) {
            await tx`
              UPDATE kas_masuk
              SET nominal = 0,
                  status_verifikasi = 'BATAL',
                  keterangan = CASE
                    WHEN keterangan IS NULL OR TRIM(keterangan) = '' THEN ${tag}
                    ELSE keterangan || ' | ' || ${tag}
                  END,
                  updated_at = NOW()
              WHERE id_kas_masuk = ${payment.id_kas_masuk};
            `
          } else {
            await tx`
              UPDATE kas_masuk
              SET nominal = ${newNom},
                  keterangan = CASE
                    WHEN keterangan IS NULL OR TRIM(keterangan) = '' THEN ${tag}
                    ELSE keterangan || ' | ' || ${tag}
                  END,
                  updated_at = NOW()
              WHERE id_kas_masuk = ${payment.id_kas_masuk};
            `
          }
          remaining -= deduct
        }

        const id_kas_masuk = await generateId('KM', tx)
        const metodeSumber = body.sumber_kas || activePayments[0]?.metode || 'BANK'
        await tx`
          INSERT INTO kas_masuk (
            id_kas_masuk, tanggal, id_order, nama_penerbit, jenis_pembayaran,
            nominal, metode, diinput_oleh, status_verifikasi, file_id_bukti, link_bukti, keterangan
          ) VALUES (
            ${id_kas_masuk}, ${tanggal}, NULL, ${publisherName},
            'DEPOSIT', ${depositNominal}, ${metodeSumber},
            ${actor}, 'VERIFIED', '', '', ${`Saldo deposit dari kelebihan bayar order ${id_order}`}
          );
        `
        return { success: true, data: { id_kas_masuk, nominal: depositNominal } }
      }
    }
  })
}
