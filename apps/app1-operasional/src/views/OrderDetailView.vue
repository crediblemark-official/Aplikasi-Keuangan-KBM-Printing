<template>
  <ion-page>
    <ion-header class="ion-no-border">
      <PageHeader
        title="Detail Order"
        :show-back="true"
        back-label="Daftar Order"
        @back="router.push('/order/list')"
      >
        <template #actions>
          <span
            v-if="isLoading && order"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-600 text-[11px] font-semibold border border-red-100"
          >
            <span class="w-3 h-3 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></span>
            <span class="hidden sm:inline">Menyinkronkan...</span>
          </span>
          <BaseButton
            v-if="order && order.status_order !== 'BATAL'"
            variant="secondary"
            @click="router.push(`/order/edit/${orderId}`)"
            size="sm"
          >
            <template #icon>
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </template>
            Edit Order
          </BaseButton>
          <BaseButton variant="secondary" @click="router.push(`/invoice/${orderId}`)" size="sm">
            <template #icon>
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
            </template>
            Faktur & Cetak
          </BaseButton>
        </template>
      </PageHeader>
    </ion-header>

    <ion-content :fullscreen="true">
      <!-- Loading State -->
      <DetailSkeleton v-if="isLoading && !order" label="Memuat detail order..." />

      <!-- Not Found / Error State -->
      <div v-else-if="!order" class="flex flex-col items-center justify-center py-20 px-4 text-center">
        <div class="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h3 class="text-sm font-bold text-slate-800">Order Tidak Ditemukan</h3>
        <p class="text-xs text-slate-500 mt-1 max-w-xs">
          Order <span class="font-mono font-semibold text-slate-700">{{ orderId || 'yang dipilih' }}</span> tidak ditemukan dalam sistem.
        </p>
        <div class="flex items-center gap-2 mt-4">
          <button @click="() => loadData(true)" class="btn-secondary h-8.5 px-3.5 text-xs font-bold cursor-pointer">
            Muat Ulang
          </button>
          <button @click="router.push('/order/list')" class="btn-primary h-8.5 px-3.5 text-xs font-bold cursor-pointer">
            Ke Daftar Order
          </button>
        </div>
      </div>

      <div v-else class="w-full min-h-full pb-28 lg:pb-12 bg-white">

        <!-- 1. ORDER HEADER SUMMARY (Full Edge, border-b) -->
        <div class="w-full px-4 sm:px-6 py-4 border-b border-slate-200 bg-white space-y-2.5">
          <!-- Top Row: Badges & Date (Sebaris / Single Line) -->
          <div class="flex items-center justify-between gap-1.5 sm:gap-2 flex-nowrap min-w-0">
            <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-x-auto scrollbar-none py-0.5">
              <span class="font-mono text-[11px] sm:text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 sm:px-2.5 py-0.5 rounded shrink-0">
                {{ order.id_order }}
              </span>
              <button
                type="button"
                @click="toggleOrderStatus"
                :disabled="isUpdatingStatus || order.status_order === 'BATAL'"
                class="group inline-flex items-center cursor-pointer transition-transform active:scale-95 disabled:opacity-60 shrink-0"
                :title="order.status_order === 'PROSES' ? 'Klik untuk tandai SELESAI' : order.status_order === 'BATAL' ? 'Order dibatalkan — tidak dapat diubah status' : 'Klik untuk kembalikan ke PROSES'"
              >
                <StatusBadge
                  :status="order.status_order"
                  size="xs"
                  :loading="isUpdatingStatus"
                />
              </button>
              <StatusBadge
                v-if="order.status_order !== 'BATAL' || totalMasuk > 0"
                :status="paymentStatus"
                :verification="order.status_order === 'BATAL' ? '' : getVerificationStatus(kasMasukList)"
                size="xs"
                class="shrink-0"
              />
            </div>
            <span class="text-[11px] text-slate-400 font-medium font-mono whitespace-nowrap shrink-0 pl-1.5">
              {{ formatTanggal(order.tanggal) }}
            </span>
          </div>

          <!-- Middle Row: Publisher & Title -->
          <div>
            <h2 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
              {{ order.nama_penerbit }}
            </h2>
            <p class="text-xs text-slate-500 font-medium mt-0.5">
              Buku: <strong class="text-slate-800">{{ order.judul_buku || order.judul_penulis }}</strong>
              <span v-if="order.nama_penulis" class="text-slate-400"> / {{ order.nama_penulis }}</span>
            </p>
            <div v-if="order.catatan" class="mt-2 text-xs text-amber-800 bg-amber-50/90 border border-amber-200/80 rounded px-3 py-1.5 flex items-start gap-1.5">
              <span class="font-bold text-amber-900 shrink-0">Catatan:</span>
              <span>{{ order.catatan }}</span>
            </div>
          </div>

          <!-- Bottom Row: Clean Total Price Strip -->
          <div class="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span class="text-xs text-slate-500 font-medium">Total Nilai Pekerjaan</span>
            <span class="text-xl sm:text-2xl font-black text-red-600 font-mono tracking-tight">
              {{ formatRupiah(order.total_harga) }}
            </span>
          </div>
        </div>

        <!-- Banner Khusus Order Batal (Compact & Mobile-First) -->
        <div
          v-if="order.status_order === 'BATAL'"
          class="mx-3 sm:mx-6 my-2.5 rounded-xl bg-white border border-rose-200/90 shadow-2xs overflow-hidden"
        >
          <!-- Top Row: Status Header & Lifecycle Actions -->
          <div class="p-3 sm:px-4 sm:py-2.5 bg-gradient-to-r from-rose-50/80 via-rose-50/30 to-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div class="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div class="w-7 h-7 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
              </div>
              <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span class="text-xs font-bold text-slate-900">Status: BATAL</span>
                <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">
                  Tidak Diproduksi
                </span>
                <span class="text-[11px] text-slate-500 hidden sm:inline">
                  — Pesanan dihentikan dari antrean produksi.
                </span>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center sm:gap-1.5 shrink-0">
              <button
                type="button"
                @click="restoreOrder"
                :disabled="isUpdatingStatus"
                class="btn-secondary h-8 sm:h-7 px-2.5 text-xs sm:text-[11px] font-semibold gap-1.5 cursor-pointer disabled:opacity-60 justify-center w-full sm:w-auto"
                title="Pulihkan status pesanan kembali ke status PROSES"
              >
                <svg class="w-3.5 h-3.5 sm:w-3 sm:h-3 text-blue-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span class="truncate">Pulihkan Order</span>
              </button>
              <button
                type="button"
                @click="totalMasuk > 0 ? showToast('Tidak dapat menghapus order permanen karena masih ada riwayat uang masuk. Proses refund atau alihkan ke deposit terlebih dahulu.', 'warning') : (showDeleteModal = true)"
                :disabled="isDeleting"
                :class="totalMasuk > 0 ? '!opacity-50 !bg-slate-100 !text-slate-400 !border-slate-200 cursor-not-allowed' : 'btn-danger cursor-pointer'"
                class="h-8 sm:h-7 px-2.5 text-xs sm:text-[11px] font-semibold gap-1.5 inline-flex items-center justify-center rounded-lg border transition-all w-full sm:w-auto"
                :title="totalMasuk > 0 ? 'Tidak dapat dihapus: Masih ada riwayat uang masuk. Selesaikan Refund atau Deposit terlebih dahulu.' : 'Hapus data order secara permanen dari sistem'"
              >
                <svg class="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" :class="totalMasuk > 0 ? 'text-slate-400' : 'text-rose-600'" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                <span class="truncate">Hapus Permanen</span>
              </button>
            </div>
          </div>

          <!-- Bottom Row: Financial Notice Strip (Compact Full Width) -->
          <div
            v-if="totalMasuk > 0"
            class="p-3 sm:px-4 sm:py-2 bg-amber-50/90 border-t border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[11px] text-amber-900"
          >
            <div class="flex items-start gap-2">
              <svg class="w-4 h-4 text-amber-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div class="leading-relaxed">
                <strong class="text-amber-950 font-bold">Catatan Keuangan:</strong> Riwayat dana masuk
                <span class="font-extrabold text-amber-950 bg-amber-200/80 px-1.5 py-0.5 rounded text-[11px] border border-amber-300/60 inline-block my-0.5">{{ formatRupiah(totalMasuk) }}</span>
                tercatat di Kas sampai direfund / dialihkan deposit.
              </div>
            </div>
            <button
              type="button"
              @click="showRefundModal = true"
              class="btn-warning w-full sm:w-auto h-8.5 sm:h-7 px-3 sm:px-2.5 text-xs sm:text-[11px] font-bold gap-1.5 cursor-pointer shrink-0 justify-center"
              title="Proses penyelesaian dana: Refund (Kas Keluar) atau Saldo Deposit"
            >
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
              </svg>
              <span>Proses Refund / Deposit</span>
            </button>
          </div>
        </div>

        <!-- 2. TWO-COLUMN / FULL-EDGE SPLIT (Left: Specs & History, Right: Payment) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 border-b border-slate-200">

          <!-- LEFT COLUMN: Spesifikasi Cetak & Riwayat Kas Masuk (col-span-7) -->
          <div class="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">

            <!-- Spesifikasi Cetak Header (Line 0: h-9 = 36px) -->
            <SectionHeader title="Spesifikasi Cetak">
              <template #actions>
                <span class="text-xs font-mono font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                  {{ order.jml_pcs }} pcs
                </span>
              </template>
            </SectionHeader>

            <!-- Spesifikasi Cetak Grid (Mobile: 2 cols x 3 rows pas; Desktop: 3 cols x 2 rows, lg:h-[48px]) -->
            <div class="grid grid-cols-2 sm:grid-cols-3 bg-slate-200 gap-px border-b border-slate-200">
              <div v-for="spec in specList" :key="spec.label" class="px-4 py-2 lg:h-[48px] bg-white flex flex-col justify-center">
                <p class="text-[10px] text-slate-400 font-semibold uppercase tracking-wider leading-none">{{ spec.label }}</p>
                <p class="text-xs text-slate-800 font-bold mt-1 font-mono leading-tight truncate" :title="spec.value">{{ spec.value }}</p>
              </div>
            </div>

            <!-- Row 3: Riwayat Kas Masuk Header (Line 3: h-10 = 40px) -->
            <div class="h-10 px-[8px] sm:px-[15px] lg:px-4 bg-slate-50/75 border-b border-slate-200 flex items-center justify-between">
              <span class="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Riwayat Kas Masuk
              </span>
              <button
                @click="router.push(`/payment/new/${orderId}`)"
                type="button"
                :disabled="isLunas || order.status_order === 'BATAL'"
                class="text-xs font-bold transition-colors"
                :class="(isLunas || order.status_order === 'BATAL') ? 'text-slate-300 cursor-not-allowed pointer-events-none' : 'text-red-600 hover:text-red-700 cursor-pointer'"
                :title="order.status_order === 'BATAL' ? 'Order dibatalkan' : isLunas ? 'Pesanan sudah lunas' : '+ Catat Bayar'"
              >
                + Catat Bayar
              </button>
            </div>

            <!-- Row 4: Empty State or Payment Items List (Line 4: lg:h-[60px] or dynamic) -->
            <div v-if="kasMasukList.length === 0" class="px-4 py-3.5 lg:h-[60px] flex items-center justify-center text-center text-slate-400 text-xs bg-white font-medium">
              Belum ada catatan pembayaran masuk
            </div>
            <div v-else class="divide-y divide-slate-200 bg-white">
              <div
                v-for="km in kasMasukList"
                :key="km.id_kas_masuk"
                class="px-4 sm:px-6 py-2.5 flex items-center justify-between hover:bg-slate-50/60 transition-colors"
              >
                <div class="space-y-0.5">
                  <p class="text-slate-900 text-xs font-bold font-mono">{{ formatRupiah(km.nominal) }}</p>
                  <p class="text-slate-500 text-[11px]">{{ km.jenis_pembayaran }} • {{ formatMetode(km.metode) }}</p>
                  <p v-if="km.keterangan" class="text-rose-600 text-[10px] font-semibold mt-0.5 max-w-xs break-words">{{ km.keterangan }}</p>
                </div>
                <div class="text-right flex flex-col items-end gap-1">
                  <div class="flex items-center gap-2">
                    <button
                      v-if="km.file_id_bukti || km.link_bukti"
                      type="button"
                      @click="openProofFile(km.link_bukti || km.file_id_bukti)"
                      class="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200/80 px-2 py-0.5 rounded transition-colors cursor-pointer"
                      title="Buka bukti pembayaran"
                    >
                      <span>Lihat Bukti</span>
                      <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </button>
                    <span v-else class="text-slate-400 text-[10px] italic">Tanpa bukti</span>
                    <StatusBadge :status="km.status_verifikasi" size="xs" />
                  </div>
                  <p class="text-slate-400 text-[10px] font-mono">{{ formatTanggal(km.tanggal) }}</p>
                </div>
              </div>
            </div>

          </div>

          <!-- RIGHT COLUMN: Status Pembayaran & Quick Actions (col-span-5) -->
          <div class="lg:col-span-5 bg-white flex flex-col">
            <!-- Line 0: Header (h-9 = 36px) -->
            <SectionHeader title="Status Pembayaran">
              <template #actions>
                <StatusBadge :status="paymentStatus" :verification="order.status_order === 'BATAL' ? '' : getVerificationStatus(kasMasukList)" size="xs" />
              </template>
            </SectionHeader>

            <!-- Line 1: Total Nilai Order (lg:h-[48px]) -->
            <div class="px-4 sm:px-6 py-2 lg:h-[48px] flex justify-between items-center border-b border-slate-200 bg-white">
              <span class="text-slate-600 font-medium text-xs">Total Nilai Order</span>
              <span class="font-bold text-slate-900 font-mono text-xs" :class="order.status_order === 'BATAL' ? 'line-through text-slate-400' : ''">{{ formatRupiah(order.total_harga) }}</span>
            </div>

            <!-- Line 2: Total Terbayar (lg:h-[48px]) -->
            <div class="px-4 sm:px-6 py-2 lg:h-[48px] flex justify-between items-center border-b border-slate-200 bg-white">
              <div class="flex flex-col">
                <span class="text-slate-600 font-medium text-xs">Total Terbayar</span>
                <span v-if="totalPending > 0" class="text-[10px] text-amber-700 font-medium">Menunggu Owner: {{ formatRupiah(totalPending) }}</span>
              </div>
              <span class="font-bold text-emerald-600 font-mono text-xs">{{ formatRupiah(totalMasuk) }}</span>
            </div>

            <!-- Line 3: Sisa Tagihan (h-10 = 40px) -->
            <div class="px-4 sm:px-6 h-10 flex justify-between items-center bg-slate-50 border-b border-slate-200">
              <span class="text-slate-900 font-bold text-xs">Sisa Tagihan</span>
              <span v-if="order.status_order === 'BATAL'" class="font-mono font-bold text-xs text-slate-400">
                Rp 0 (Order Batal)
              </span>
              <span v-else class="font-mono font-black text-sm sm:text-base" :class="sisaTagihan > 0 ? 'text-red-600' : 'text-emerald-600'">
                {{ formatRupiah(sisaTagihan) }}
              </span>
            </div>

            <!-- Line 4: Desktop Action Buttons (lg:h-[60px]) -->
            <div class="hidden lg:flex px-4 sm:px-6 h-[60px] items-center gap-2.5 bg-slate-50/30">
              <button
                @click="router.push(`/payment/new/${orderId}`)"
                :disabled="isLunas || order.status_order === 'BATAL'"
                class="btn-primary flex-1 h-9 text-xs font-bold justify-center"
                :class="(isLunas || order.status_order === 'BATAL') ? '!bg-slate-100 !text-slate-400 !border-slate-200 !cursor-not-allowed !shadow-none pointer-events-none' : 'cursor-pointer'"
                :title="order.status_order === 'BATAL' ? 'Order dibatalkan' : isLunas ? 'Pesanan sudah lunas' : '+ Catat Bayar'"
              >
                + Catat Bayar
              </button>
              <button
                @click="kirimWA"
                type="button"
                class="btn-primary flex-1 h-9 text-xs font-bold justify-center !bg-[#25D366] hover:!bg-[#20bd5a] text-white cursor-pointer flex items-center gap-1.5"
              >
                <svg class="w-4 h-4 fill-current shrink-0" viewBox="0 0 16 16">
                  <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.655.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.596-6.592 6.596m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.016-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.707 1.916.81 2.049c.098.133 1.39 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232"/>
                </svg>
                <span>Kirim WA</span>
              </button>
              <button
                @click="router.push(`/invoice/${orderId}`)"
                class="btn-secondary h-9 text-xs font-bold px-3.5 cursor-pointer"
              >
                Faktur
              </button>
            </div>

            <!-- Subtle, discreet Cancel button at bottom (tidak mencolok) -->
            <div v-if="order.status_order !== 'BATAL'" class="px-4 sm:px-6 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <span class="text-xs text-slate-400">Pesanan keliru atau ingin dibatalkan?</span>
              <button
                type="button"
                @click="showCancelModal = true"
                class="px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-slate-200 hover:border-rose-200 transition-all cursor-pointer"
              >
                Batalkan Pesanan
              </button>
            </div>
          </div>

        </div>

        <!-- 3. LOG AKTIVITAS & RIWAYAT PERUBAHAN ORDER -->
        <div class="border-b border-slate-200 bg-white">
          <SectionHeader title="Riwayat & Log Perubahan Order">
            <template #actions>
              <div class="flex items-center gap-2">
                <span class="text-xs font-semibold text-slate-500">
                  {{ orderLogs.length }} Aktivitas
                </span>
                <button
                  type="button"
                  @click="loadOrderLogs(true)"
                  :disabled="isLoadingLogs"
                  class="p-1 text-slate-400 hover:text-slate-600 rounded transition-colors disabled:opacity-50"
                  title="Segarkan Log Perubahan"
                >
                  <svg class="w-3.5 h-3.5" :class="{ 'animate-spin': isLoadingLogs }" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
            </template>
          </SectionHeader>

          <!-- Loading State -->
          <div v-if="isLoadingLogs && orderLogs.length === 0" class="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
            <ion-spinner name="crescent" class="w-4 h-4 text-slate-400"></ion-spinner>
            <span>Memuat riwayat perubahan...</span>
          </div>

          <!-- Empty State -->
          <div v-else-if="orderLogs.length === 0" class="py-6 text-center text-xs text-slate-400 font-medium">
            Belum ada catatan perubahan pada order ini
          </div>

          <!-- Log Timeline List -->
          <div v-else class="divide-y divide-slate-100 px-4 sm:px-6 py-2">
            <div
              v-for="log in orderLogs"
              :key="log.id"
              class="py-3 flex items-start gap-3 text-xs"
            >
              <!-- Icon Container based on action -->
              <div
                class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                :class="{
                  'bg-emerald-50 text-emerald-600 border border-emerald-200': log.action === 'CREATE',
                  'bg-blue-50 text-blue-600 border border-blue-200': log.action === 'UPDATE',
                  'bg-amber-50 text-amber-600 border border-amber-200': log.action === 'STATUS_CHANGE',
                  'bg-rose-50 text-rose-600 border border-rose-200': log.action === 'CANCEL',
                  'bg-purple-50 text-purple-600 border border-purple-200': log.action === 'RESTORE',
                }"
              >
                <!-- CREATE -->
                <svg v-if="log.action === 'CREATE'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                <!-- UPDATE -->
                <svg v-else-if="log.action === 'UPDATE'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                <!-- CANCEL -->
                <svg v-else-if="log.action === 'CANCEL'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
                <!-- RESTORE -->
                <svg v-else-if="log.action === 'RESTORE'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <!-- STATUS_CHANGE -->
                <svg v-else class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>

              <!-- Content details -->
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-bold text-slate-800">{{ getLogActionLabel(log.action) }}</span>
                    <span class="text-[11px] text-slate-600 font-medium bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                      {{ log.actor }}
                    </span>
                  </div>
                  <span class="text-[11px] text-slate-400 font-mono">
                    {{ formatDatetime(log.created_at) }}
                  </span>
                </div>

                <p class="text-xs text-slate-600 mt-1 leading-relaxed">
                  {{ log.keterangan }}
                </p>

                <!-- Detailed Change Chips / Diff -->
                <div v-if="log.changes && log.changes.length > 0" class="mt-2 space-y-1.5">
                  <div
                    v-for="(change, cIdx) in log.changes"
                    :key="cIdx"
                    class="text-[11px] bg-slate-50 border border-slate-200/80 rounded-lg p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-700"
                  >
                    <span class="font-semibold text-slate-600">{{ change.field_label }}:</span>
                    <div class="flex items-center gap-1.5 flex-wrap font-mono">
                      <span class="line-through text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200/60">{{ change.old_val }}</span>
                      <span class="text-slate-400 font-bold">→</span>
                      <span class="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60">{{ change.new_val }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </ion-content>

    <!-- Mobile Fixed Bottom Actions (Full Edge) - Hanya untuk order aktif (bukan BATAL) -->
    <div
      v-if="order && order.status_order !== 'BATAL'"
      class="lg:hidden fixed bottom-0 left-0 right-0 z-50 px-4 py-3 bg-white/95 backdrop-blur-md border-t border-slate-200 flex gap-2.5"
    >
      <button
        @click="router.push(`/payment/new/${orderId}`)"
        :disabled="isLunas"
        class="btn-secondary flex-1 h-10.5 justify-center text-xs font-bold rounded-lg"
        :class="isLunas ? '!bg-slate-100 !text-slate-400 !border-slate-200 !cursor-not-allowed pointer-events-none' : 'cursor-pointer'"
        :title="isLunas ? 'Pesanan sudah lunas' : 'Catat Bayar'"
      >
        Catat Bayar
      </button>
      <button
        @click="kirimWA"
        type="button"
        class="btn-primary flex-1 h-10.5 justify-center !bg-[#25D366] hover:!bg-[#20bd5a] text-white text-xs font-bold rounded-lg cursor-pointer flex items-center justify-center gap-2"
      >
        <svg class="w-4 h-4 fill-current shrink-0" viewBox="0 0 16 16">
          <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.655.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.596-6.592 6.596m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.016-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.707 1.916.81 2.049c.098.133 1.39 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232"/>
        </svg>
        <span>Kirim WA</span>
      </button>
    </div>

    <!-- Confirm Modal: Batalkan Order -->
    <ConfirmModal
      v-model="showCancelModal"
      title="Batalkan Pesanan Ini?"
      type="warning"
      confirm-text="Ya, Batalkan"
      cancel-text="Kembali"
      :loading="isCanceling"
      @confirm="handleConfirmCancel"
    >
      <div class="space-y-3 text-left">
        <!-- Order Summary Card -->
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
          <div>
            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">ID Pesanan</span>
            <span class="font-mono text-xs font-bold text-slate-800">{{ order?.id_order }}</span>
          </div>
          <div class="text-right">
            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Penerbit</span>
            <span class="text-xs font-semibold text-slate-700 truncate max-w-[160px] inline-block">{{ order?.nama_penerbit }}</span>
          </div>
        </div>

        <p class="text-xs text-slate-500 text-center leading-relaxed px-1">
          Pesanan ini akan ditandai <strong class="text-amber-700 font-bold">BATAL</strong> dan dihentikan dari seluruh proses produksi.
        </p>

        <!-- Warning info if payments exist -->
        <div v-if="kasMasukList.length > 0" class="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-2.5">
          <svg class="w-4 h-4 text-amber-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div class="text-xs text-amber-900 leading-relaxed">
            <span class="font-bold">Perhatian:</span> Order ini telah mencatat kas masuk sebesar <span class="font-mono font-bold text-amber-950">{{ formatRupiah(totalMasuk) }}</span>.
          </div>
        </div>
      </div>
    </ConfirmModal>

    <!-- Confirm Modal: Hapus Permanen Order (Setelah Batal) -->
    <ConfirmModal
      v-model="showDeleteModal"
      title="Hapus Order Permanen?"
      type="danger"
      confirm-text="Ya, Hapus Permanen"
      cancel-text="Batal"
      :loading="isDeleting"
      @confirm="handleConfirmDelete"
    >
      <div class="space-y-3 text-left">
        <!-- Order Summary Card -->
        <div class="p-3 rounded-xl bg-rose-50/60 border border-rose-200/80 flex items-center justify-between">
          <div>
            <span class="text-[10px] font-bold text-rose-500 uppercase tracking-wider block">ID Pesanan</span>
            <span class="font-mono text-xs font-bold text-rose-950">{{ order?.id_order }}</span>
          </div>
          <div class="text-right">
            <span class="text-[10px] font-bold text-rose-500 uppercase tracking-wider block">Total Tagihan</span>
            <span class="font-mono text-xs font-bold text-rose-700">{{ formatRupiah(order?.total_harga || 0) }}</span>
          </div>
        </div>

        <p class="text-xs text-slate-500 text-center leading-relaxed px-1">
          Data pesanan <strong class="text-slate-800 font-semibold">{{ order?.nama_penerbit }}</strong> akan dihapus permanen dari sistem dan Google Sheets. Tindakan ini <strong class="text-rose-600 font-semibold">tidak dapat dibatalkan</strong>.
        </p>
      </div>
    </ConfirmModal>

    <!-- Modal Refund Dana Order Batal -->
    <RefundOrderModal
      v-if="order"
      v-model="showRefundModal"
      :order="order"
      :total-masuk="totalMasuk"
      :payments="kasMasukList"
      current-user="OPERASIONAL"
      @success="handleRefundSuccess"
      @toast="(msg: string, type?: string) => showToast(msg, type === 'error' ? 'danger' : type === 'warning' ? 'warning' : 'success')"
    />

    <!-- Toast Notification -->
    <ion-toast
      :is-open="toastOpen"
      :message="toastMsg"
      :duration="3000"
      position="top"
      :color="toastColor"
      @didDismiss="toastOpen = false"
    />
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  IonPage, IonHeader, IonContent, IonSpinner, IonToast, useIonRouter, onIonViewWillEnter,
} from '@ionic/vue'
import PageHeader from '@shared/components/PageHeader.vue'
import DetailSkeleton from '@shared/components/DetailSkeleton.vue'
import SectionHeader from '@shared/components/SectionHeader.vue'
import ConfirmModal from '@shared/components/ConfirmModal.vue'
import { useOrderStore } from '../stores/orders'
import { useAuthStore } from '../stores/auth'
import StatusBadge from '@shared/components/StatusBadge.vue'
import BaseButton from '@shared/components/BaseButton.vue'
import RefundOrderModal from '@shared/components/RefundOrderModal.vue'
import { api } from '@shared/api/gasClient'
import type { KasMasuk, OrderLog } from '@shared/types'
import { formatRupiah, formatTanggal, formatDatetime, formatMetode, formatFinishing, formatKertas, formatKertasOrder, getVerificationStatus, openProofFile } from '@shared/utils/formatters'

const props = defineProps<{
  id?: string
}>()

const route = useRoute()
const router = useIonRouter()
const orderStore = useOrderStore()
const authStore = useAuthStore()

const orderId = computed(() => {
  return (
    props.id ||
    (route.params.id as string) ||
    (route.query.id as string) ||
    ''
  ).trim()
})
const order = computed(() => orderStore.orders.find((o) => (o.id_order || '').trim() === orderId.value))
const kasMasukList = ref<KasMasuk[]>([])
const orderLogs = ref<OrderLog[]>([])
const isLoading = ref(true)
const isLoadingLogs = ref(false)
const isUpdatingStatus = ref(false)

function getLogActionLabel(action: string) {
  switch (action) {
    case 'CREATE': return 'Pesanan Dibuat'
    case 'UPDATE': return 'Perubahan Order'
    case 'STATUS_CHANGE': return 'Perubahan Status'
    case 'CANCEL': return 'Pesanan Dibatalkan'
    case 'RESTORE': return 'Pesanan Dipulihkan'
    default: return 'Aktivitas Order'
  }
}

async function loadOrderLogs(force = false) {
  if (!orderId.value) return
  isLoadingLogs.value = true
  try {
    const res = await api.getOrderLogs(orderId.value)
    if (res.success && res.data) {
      orderLogs.value = res.data
    }
  } catch (err) {
    console.warn('Gagal memuat log order:', err)
  } finally {
    isLoadingLogs.value = false
  }
}

const showCancelModal = ref(false)
const showDeleteModal = ref(false)
const showRefundModal = ref(false)
const isCanceling = ref(false)
const isDeleting = ref(false)

const toastOpen = ref(false)
const toastMsg = ref('')
const toastColor = ref('success')

function showToast(msg: string, color: 'success' | 'warning' | 'danger' = 'success') {
  toastMsg.value = msg
  toastColor.value = color
  toastOpen.value = true
}

async function handleConfirmCancel() {
  if (!order.value || isCanceling.value) return
  isCanceling.value = true
  try {
    const actor = authStore.nama || 'Tim Operasional'
    const res = await orderStore.updateOrderStatus(order.value.id_order, 'BATAL', actor)
    if (res?.success) {
      showCancelModal.value = false
      showToast(`Order ${order.value.id_order} berhasil dibatalkan.`, 'warning')
      await loadOrderLogs(true)
    } else {
      showToast(res?.error || 'Gagal membatalkan order', 'danger')
    }
  } catch (err: any) {
    showToast(err?.message || 'Terjadi kesalahan saat membatalkan order', 'danger')
  } finally {
    isCanceling.value = false
  }
}

async function restoreOrder() {
  if (!order.value || isUpdatingStatus.value) return
  isUpdatingStatus.value = true
  try {
    const actor = authStore.nama || 'Tim Operasional'
    const res = await orderStore.updateOrderStatus(order.value.id_order, 'PROSES', actor)
    if (res?.success) {
      showToast(`Pembatalan order ${order.value.id_order} berhasil dibatalkan (kembali ke status PROSES).`, 'success')
      await loadOrderLogs(true)
    } else {
      showToast(res?.error || 'Gagal memulihkan status order', 'danger')
    }
  } catch (err: any) {
    showToast(err?.message || 'Terjadi kesalahan saat memulihkan order', 'danger')
  } finally {
    isUpdatingStatus.value = false
  }
}

async function handleConfirmDelete() {
  if (!order.value || isDeleting.value) return
  if (totalMasuk.value > 0) {
    showToast(`Tidak dapat menghapus order permanen karena memiliki riwayat uang masuk sebesar ${formatRupiah(totalMasuk.value)}. Selesaikan proses refund atau alihkan ke deposit terlebih dahulu.`, 'warning')
    showDeleteModal.value = false
    return
  }
  isDeleting.value = true
  const idToDelete = order.value.id_order
  try {
    const actor = authStore.nama || 'Tim Operasional'
    const res = await orderStore.deleteOrder(idToDelete, true)
    if (res?.success) {
      showDeleteModal.value = false
      showToast(`Order ${idToDelete} berhasil dihapus permanen.`, 'success')
      setTimeout(() => {
        router.push('/order/list')
      }, 500)
    } else {
      showToast(res?.error || 'Gagal menghapus order', 'danger')
    }
  } catch (err: any) {
    showToast(err?.message || 'Terjadi kesalahan saat menghapus order', 'danger')
  } finally {
    isDeleting.value = false
  }
}

async function toggleOrderStatus() {
  if (!order.value || isUpdatingStatus.value) return
  if (order.value.status_order === 'BATAL') return
  const nextStatus = order.value.status_order === 'PROSES' ? 'SELESAI' : 'PROSES'
  isUpdatingStatus.value = true
  try {
    const actor = authStore.nama || 'Tim Operasional'
    const res = await orderStore.updateOrderStatus(order.value.id_order, nextStatus, actor)
    if (res?.success) {
      await loadOrderLogs(true)
    }
  } finally {
    isUpdatingStatus.value = false
  }
}

const totalMasuk = computed(() =>
  kasMasukList.value
    .filter((k) => (k as any).status_verifikasi !== 'BATAL' && k.jenis_pembayaran !== 'DEPOSIT')
    .reduce((s, k) => s + k.nominal, 0),
)
const totalVerified = computed(() =>
  kasMasukList.value
    .filter((k) => k.status_verifikasi === 'VERIFIED')
    .reduce((s, k) => s + k.nominal, 0),
)
const totalPending = computed(() =>
  kasMasukList.value
    .filter((k) => k.status_verifikasi === 'PENDING')
    .reduce((s, k) => s + k.nominal, 0),
)
const sisaTagihan = computed(() => {
  if (order.value?.status_order === 'BATAL') return 0
  return Math.max(0, (order.value?.total_harga ?? 0) - totalMasuk.value)
})
const isLunas = computed(() => Boolean(order.value && sisaTagihan.value === 0))
const paymentStatus = computed(() => {
  if (order.value?.status_order === 'BATAL') {
    return totalMasuk.value > 0 ? 'BATAL_ADA_DANA' : 'BATAL'
  }
  return sisaTagihan.value === 0 ? 'LUNAS' : totalMasuk.value > 0 ? 'DP' : 'BELUM_BAYAR'
})

const specList = computed(() => {
  if (!order.value) return []
  let finishingVal = formatFinishing(order.value.finishing) || '-'
  if (order.value.packing_dus_tipe || (order.value.biaya_packing && order.value.biaya_packing > 0)) {
    const boxName = order.value.packing_dus_tipe === 'DUS_BESAR' ? 'Dus Bsr' : 'Dus Kcl'
    const qty = order.value.packing_dus_qty || 1
    finishingVal += ` • ${qty}x ${boxName}`
  }

  const list = [
    { label: 'Jumlah Oplah', value: `${order.value.jml_pcs} pcs` },
    { label: 'Ukuran Buku', value: order.value.ukuran_custom || order.value.ukuran },
    { label: 'Jenis Kertas', value: formatKertasOrder(order.value) },
    { label: 'Halaman BW', value: `${order.value.cetak_bw} hal` },
    { label: 'Halaman FC', value: `${order.value.cetak_fc} hal` },
    { label: order.value.packing_dus_tipe ? 'Finishing & Packing' : 'Finishing Jilid', value: finishingVal },
  ]

  if (order.value.biaya_penanganan && order.value.biaya_penanganan > 0) {
    let rincian = order.value.penanganan_rincian
    if (!Array.isArray(rincian) && typeof rincian === 'string') {
      try { rincian = JSON.parse(rincian) } catch {}
    }
    if (Array.isArray(rincian) && rincian.length > 1) {
      const itemsStr = rincian
        .filter((it: any) => it.nama || (it.qty > 0 && it.harga > 0))
        .map((it: any) => `${it.nama || 'Biaya'}: ${it.qty || 1}x @${formatRupiah(it.harga || 0)} = ${formatRupiah((it.qty || 1) * (it.harga || 0))}`)
        .join(' • ')
      list.push({
        label: 'Biaya Penanganan',
        value: `${itemsStr} (Total: ${formatRupiah(order.value.biaya_penanganan)})`,
      })
    } else {
      list.push({
        label: 'Biaya Penanganan',
        value: `${order.value.penanganan_nama || 'Lain-lain'} (${order.value.penanganan_qty || 1}x @${formatRupiah(order.value.penanganan_harga || 0)}) = ${formatRupiah(order.value.biaya_penanganan)}`,
      })
    }
  }

  return list
})

function kirimWA() {
  router.push(`/invoice/${orderId.value}`)
}

async function handleRefundSuccess() {
  await orderStore.fetchKasMasuk(true)
  await loadData(true)
}

let lastDetailOrderId = ''
let loadDataPromise: Promise<void> | null = null

async function doLoadData(currentId: string, isForce: boolean) {
  if (lastDetailOrderId !== currentId) {
    lastDetailOrderId = currentId
    kasMasukList.value = []
    orderLogs.value = []
  }

  isLoading.value = true
  try {
    if (!order.value || isForce) {
      await orderStore.ensureOrderLoaded(currentId, isForce)
    }
    await Promise.all([
      (async () => {
        const res = await api.getKasMasuk({
          id_order: currentId,
          nocache: isForce ? 'true' : undefined,
        })
        if (res.success && res.data && orderId.value === currentId) {
          kasMasukList.value = res.data
          orderStore.mergeKasMasuk(res.data)
        }
      })(),
      loadOrderLogs(isForce),
    ])
  } catch (err) {
    console.warn('[OrderDetailView] Gagal memuat data order:', err)
  } finally {
    isLoading.value = false
  }
}

function loadData(force: boolean | unknown = false) {
  const currentId = (
    orderId.value ||
    props.id ||
    (route.params.id as string) ||
    (route.query.id as string) ||
    ''
  ).trim()

  if (!currentId) {
    isLoading.value = false
    return Promise.resolve()
  }

  const isForce = force === true
  if (!isForce && loadDataPromise) {
    return loadDataPromise
  }

  const p = doLoadData(currentId, isForce).finally(() => {
    if (loadDataPromise === p) loadDataPromise = null
  })
  loadDataPromise = p
  return p
}

watch(
  () => [route.params.id, props.id],
  ([newRouteId, newPropId], [oldRouteId, oldPropId] = []) => {
    const id = (newPropId || newRouteId || '').toString().trim()
    const oldId = (oldPropId || oldRouteId || '').toString().trim()
    if (id && id !== oldId) {
      loadData(true)
    }
  }
)

onMounted(() => {
  loadData()
})

onIonViewWillEnter(() => {
  loadData()
})
</script>
