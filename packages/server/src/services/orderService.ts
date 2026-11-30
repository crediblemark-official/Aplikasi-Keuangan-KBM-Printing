import { sql } from '../db'
import { generateId } from './idGenerator'
import { formatPgDate, getWibDateISO, getWibPeriodYYYYMM, safeJsonArray } from '../utils/safe'

function formatKertasLabel(k: string | undefined | null): string {
  if (!k) return '-'
  const map: Record<string, string> = {
    BP_57: 'Bookpaper 57g',
    BP_72: 'Bookpaper 72g',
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
  return map[k] || k
}

function formatFinishingLabel(finishing: any): string {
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
    BINDING_POTONG: 'Binding + Potong',
    LAMINASI_DOFF: 'Laminasi Doff',
    LAMINASI_GLOSSY: 'Laminasi Glossy',
    SHRINK_WRAP: 'Shrink Wrap',
    SPIRAL: 'Spiral',
    JILID_LEM: 'Jilid Lem Panas',
  }
  return arr.map((f) => map[f] ?? f).join(', ') || '-'
}

function formatPackingLabel(tipe: string | null | undefined, qty?: number | string | null, biaya?: number | string | null): string {
  if (!tipe) return 'Tanpa Dus'
  const tipeStr = tipe === 'DUS_BESAR' ? 'Dus Besar' : tipe === 'DUS_KECIL' ? 'Dus Kecil' : tipe
  const qtyStr = qty ? `${qty}x ` : ''
  const biayaStr = biaya && Number(biaya) > 0 ? ` (Rp ${Number(biaya).toLocaleString('id-ID')})` : ''
  return `${qtyStr}${tipeStr}${biayaStr}`
}

export async function handleGetOrders(params: Record<string, string> = {}) {
  const status = params.status && params.status !== 'all' ? params.status.trim() : ''
  const search = params.search ? params.search.trim().toLowerCase() : ''
  const id_order = params.id_order ? params.id_order.trim() : ''

  let query = sql`SELECT * FROM orders`

  if (id_order) {
    query = sql`SELECT * FROM orders WHERE id_order = ${id_order} LIMIT 1;`
  } else if (status && search) {
    const searchPattern = `%${search}%`
    query = sql`SELECT * FROM orders WHERE status_order = ${status} AND (LOWER(nama_penerbit) LIKE ${searchPattern} OR LOWER(judul_penulis) LIKE ${searchPattern} OR LOWER(id_order) LIKE ${searchPattern}) ORDER BY tanggal DESC, id_order DESC;`
  } else if (status) {
    query = sql`SELECT * FROM orders WHERE status_order = ${status} ORDER BY tanggal DESC, id_order DESC;`
  } else if (search) {
    const searchPattern = `%${search}%`
    query = sql`SELECT * FROM orders WHERE (LOWER(nama_penerbit) LIKE ${searchPattern} OR LOWER(judul_penulis) LIKE ${searchPattern} OR LOWER(id_order) LIKE ${searchPattern}) ORDER BY tanggal DESC, id_order DESC;`
  } else {
    query = sql`SELECT * FROM orders ORDER BY tanggal DESC, id_order DESC;`
  }

  const rows = await query
  const data = rows.map((o: any) => {
    let rincian: any[] = safeJsonArray(o.penanganan_rincian)
    if (rincian.length === 0 && (Number(o.biaya_penanganan) > 0 || o.penanganan_nama)) {
      rincian = [{
        nama: o.penanganan_nama || 'Penanganan',
        qty: Number(o.penanganan_qty) || 1,
        harga: Number(o.penanganan_harga) || Number(o.biaya_penanganan) || 0,
        total: Number(o.biaya_penanganan) || 0,
      }]
    }

    return {
      ...o,
      jml_pcs: Number(o.jml_pcs) || 0,
      cetak_bw: Number(o.cetak_bw) || 0,
      cetak_fc: Number(o.cetak_fc) || 0,
      packing_dus_qty: Number(o.packing_dus_qty) || 0,
      biaya_packing: Number(o.biaya_packing) || 0,
      penanganan_nama: o.penanganan_nama || '',
      penanganan_qty: Number(o.penanganan_qty) || 0,
      penanganan_harga: Number(o.penanganan_harga) || 0,
      biaya_penanganan: Number(o.biaya_penanganan) || 0,
      penanganan_rincian: rincian,
      total_harga: Number(o.total_harga) || 0,
      tanggal: formatPgDate(o.tanggal),
      finishing: safeJsonArray(o.finishing),
    }
  })

  return { success: true, data }
}

export async function handleCreateOrder(body: any) {
  const order = body.order || body
  const tanggal = (order.tanggal && String(order.tanggal).trim())
    ? String(order.tanggal).trim().substring(0, 10)
    : getWibDateISO()

  const combinedJudulPenulis = order.judul_penulis || (order.nama_penulis ? `${order.judul_buku} / ${order.nama_penulis}` : order.judul_buku || '')
  const finishingJson = JSON.stringify(Array.isArray(order.finishing) ? order.finishing : [])

  let penangananRincian: any[] = []
  if (Array.isArray(order.penanganan_rincian) && order.penanganan_rincian.length > 0) {
    penangananRincian = order.penanganan_rincian.map((item: any) => ({
      id: item.id || undefined,
      nama: item.nama ? String(item.nama).trim() : '',
      qty: Math.max(0, Number(item.qty) || 0),
      harga: Math.max(0, Number(item.harga) || 0),
      total: item.total !== undefined ? Number(item.total) : (Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.harga) || 0)),
    })).filter((item: any) => item.nama || item.qty > 0 || item.harga > 0)
  }

  const penangananNama = penangananRincian.length > 0
    ? penangananRincian.map(it => it.nama).filter(Boolean).join(', ')
    : (order.penanganan_nama ? String(order.penanganan_nama).trim() : '')

  const penangananQty = penangananRincian.length === 1 ? penangananRincian[0].qty : (Number(order.penanganan_qty) || 0)
  const penangananHarga = penangananRincian.length === 1 ? penangananRincian[0].harga : (Number(order.penanganan_harga) || 0)

  const calculatedBiayaPenanganan = penangananRincian.length > 0
    ? penangananRincian.reduce((sum: number, it: any) => sum + (it.total || 0), 0)
    : (Number(order.biaya_penanganan) || (penangananQty * penangananHarga))

  const biayaPenanganan = (order.biaya_penanganan !== undefined && Number(order.biaya_penanganan) > 0 && penangananRincian.length === 0)
    ? Number(order.biaya_penanganan)
    : calculatedBiayaPenanganan

  if (penangananRincian.length === 0 && (biayaPenanganan > 0 || penangananNama)) {
    penangananRincian = [{
      nama: penangananNama || 'Penanganan',
      qty: penangananQty || 1,
      harga: penangananHarga || biayaPenanganan,
      total: biayaPenanganan,
    }]
  }
  const penangananRincianJson = JSON.stringify(penangananRincian)

  return await sql.begin(async (tx) => {
    const id_order = await generateId('ORD', tx)

    await tx`
      INSERT INTO orders (
        id_order, tanggal, nama_penerbit, judul_penulis, judul_buku, nama_penulis,
        jml_pcs, ukuran, ukuran_custom, kertas, kertas_bw, kertas_fc,
        cetak_bw, cetak_fc, finishing, packing_dus_tipe, packing_dus_qty,
        biaya_packing, penanganan_nama, penanganan_qty, penanganan_harga, biaya_penanganan,
        penanganan_rincian,
        total_harga, status_order, catatan, alamat_penerbit, kontak_penerbit, link_bukti, skema_harga
      ) VALUES (
        ${id_order}, ${tanggal}, ${order.nama_penerbit || ''}, ${combinedJudulPenulis},
        ${order.judul_buku || ''}, ${order.nama_penulis || ''}, ${Number(order.jml_pcs) || 0},
        ${order.ukuran || ''}, ${order.ukuran_custom || ''}, ${order.kertas || ''},
        ${order.kertas_bw || ''}, ${order.kertas_fc || ''}, ${Number(order.cetak_bw) || 0},
        ${Number(order.cetak_fc) || 0}, ${finishingJson}::jsonb, ${order.packing_dus_tipe || ''},
        ${Number(order.packing_dus_qty) || 0}, ${Number(order.biaya_packing) || 0},
        ${penangananNama}, ${penangananQty}, ${penangananHarga}, ${biayaPenanganan},
        ${penangananRincianJson}::jsonb,
        ${Number(order.total_harga) || 0}, ${'PROSES'}, ${order.catatan || ''},
        ${order.alamat_penerbit || ''}, ${order.kontak_penerbit || ''}, ${order.link_bukti || ''},
        ${order.skema_harga || 'NORMAL'}
      );
    `

    if (order.nama_penerbit && order.nama_penerbit.trim()) {
      await tx`
        INSERT INTO clients (nama_penerbit, kontak, alamat)
        VALUES (${order.nama_penerbit.trim()}, ${order.kontak_penerbit || ''}, ${order.alamat_penerbit || ''})
        ON CONFLICT (nama_penerbit) DO UPDATE
        SET kontak = COALESCE(NULLIF(EXCLUDED.kontak, ''), clients.kontak),
            alamat = COALESCE(NULLIF(EXCLUDED.alamat, ''), clients.alamat),
            updated_at = NOW();
      `
    }

    // Insert initial order log with full specifications
    const actor = body.actor || body.diinput_oleh || 'Tim Operasional'
    const totalFmt = (Number(order.total_harga) || 0).toLocaleString('id-ID')
    const penangananSummary = penangananRincian.length > 0
      ? `Penanganan: ` + penangananRincian.map(it => `${it.nama || 'Biaya'}: ${it.qty}x @Rp ${(it.harga || 0).toLocaleString('id-ID')} = Rp ${(it.total || 0).toLocaleString('id-ID')}`).join('; ') + ` (Total Rp ${biayaPenanganan.toLocaleString('id-ID')})`
      : (biayaPenanganan > 0 ? `Penanganan: ${penangananNama || 'Biaya Lain'} (${penangananQty}x @Rp ${penangananHarga.toLocaleString('id-ID')} = Rp ${biayaPenanganan.toLocaleString('id-ID')})` : '')

    const specSummary = [
      `Oplah: ${Number(order.jml_pcs) || 0} pcs`,
      `Ukuran: ${order.ukuran_custom || order.ukuran || 'A5'}`,
      `Kertas: ${formatKertasLabel(order.kertas)}`,
      `BW: ${Number(order.cetak_bw) || 0} hal`,
      `FC: ${Number(order.cetak_fc) || 0} hal`,
      `Finishing: ${formatFinishingLabel(order.finishing)}`,
      order.packing_dus_tipe ? `Packing: ${formatPackingLabel(order.packing_dus_tipe, order.packing_dus_qty, order.biaya_packing)}` : '',
      penangananSummary,
      `Skema: ${order.skema_harga || 'NORMAL'}`,
      `Nilai: Rp ${totalFmt}`,
    ].filter(Boolean).join(' • ')

    await tx`
      INSERT INTO order_logs (id_order, action, actor, keterangan, changes)
      VALUES (
        ${id_order}, 'CREATE', ${actor},
        ${`Pesanan dibuat (${specSummary})`},
        '[]'::jsonb
      );
    `

    const parts = id_order.split('-')
    const yyyymm = parts[1] || getWibPeriodYYYYMM()
    const seq = parts[2] || '001'
    const nomor_invoice = `INV-${yyyymm}-${seq}`

    return { success: true, data: { id_order, nomor_invoice } }
  })
}

export async function handleGetOrderLogs(params: Record<string, string> = {}) {
  const id_order = params.id_order ? params.id_order.trim() : ''
  if (!id_order) {
    return { success: false, error: 'id_order wajib diisi' }
  }

  const rows = await sql`
    SELECT id, id_order, action, actor, keterangan, changes, created_at
    FROM order_logs
    WHERE id_order = ${id_order}
    ORDER BY created_at DESC, id DESC;
  `

  const data = rows.map((r: any) => ({
    ...r,
    changes: safeJsonArray(r.changes),
    created_at: typeof r.created_at === 'string' ? r.created_at : new Date(r.created_at).toISOString(),
  }))

  return { success: true, data }
}

export async function handleUpdateOrder(body: any) {
  const order = body.order || body
  const id_order = order.id_order
  if (!id_order) return { success: false, error: 'id_order wajib diisi' }
  const actor = body.actor || body.diubah_oleh || body.diinput_oleh || 'Tim Operasional'

  return await sql.begin(async (tx) => {
    const existingRows = await tx`SELECT * FROM orders WHERE id_order = ${id_order} LIMIT 1;`
    if (existingRows.length === 0) {
      return { success: false, error: `Order ${id_order} tidak ditemukan` }
    }
    const oldOrder = existingRows[0]

    const combinedJudulPenulis =
      order.judul_penulis !== undefined && order.judul_penulis !== null
        ? String(order.judul_penulis)
        : order.judul_buku !== undefined && order.judul_buku !== null
          ? (order.nama_penulis ? `${order.judul_buku} / ${order.nama_penulis}` : String(order.judul_buku))
          : (oldOrder.judul_penulis || '')

    let judulBukuPatch = order.judul_buku ?? null
    let namaPenulisPatch = order.nama_penulis ?? null
    if (order.judul_penulis !== undefined && order.judul_buku === undefined) {
      const jpParts = String(order.judul_penulis).split(' / ')
      judulBukuPatch = jpParts[0]?.trim() || null
      if (order.nama_penulis === undefined && jpParts.length > 1) {
        namaPenulisPatch = jpParts.slice(1).join(' / ').trim() || null
      }
    }

    const hasFinishingField = order.finishing !== undefined && order.finishing !== null
    const nextFinishingArr = hasFinishingField
      ? (Array.isArray(order.finishing) ? order.finishing : safeJsonArray(order.finishing))
      : null
    const finishingJson: string | null = nextFinishingArr !== null ? JSON.stringify(nextFinishingArr) : null

    let penangananRincianJson: string | null = null
    let penangananNama = order.penanganan_nama !== undefined ? order.penanganan_nama : null
    let penangananQty = order.penanganan_qty !== undefined && order.penanganan_qty !== null ? Number(order.penanganan_qty) : null
    let penangananHarga = order.penanganan_harga !== undefined && order.penanganan_harga !== null ? Number(order.penanganan_harga) : null
    let biayaPenanganan = order.biaya_penanganan !== undefined && order.biaya_penanganan !== null ? Number(order.biaya_penanganan) : null

    if (Array.isArray(order.penanganan_rincian)) {
      const rincianClean = order.penanganan_rincian.map((item: any) => ({
        id: item.id || undefined,
        nama: item.nama ? String(item.nama).trim() : '',
        qty: Math.max(0, Number(item.qty) || 0),
        harga: Math.max(0, Number(item.harga) || 0),
        total: item.total !== undefined ? Number(item.total) : (Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.harga) || 0)),
      })).filter((item: any) => item.nama || item.qty > 0 || item.harga > 0)

      penangananRincianJson = JSON.stringify(rincianClean)
      biayaPenanganan = rincianClean.reduce((sum: number, it: any) => sum + (it.total || 0), 0)
      penangananNama = rincianClean.map((it: any) => it.nama).filter(Boolean).join(', ')
      penangananQty = rincianClean.length === 1 ? rincianClean[0].qty : 0
      penangananHarga = rincianClean.length === 1 ? rincianClean[0].harga : 0
    }

    await tx`
      UPDATE orders SET
        nama_penerbit = COALESCE(${order.nama_penerbit ?? null}, nama_penerbit),
        judul_penulis = ${combinedJudulPenulis},
        judul_buku = COALESCE(${judulBukuPatch}, judul_buku),
        nama_penulis = COALESCE(${namaPenulisPatch}, nama_penulis),
        jml_pcs = COALESCE(${order.jml_pcs !== undefined && order.jml_pcs !== null ? Number(order.jml_pcs) : null}, jml_pcs),
        ukuran = COALESCE(${order.ukuran ?? null}, ukuran),
        ukuran_custom = COALESCE(${order.ukuran_custom ?? null}, ukuran_custom),
        kertas = COALESCE(${order.kertas ?? null}, kertas),
        kertas_bw = COALESCE(${order.kertas_bw ?? null}, kertas_bw),
        kertas_fc = COALESCE(${order.kertas_fc ?? null}, kertas_fc),
        cetak_bw = COALESCE(${order.cetak_bw !== undefined && order.cetak_bw !== null ? Number(order.cetak_bw) : null}, cetak_bw),
        cetak_fc = COALESCE(${order.cetak_fc !== undefined && order.cetak_fc !== null ? Number(order.cetak_fc) : null}, cetak_fc),
        finishing = COALESCE(${finishingJson}::jsonb, finishing),
        packing_dus_tipe = COALESCE(${order.packing_dus_tipe ?? null}, packing_dus_tipe),
        packing_dus_qty = COALESCE(${order.packing_dus_qty !== undefined && order.packing_dus_qty !== null ? Number(order.packing_dus_qty) : null}, packing_dus_qty),
        biaya_packing = COALESCE(${order.biaya_packing !== undefined && order.biaya_packing !== null ? Number(order.biaya_packing) : null}, biaya_packing),
        penanganan_nama = COALESCE(${penangananNama}, penanganan_nama),
        penanganan_qty = COALESCE(${penangananQty}, penanganan_qty),
        penanganan_harga = COALESCE(${penangananHarga}, penanganan_harga),
        biaya_penanganan = COALESCE(${biayaPenanganan}, biaya_penanganan),
        penanganan_rincian = COALESCE(${penangananRincianJson}::jsonb, penanganan_rincian),
        total_harga = COALESCE(${order.total_harga !== undefined && order.total_harga !== null ? Number(order.total_harga) : null}, total_harga),
        skema_harga = COALESCE(${order.skema_harga ?? null}, skema_harga),
        status_order = COALESCE(${order.status_order ?? null}, status_order),
        catatan = COALESCE(${order.catatan ?? null}, catatan),
        alamat_penerbit = COALESCE(${order.alamat_penerbit ?? null}, alamat_penerbit),
        kontak_penerbit = COALESCE(${order.kontak_penerbit ?? null}, kontak_penerbit),
        link_bukti = COALESCE(${order.link_bukti ?? null}, link_bukti),
        updated_at = NOW()
      WHERE id_order = ${id_order};
    `

    // Hitung perubahan spesifikasi teknis & harga yang mempengaruhi kalkulasi
    const changes: Array<{ field: string; field_label: string; old_val: string; new_val: string }> = []

    const oldTotal = Number(oldOrder.total_harga) || 0
    const newTotal = order.total_harga !== undefined && order.total_harga !== null ? Number(order.total_harga) : oldTotal
    if (oldTotal !== newTotal) {
      changes.push({
        field: 'total_harga',
        field_label: 'Total Nilai Order',
        old_val: `Rp ${oldTotal.toLocaleString('id-ID')}`,
        new_val: `Rp ${newTotal.toLocaleString('id-ID')}`,
      })
    }

    // Skema Harga
    const oldSkema = oldOrder.skema_harga || 'NORMAL'
    const newSkema = order.skema_harga || oldSkema
    if (order.skema_harga !== undefined && oldSkema !== newSkema) {
      changes.push({
        field: 'skema_harga',
        field_label: 'Skema Tarif Harga',
        old_val: oldSkema,
        new_val: newSkema,
      })
    }

    // Jumlah Oplah
    const oldPcs = Number(oldOrder.jml_pcs) || 0
    const newPcs = order.jml_pcs !== undefined && order.jml_pcs !== null ? Number(order.jml_pcs) : oldPcs
    if (oldPcs !== newPcs) {
      changes.push({
        field: 'jml_pcs',
        field_label: 'Jumlah Oplah',
        old_val: `${oldPcs} pcs`,
        new_val: `${newPcs} pcs`,
      })
    }

    // Ukuran Buku
    const oldUkuran = oldOrder.ukuran_custom || oldOrder.ukuran || ''
    const newUkuran = order.ukuran_custom || order.ukuran || ''
    if (newUkuran && oldUkuran !== newUkuran) {
      changes.push({
        field: 'ukuran',
        field_label: 'Ukuran Buku',
        old_val: oldUkuran || '-',
        new_val: newUkuran,
      })
    }

    // Halaman BW
    const oldBw = Number(oldOrder.cetak_bw) || 0
    const newBw = order.cetak_bw !== undefined && order.cetak_bw !== null ? Number(order.cetak_bw) : oldBw
    if (oldBw !== newBw) {
      changes.push({
        field: 'cetak_bw',
        field_label: 'Halaman BW',
        old_val: `${oldBw} hal`,
        new_val: `${newBw} hal`,
      })
    }

    // Halaman FC
    const oldFc = Number(oldOrder.cetak_fc) || 0
    const newFc = order.cetak_fc !== undefined && order.cetak_fc !== null ? Number(order.cetak_fc) : oldFc
    if (oldFc !== newFc) {
      changes.push({
        field: 'cetak_fc',
        field_label: 'Halaman FC',
        old_val: `${oldFc} hal`,
        new_val: `${newFc} hal`,
      })
    }

    // Kertas BW & Kertas FC (atau kertas utama)
    const oldKertasBw = oldOrder.kertas_bw || oldOrder.kertas || ''
    const newKertasBw = order.kertas_bw || order.kertas || oldKertasBw
    const oldKertasFc = oldOrder.kertas_fc || oldOrder.kertas || ''
    const newKertasFc = order.kertas_fc || order.kertas || oldKertasFc

    if (oldKertasBw !== newKertasBw) {
      changes.push({
        field: 'kertas_bw',
        field_label: 'Kertas BW',
        old_val: formatKertasLabel(oldKertasBw),
        new_val: formatKertasLabel(newKertasBw),
      })
    }
    if (oldKertasFc !== newKertasFc) {
      changes.push({
        field: 'kertas_fc',
        field_label: 'Kertas Warna (FC)',
        old_val: formatKertasLabel(oldKertasFc),
        new_val: formatKertasLabel(newKertasFc),
      })
    }

    // Finishing
    const oldFinishingArr = safeJsonArray(oldOrder.finishing)
    const oldFinishingStr = [...oldFinishingArr].sort().join(', ')
    const newFinishingStr = nextFinishingArr ? [...nextFinishingArr].sort().join(', ') : oldFinishingStr
    if (hasFinishingField && nextFinishingArr && oldFinishingStr !== newFinishingStr) {
      changes.push({
        field: 'finishing',
        field_label: 'Finishing Jilid & Cover',
        old_val: formatFinishingLabel(oldFinishingArr),
        new_val: formatFinishingLabel(nextFinishingArr),
      })
    }

    // Packing Dus
    const oldPacking = formatPackingLabel(oldOrder.packing_dus_tipe, oldOrder.packing_dus_qty, oldOrder.biaya_packing)
    const newPackingTipe = order.packing_dus_tipe !== undefined ? order.packing_dus_tipe : oldOrder.packing_dus_tipe
    const newPackingQty = order.packing_dus_qty !== undefined ? order.packing_dus_qty : oldOrder.packing_dus_qty
    const newBiayaPacking = order.biaya_packing !== undefined ? order.biaya_packing : oldOrder.biaya_packing
    const newPacking = formatPackingLabel(newPackingTipe, newPackingQty, newBiayaPacking)

    if (oldPacking !== newPacking) {
      changes.push({
        field: 'packing_dus',
        field_label: 'Packing Dus & Biaya',
        old_val: oldPacking,
        new_val: newPacking,
      })
    }

    // Biaya Penanganan
    const oldPenanganan = Number(oldOrder.biaya_penanganan) || 0
    const newPenanganan = biayaPenanganan !== null
      ? Number(biayaPenanganan)
      : (order.penanganan_qty !== undefined && order.penanganan_harga !== undefined ? Number(order.penanganan_qty) * Number(order.penanganan_harga) : oldPenanganan)
    const oldPenangananNama = oldOrder.penanganan_nama || ''
    const newPenangananNama = penangananNama !== null ? penangananNama : oldPenangananNama

    if (oldPenanganan !== newPenanganan || (penangananNama !== null && penangananNama !== oldPenangananNama)) {
      changes.push({
        field: 'biaya_penanganan',
        field_label: 'Biaya Penanganan (Lain-lain)',
        old_val: oldPenanganan > 0 ? `${oldPenangananNama || 'Lain-lain'}: Rp ${oldPenanganan.toLocaleString('id-ID')}` : 'Rp 0',
        new_val: newPenanganan > 0 ? `${newPenangananNama || 'Lain-lain'}: Rp ${newPenanganan.toLocaleString('id-ID')}` : 'Rp 0',
      })
    }

    if (order.judul_buku && order.judul_buku !== oldOrder.judul_buku) {
      changes.push({
        field: 'judul_buku',
        field_label: 'Judul Buku',
        old_val: oldOrder.judul_buku || '-',
        new_val: order.judul_buku,
      })
    }

    if (order.nama_penerbit && order.nama_penerbit !== oldOrder.nama_penerbit) {
      changes.push({
        field: 'nama_penerbit',
        field_label: 'Penerbit',
        old_val: oldOrder.nama_penerbit || '-',
        new_val: order.nama_penerbit,
      })
    }

    if (order.catatan !== undefined && (order.catatan || '') !== (oldOrder.catatan || '')) {
      changes.push({
        field: 'catatan',
        field_label: 'Catatan',
        old_val: oldOrder.catatan || '-',
        new_val: order.catatan || '-',
      })
    }

    if (changes.length > 0) {
      const summaryItems = changes.map((c) => `${c.field_label}: ${c.old_val} → ${c.new_val}`)
      const keterangan = summaryItems.join('; ')
      await tx`
        INSERT INTO order_logs (id_order, action, actor, keterangan, changes)
        VALUES (${id_order}, 'UPDATE', ${actor}, ${keterangan}, ${JSON.stringify(changes)}::jsonb);
      `
    }

    return { success: true, data: { id_order, changes_count: changes.length } }
  })
}

export async function handleUpdateOrderStatus(body: any) {
  const { id_order, status } = body
  if (!id_order || !status) return { success: false, error: 'id_order dan status wajib diisi' }
  const actor = body.actor || body.diubah_oleh || body.diinput_oleh || 'Tim Operasional'

  return await sql.begin(async (tx) => {
    const existing = await tx`SELECT status_order FROM orders WHERE id_order = ${id_order} LIMIT 1;`
    if (existing.length === 0) {
      return { success: false, error: `Order ${id_order} tidak ditemukan` }
    }
    const oldStatus = existing[0].status_order || 'PROSES'

    await tx`UPDATE orders SET status_order = ${status}, updated_at = NOW() WHERE id_order = ${id_order};`

    if (oldStatus !== status) {
      const action = status === 'BATAL' ? 'CANCEL' : (oldStatus === 'BATAL' ? 'RESTORE' : 'STATUS_CHANGE')
      const keterangan = status === 'BATAL'
        ? 'Pesanan dibatalkan'
        : oldStatus === 'BATAL'
        ? `Pesanan dipulihkan kembali ke status ${status}`
        : `Status pesanan diubah dari ${oldStatus} menjadi ${status}`

      const changes = [{
        field: 'status_order',
        field_label: 'Status Order',
        old_val: oldStatus,
        new_val: status,
      }]

      await tx`
        INSERT INTO order_logs (id_order, action, actor, keterangan, changes)
        VALUES (${id_order}, ${action}, ${actor}, ${keterangan}, ${JSON.stringify(changes)}::jsonb);
      `
    }

    return { success: true, data: { id_order, status } }
  })
}

export async function handleDeleteOrder(body: any) {
  const { id_order, permanent } = body
  if (!id_order) return { success: false, error: 'id_order wajib diisi' }
  const actor = body.actor || body.diubah_oleh || 'Tim Operasional'

  if (permanent === true) {
    try {
      return await sql.begin(async (tx) => {
        const payments = await tx`
          SELECT id_kas_masuk, nominal, status_verifikasi
          FROM kas_masuk
          WHERE id_order = ${id_order} AND status_verifikasi != 'BATAL';
        `
        if (payments.length > 0) {
          const totalNominal = payments.reduce((s: number, p: any) => s + Number(p.nominal), 0)
          return {
            success: false,
            error: `Order tidak dapat dihapus permanen karena memiliki ${payments.length} transaksi kas masuk senilai Rp ${totalNominal.toLocaleString('id-ID')}. Batalkan terlebih dahulu transaksi di Buku Kas.`,
          }
        }

        // 1. Jika ada pembayaran yang dialihkan ke DEPOSIT penerbit, lepaskan relasi id_order agar saldo deposit tetap tersimpan
        await tx`UPDATE kas_masuk SET id_order = NULL WHERE id_order = ${id_order} AND jenis_pembayaran = 'DEPOSIT';`

        // 2. Hapus transaksi kas masuk terkait order ini (yang berstatus BATAL / non-deposit)
        await tx`DELETE FROM kas_masuk WHERE id_order = ${id_order};`

        // 3. Hapus transaksi kas keluar refund terkait order ini (jika ada)
        await tx`DELETE FROM kas_keluar WHERE kategori = 'REFUND' AND rincian LIKE ${`%${id_order}%`};`

        // 4. Hapus data order secara permanen (order_logs otomatis terhapus via CASCADE)
        const deleted = await tx`DELETE FROM orders WHERE id_order = ${id_order} RETURNING id_order;`
        if (deleted.length === 0) {
          return { success: false, error: `Order ${id_order} tidak ditemukan` }
        }
        return { success: true, data: { id_order, permanent: true } }
      })
    } catch (err: any) {
      console.error(`Gagal menghapus order permanen ${id_order}:`, err)
      return { success: false, error: err?.message || 'Gagal menghapus order permanen dari database' }
    }
  } else {
    try {
      return await sql.begin(async (tx) => {
        const existing = await tx`SELECT status_order FROM orders WHERE id_order = ${id_order} LIMIT 1;`
        if (existing.length === 0) {
          return { success: false, error: `Order ${id_order} tidak ditemukan` }
        }
        const oldStatus = existing[0].status_order || 'PROSES'
        await tx`UPDATE orders SET status_order = 'BATAL', updated_at = NOW() WHERE id_order = ${id_order};`
        if (oldStatus !== 'BATAL') {
          await tx`
            INSERT INTO order_logs (id_order, action, actor, keterangan, changes)
            VALUES (${id_order}, 'CANCEL', ${actor}, 'Pesanan dibatalkan', ${JSON.stringify([{
              field: 'status_order',
              field_label: 'Status Order',
              old_val: oldStatus,
              new_val: 'BATAL',
            }])}::jsonb);
          `
        }
        return { success: true, data: { id_order, permanent: false } }
      })
    } catch (err: any) {
      return { success: false, error: err?.message || 'Gagal membatalkan order' }
    }
  }
}
