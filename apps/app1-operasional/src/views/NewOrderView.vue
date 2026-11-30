<template>
  <ion-page>
    <ion-header class="ion-no-border">
      <PageHeader
        :title="isEditMode ? 'Edit Order Cetak' : 'Order Cetak Baru'"
        :subtitle="isEditMode ? `ID Order: ${editOrderId}` : ''"
        :show-back="true"
        back-label="Daftar Order"
        @back="router.push('/order/list')"
      >
        <template #actions>
          <div v-if="isEditMode" class="flex items-center gap-2">
            <span class="font-mono text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
              {{ editOrderId }}
            </span>
          </div>
          <button
            v-else
            type="button"
            @click="orderForm.resetForm"
            class="btn-secondary h-8 text-xs font-semibold px-2.5 rounded-md cursor-pointer text-slate-500 hover:text-slate-800"
          >
            Reset Form
          </button>
        </template>
      </PageHeader>
    </ion-header>

    <ion-content :fullscreen="true">
      <form @submit.prevent="submitOrder" class="w-full min-h-full pb-28 lg:pb-12 bg-white">
        <div class="grid grid-cols-1 lg:grid-cols-12 border-b border-slate-200">

          <!-- Left Column: Identitas & Spesifikasi Teknis -->
          <div class="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-slate-200">
            <OrderIdentitySection
              :form="orderForm.form.value"
              :client-options="orderForm.clientOptions.value"
              :book-title-options="orderForm.bookTitleOptions.value"
              :author-options="orderForm.authorOptions.value"
              :address-options="orderForm.addressOptions.value"
              :contact-options="orderForm.contactOptions.value"
              @client-select="orderForm.onClientSelect"
              @client-add="orderForm.onClientAdd"
              @book-select="orderForm.onBookSelect"
              @book-add="orderForm.onBookAdd"
              @author-add="orderForm.onAuthorAdd"
              @address-add="orderForm.onAddressAdd"
              @contact-add="orderForm.onContactAdd"
              @toggle-langganan="(isLangganan) => orderForm.setSkemaHarga(isLangganan ? 'LANGGANAN' : 'NORMAL')"
            />

            <OrderTechnicalSpecSection
              :form="orderForm.form.value"
              :price-breakdown="orderForm.priceBreakdown.value"
              :tarif-b-w="orderForm.tarifBW.value"
              :tarif-f-c="orderForm.tarifFC.value"
              :ukuran-options="ukuranOptions"
              :kertas-options="kertasOptions"
              :finishing-options="finishingOptions"
              :is-locked="isFinancialLocked"
              @set-ukuran="orderForm.setUkuran"
              @set-kertas="orderForm.setKertas"
              @set-kertas-bw="orderForm.setKertasBW"
              @set-kertas-fc="orderForm.setKertasFC"
              @toggle-kertas-dual="orderForm.toggleKertasDual"
              @toggle-finishing="orderForm.toggleFinishing"
              @set-packing-tipe="orderForm.setPackingTipe"
              @input-jml-pcs="orderForm.onJmlPcsInput"
              @input-cetak-bw="orderForm.onCetakBWInput"
              @input-cetak-fc="orderForm.onCetakFCInput"
              @input-packing-qty="orderForm.onPackingDusQtyInput"
              @add-penanganan-item="orderForm.addPenangananItem"
              @remove-penanganan-item="orderForm.removePenangananItem"
              @update-penanganan-item="orderForm.updatePenangananItem"
              @input-penanganan-nama="orderForm.onPenangananNamaInput"
              @input-penanganan-qty="orderForm.onPenangananQtyInput"
              @input-penanganan-harga="orderForm.onPenangananHargaInput"
              @request-unlock="handleRequestUnlock"
            />
          </div>

          <!-- Right Column: Biaya, Estimasi, Catatan, Submit -->
          <div class="lg:col-span-5">
            <OrderPricingSection
              :form="orderForm.form.value"
              :price-breakdown="orderForm.priceBreakdown.value"
              :is-custom-price="orderForm.isCustomPrice.value"
              :is-form-valid="orderForm.isFormValid.value"
              :is-submitting="orderStore.isLoading"
              :is-edit-mode="isEditMode"
              :is-locked="isFinancialLocked"
              @set-skema="orderForm.setSkemaHarga"
              @apply-pricelist="orderForm.applyPricelistCalculation"
              @input-total-harga="orderForm.onTotalHargaInput"
              @request-unlock="handleRequestUnlock"
            />
          </div>

        </div>
      </form>
    </ion-content>

    <!-- Mobile Sticky Bottom Bar -->
    <div class="lg:hidden fixed bottom-0 left-0 right-0 z-50 px-[8px] sm:px-[15px] py-3 bg-white/95 backdrop-blur-md border-t border-slate-200 flex items-center justify-between gap-3 shadow-lg">
      <div class="min-w-0">
        <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Biaya</p>
        <p class="font-mono font-black text-red-600 text-base sm:text-lg truncate">
          {{ formatRupiah(orderForm.form.value.total_harga || 0) }}
        </p>
      </div>
      <button
        type="button"
        @click="submitOrder"
        :disabled="orderStore.isLoading || !orderForm.isFormValid.value"
        class="btn-primary h-11 px-5 justify-center text-xs sm:text-sm font-bold flex-shrink-0 shadow-2xs"
      >
        <span v-if="orderStore.isLoading" class="flex items-center justify-center gap-2">
          <ion-spinner name="crescent" class="w-4 h-4"></ion-spinner>
          <span>Menyimpan...</span>
        </span>
        <span v-else class="flex items-center justify-center gap-2">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
          <span>{{ isEditMode ? 'Simpan Perubahan' : 'Simpan Order' }}</span>
        </span>
      </button>
    </div>

    <!-- Confirm Modal: Buka Kunci Edit Order Lunas -->
    <ConfirmModal
      v-model="showUnlockConfirmModal"
      title="Buka Kunci Spesifikasi & Biaya?"
      type="warning"
      confirm-text="Ya, Buka Kunci"
      cancel-text="Batal"
      @confirm="handleConfirmUnlock"
    >
      <div class="space-y-2 text-left text-xs text-slate-600">
        <p>
          Pesanan ini sudah mencatat riwayat pembayaran riil di Buku Kas sebesar <strong class="text-slate-900 font-mono">{{ formatRupiah(totalMasukExisting) }}</strong>.
        </p>
        <div class="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-relaxed">
          <strong>Peringatan Risiko:</strong> Mengubah oplah (pcs), spesifikasi cetak, atau total harga dapat menyebabkan status pelunasan berubah menjadi <strong>Kurang Bayar / DP</strong> atau menimbulkan selisih kas.
        </div>
        <p class="text-[11px] text-slate-500">
          Pastikan Anda memang perlu melakukan revisi darurat pada order ini.
        </p>
      </div>
    </ConfirmModal>

    <!-- Error Toast -->
    <ion-toast
      :is-open="toastOpen"
      :message="toastMsg"
      :duration="3000"
      position="top"
      color="danger"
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
import ConfirmModal from '@shared/components/ConfirmModal.vue'
import OrderIdentitySection from '../components/order/OrderIdentitySection.vue'
import OrderTechnicalSpecSection from '../components/order/OrderTechnicalSpecSection.vue'
import OrderPricingSection from '../components/order/OrderPricingSection.vue'
import {
  useNewOrderForm,
  ukuranOptions,
  kertasOptions,
  finishingOptions,
} from '../composables/useNewOrderForm'
import { useOrderStore } from '../stores/orders'
import { useAuthStore } from '../stores/auth'
import { formatRupiah, getTodayISO, isOrderPaymentRow } from '@shared/utils/formatters'
import { api } from '@shared/api/gasClient'
import type { UkuranBuku, JenisKertas, JenisFinishing, SkemaHarga } from '@shared/types'

const orderStore = useOrderStore()
const authStore = useAuthStore()
const router = useIonRouter()
const route = useRoute()
const orderForm = useNewOrderForm()

const isEditMode = computed(() => Boolean(route.params.id || route.query.edit))
const editOrderId = computed(() => String(route.params.id || route.query.edit || ''))

const toastOpen = ref(false)
const toastMsg = ref('')

const isUnlockedByAdmin = ref(false)
const showUnlockConfirmModal = ref(false)

const existingPayments = computed(() => {
  if (!editOrderId.value) return []
  return orderStore.kasMasukList.filter(
    (k) => k.id_order && k.id_order.trim() === editOrderId.value.trim() && isOrderPaymentRow(k)
  )
})

const totalMasukExisting = computed(() => {
  return existingPayments.value.reduce((s, k) => s + (k.nominal || 0), 0)
})

const isPaidOrder = computed(() => {
  if (!isEditMode.value || !editOrderId.value) return false
  return totalMasukExisting.value > 0
})

const isFinancialLocked = computed(() => {
  return isPaidOrder.value && !isUnlockedByAdmin.value
})

function handleRequestUnlock() {
  showUnlockConfirmModal.value = true
}

function handleConfirmUnlock() {
  isUnlockedByAdmin.value = true
  showUnlockConfirmModal.value = false
}

let activeEditLoadPromise: Promise<void> | null = null
let activeEditLoadId = ''

async function loadExistingOrder(forceRefresh = true) {
  const targetId = editOrderId.value.trim()
  if (!targetId) return
  if (activeEditLoadPromise && activeEditLoadId === targetId) {
    return activeEditLoadPromise
  }

  const run = (async () => {
    isUnlockedByAdmin.value = false
    await Promise.all([
      orderStore.ensureOrderLoaded(targetId, forceRefresh),
      forceRefresh || orderStore.kasMasukList.length === 0 ? orderStore.fetchKasMasuk(forceRefresh) : Promise.resolve(),
    ])
    const existing = orderStore.orders.find((o) => o.id_order.trim() === targetId)
    if (existing) {
      const rawJudulPenulis = existing.judul_penulis || ''
      const parts = rawJudulPenulis.split(' / ')
      const derivedJudul = existing.judul_buku || parts[0]?.trim() || ''
      const derivedPenulis = existing.nama_penulis || (parts.length > 1 ? parts.slice(1).join(' / ').trim() : '')

      let parsedFinishing: JenisFinishing[] = ['SOFT_COVER']
      if (Array.isArray(existing.finishing)) {
        parsedFinishing = [...existing.finishing]
      } else if (typeof existing.finishing === 'string') {
        const raw = (existing.finishing as string).trim()
        if (raw.startsWith('[') && raw.endsWith(']')) {
          try {
            const parsed = JSON.parse(raw)
            if (Array.isArray(parsed) && parsed.length > 0) parsedFinishing = parsed
          } catch {}
        } else {
          const upper = raw.toUpperCase()
          if (upper.includes('HARD_COVER') || upper.includes('HARDCOVER')) {
            parsedFinishing = ['HARD_COVER']
          } else if (upper.includes('SOFT_COVER') || upper.includes('SOFTCOVER')) {
            parsedFinishing = ['SOFT_COVER']
          }
        }
      }

      let penangananItems: any[] = []
      if (Array.isArray(existing.penanganan_rincian) && existing.penanganan_rincian.length > 0) {
        penangananItems = existing.penanganan_rincian.map((it: any) => ({
          id: it.id || ('penanganan_' + Math.random().toString(36).substring(2, 7)),
          nama: it.nama || '',
          qty: Number(it.qty) || 0,
          harga: Number(it.harga) || 0,
          total: Number(it.total) || ((Number(it.qty) || 0) * (Number(it.harga) || 0)),
        }))
      } else if (existing.biaya_penanganan && existing.biaya_penanganan > 0) {
        penangananItems = [{
          id: 'penanganan_legacy',
          nama: existing.penanganan_nama || '',
          qty: Number(existing.penanganan_qty) || 1,
          harga: Number(existing.penanganan_harga) || Number(existing.biaya_penanganan) || 0,
          total: Number(existing.biaya_penanganan) || 0,
        }]
      } else {
        penangananItems = [{
          id: 'penanganan_1',
          nama: existing.penanganan_nama || '',
          qty: Number(existing.penanganan_qty) || 0,
          harga: Number(existing.penanganan_harga) || 0,
          total: 0,
        }]
      }

      orderForm.form.value = {
        tanggal: existing.tanggal ? String(existing.tanggal).split('T')[0] : getTodayISO(),
        skema_harga: (existing.skema_harga as SkemaHarga) || 'NORMAL',
        nama_penerbit: existing.nama_penerbit || '',
        judul_buku: derivedJudul,
        nama_penulis: derivedPenulis,
        alamat_penerbit: existing.alamat_penerbit || '',
        kontak_penerbit: existing.kontak_penerbit || '',
        jml_pcs: existing.jml_pcs || 100,
        ukuran: (existing.ukuran as UkuranBuku) || 'A5',
        ukuran_custom: existing.ukuran_custom || '',
        kertas: (existing.kertas as JenisKertas) || 'BP_57',
        kertas_bw: (existing.kertas_bw as JenisKertas) || (existing.kertas as JenisKertas) || 'BP_57',
        kertas_fc: (existing.kertas_fc as JenisKertas) || (existing.kertas as JenisKertas) || 'HVS_80',
        is_kertas_sama: !existing.kertas_fc || existing.kertas_bw === existing.kertas_fc,
        packing_dus_tipe: existing.packing_dus_tipe || null,
        packing_dus_qty: existing.packing_dus_qty || 0,
        penanganan_items: penangananItems,
        penanganan_nama: existing.penanganan_nama || '',
        penanganan_qty: existing.penanganan_qty || 0,
        penanganan_harga: existing.penanganan_harga || 0,
        biaya_penanganan: existing.biaya_penanganan || 0,
        cetak_bw: existing.cetak_bw || 0,
        cetak_fc: existing.cetak_fc || 0,
        finishing: parsedFinishing,
        total_harga: existing.total_harga || 0,
        catatan: existing.catatan || '',
      }
      // Cek apakah harga tersimpan cocok dengan hitungan spesifikasi
      const calculatedTotal = orderForm.priceBreakdown.value?.total_harga || 0
      const isMatchingPricelist = calculatedTotal > 0 && Math.abs((existing.total_harga || 0) - calculatedTotal) < 100
      orderForm.isCustomPrice.value = !isMatchingPricelist
    }
  })().finally(() => {
    if (activeEditLoadPromise === run) {
      activeEditLoadPromise = null
      activeEditLoadId = ''
    }
  })

  activeEditLoadId = targetId
  activeEditLoadPromise = run
  return run
}

async function submitOrder() {
  if (orderStore.isLoading || !orderForm.isFormValid.value) return

  const formVal = orderForm.form.value
  const judulBuku = String(formVal.judul_buku || '').trim()
  const namaPenulis = String(formVal.nama_penulis || '').trim()
  const combinedJudulPenulis = namaPenulis ? `${judulBuku} / ${namaPenulis}` : judulBuku

  const penangananItemsClean = (formVal.penanganan_items || [])
    .filter((it: any) => it.nama || it.qty > 0 || it.harga > 0)
    .map((it: any) => ({
      id: it.id,
      nama: it.nama ? String(it.nama).trim() : '',
      qty: Number(it.qty) || 0,
      harga: Number(it.harga) || 0,
      total: (Number(it.qty) || 0) * (Number(it.harga) || 0),
    }))

  const primaryPenanganan = penangananItemsClean[0]
  const penangananNama = penangananItemsClean.length > 0
    ? penangananItemsClean.map((it: any) => it.nama).filter(Boolean).join(', ')
    : (formVal.penanganan_nama ? String(formVal.penanganan_nama).trim() : '')

  const orderPayload = {
    tanggal: formVal.tanggal || getTodayISO(),
    nama_penerbit: String(formVal.nama_penerbit || '').trim(),
    judul_penulis: combinedJudulPenulis,
    judul_buku: judulBuku,
    nama_penulis: namaPenulis,
    jml_pcs: Number(formVal.jml_pcs) || 1,
    ukuran: formVal.ukuran,
    ukuran_custom: formVal.ukuran_custom ? String(formVal.ukuran_custom).trim() : '',
    kertas: formVal.kertas_bw || formVal.kertas,
    kertas_bw: formVal.is_kertas_sama ? formVal.kertas : formVal.kertas_bw,
    kertas_fc: formVal.is_kertas_sama ? formVal.kertas : formVal.kertas_fc,
    packing_dus_tipe: formVal.packing_dus_tipe,
    packing_dus_qty: formVal.packing_dus_qty,
    biaya_packing: orderForm.priceBreakdown.value.biaya_packing_total,
    penanganan_nama: penangananNama,
    penanganan_qty: primaryPenanganan ? primaryPenanganan.qty : (Number(formVal.penanganan_qty) || 0),
    penanganan_harga: primaryPenanganan ? primaryPenanganan.harga : (Number(formVal.penanganan_harga) || 0),
    biaya_penanganan: Number(orderForm.priceBreakdown.value.biaya_penanganan_total) || 0,
    penanganan_rincian: penangananItemsClean,
    cetak_bw: Number(formVal.cetak_bw) || 0,
    cetak_fc: Number(formVal.cetak_fc) || 0,
    finishing: formVal.finishing,
    total_harga: Number(formVal.total_harga) || 0,
    skema_harga: formVal.skema_harga || 'NORMAL',
    catatan: formVal.catatan ? String(formVal.catatan).trim() : '',
    alamat_penerbit: formVal.alamat_penerbit ? String(formVal.alamat_penerbit).trim() : '',
    kontak_penerbit: formVal.kontak_penerbit != null ? String(formVal.kontak_penerbit).trim() : '',
  }

  if (isEditMode.value) {
    const res = await orderStore.updateOrder({
      id_order: editOrderId.value,
      ...orderPayload,
    }, authStore.nama || 'Tim Operasional')

    if (res && res.success) {
      router.push(`/order/${editOrderId.value}`)
    } else {
      toastMsg.value = res?.error || orderStore.error || 'Gagal memperbarui order'
      toastOpen.value = true
    }
  } else {
    const result = await orderStore.createOrder(orderPayload)

    if (result && result.id_order) {
      const targetInvoiceId = result.id_order.trim()
      orderForm.resetForm()
      router.push(`/invoice/${targetInvoiceId}`)
    } else {
      toastMsg.value = orderStore.error ?? 'Gagal menyimpan order'
      toastOpen.value = true
    }
  }
}

async function initView() {
  orderForm.recalculatePriceAuto()
  try {
    const res = await api.getClients()
    if (res.success && res.data) orderForm.clients.value = res.data
  } catch (err) {
    console.warn('Failed to load client list:', err)
  }
  if (orderStore.orders.length === 0) {
    await orderStore.fetchOrders().catch((err) => console.warn('Failed to fetch orders:', err))
  }
  if (isEditMode.value) {
    await loadExistingOrder()
  } else if (route.query.penerbit) {
    const pubName = String(route.query.penerbit).trim()
    orderForm.form.value.nama_penerbit = pubName
    const matched = [...orderForm.customClients.value, ...orderForm.clients.value].find(
      (c) => c.nama_penerbit.trim().toLowerCase() === pubName.toLowerCase()
    )
    if (matched) {
      if (matched.kontak && !orderForm.form.value.kontak_penerbit) orderForm.form.value.kontak_penerbit = matched.kontak
      if (matched.alamat && !orderForm.form.value.alamat_penerbit) orderForm.form.value.alamat_penerbit = matched.alamat
    }
  }
}

onMounted(async () => {
  await initView()
})

onIonViewWillEnter(async () => {
  if (isEditMode.value) {
    await loadExistingOrder()
  }
})

watch(
  () => editOrderId.value,
  async (newId) => {
    if (newId) {
      await loadExistingOrder()
    } else {
      orderForm.resetForm()
    }
  }
)
</script>
