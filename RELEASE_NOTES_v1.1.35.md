# 📚 KBM Printing Enterprise Suite — v1.1.35 Data Safety, Accounting & UX Polish

> **Sistem Terpadu Manajemen Operasional & Keuangan Percetakan Buku**  
> *Pembaruan komprehensif untuk keandalan integritas data PostgreSQL, akurasi akuntansi deposit/piutang, sinkronisasi offline bebas duplikasi, serta animasi loading responsif di seluruh aplikasi.*

---

## 🏛️ Ringkasan Perbaikan & Peningkatan (v1.1.35)

### 1. 🎨 Pengalaman Pengguna & Animasi Loading Responsif (`Shared & Apps 1/2`)
* **Global Top Progress Bar (`TopProgressBar.vue`, `loadingState.ts`):**
  * Menampilkan indikator progres indeterminate di bagian atas layar secara otomatis saat transisi rute dan request jaringan aktif, lengkap dengan penahan minimum anti-kedip dan dukungan `prefers-reduced-motion`.
* **Skeleton Tabel, Detail & Feedback Aksi (`DetailSkeleton.vue`, `TableStateRow.vue`, `OrderListView.vue`):**
  * Mengganti layar kosong saat memuat halaman detail order & pembayaran dengan skeleton terstruktur, banner + baris skeleton pulse saat tabel memuat, lencana *"Menyinkronkan..."* di header detail order, serta feedback spinner instan saat tombol aksi tabel diklik.

### 2. 🛡️ Integritas Data, Transaksi Atomik & Keamanan Backend (`packages/server`)
* **Proteksi Data `finishing` Saat Edit Order (`orderService.ts`):**
  * Memperbaiki `handleUpdateOrder` menggunakan `COALESCE` agar update parsial dari modal Owner (`EditOrderModal`) tidak menghapus spesifikasi `finishing`, sekaligus menyinkronkan `judul_buku`/`nama_penulis` dan membungkus parsing JSON dengan `safeJsonArray`.
* **Transaksi Refund & Alih Deposit Atomik (`kasService.ts`, `RefundOrderModal.vue`):**
  * Menyatukan alur refund dan alih deposit ke endpoint transaksi `processOrderRefund` berbasis `sql.begin(...)`, memvalidasi nominal > 0, mengunci pengecekan saldo `SALDO_DEPOSIT` dari race condition, serta memutus `id_order` pada saldo deposit agar status order tetap bersih.
* **Ketahanan ID & Bukti Transaksi (`idGenerator.ts`, `kasService.ts`, `aiService.ts`):**
  * Memperbaiki `generateId` menggunakan ekstraksi integer sehingga penomoran tetap aman melampaui urutan `-999` (`1000+`), mendukung penyimpanan bukti terkompres (`foto_base64`) + preview `Blob` URL, menstandardisasi tanggal ke `Asia/Jakarta` (WIB), dan menghapus fallback API key plaintext di kode sumber.

### 3. 📊 Akurasi Akuntansi & Sinkronisasi Offline (`App 1, App 2 & Shared`)
* **Eliminasi Double Counting `SALDO_DEPOSIT` & Keselarasan Piutang:**
  * Mengecualikan metode `SALDO_DEPOSIT` dari total kas masuk riil/grafik di `SummaryView`, `LaporanView`, `useLaporanAnalytics`, dan `useAiAdvisor`, mengurangi `kasKeluarList` pada rekap saldo per sumber kas, serta menyelaraskan rumus piutang lintas tampilan dengan keterangan `Menunggu verif`.
* **Antrean Offline Bebas Duplikasi (`gasClient.ts`, `syncStore.ts`, `orders.ts`, `useNewPaymentForm.ts`):**
  * Mencegah pembuatan log ganda (`FAILED` + `PENDING`) untuk satu transaksi offline, melengkapi handler retry (`rejectKasMasuk`, `updateKasMasuk`, `deleteKasMasuk`, `updateKasKeluar`, `processOrderRefund`), memperbaiki `nomorInvoice` agar mengikuti periode ID order, serta menjaga kesegaran data saat membuka Edit Order.

---

## 📦 Matriks Distribusi Aplikasi (Production Packages)

| Aplikasi | Platform | Target Pengguna | Peran & Kapabilitas Utama |
| :--- | :---: | :--- | :--- |
| **Aplikasi 1: Operasional Percetakan**<br>*(Order, SPK & Kasir)* | 🖥️ Windows (`.exe`)<br>📱 Android (`.apk`) | Tim CS, Estimator, & Operator Produksi | • UI responsif dengan top progress bar & skeleton loader<br>• Sinkronisasi offline bebas duplikasi & nomor faktur konsisten<br>• Pencatatan order, cicilan DP/pelunasan/deposit, upload bukti, & cetak invoice/SPK |
| **Aplikasi 2: Dashboard Owner & Keuangan**<br>*(Monitoring & Buku Kas)* | 🖥️ Windows (`.exe`)<br>📱 Android (`.apk`) | Owner, Manajer Keuangan, & Pimpinan | • Monitoring omzet, piutang, & saldo kas riil bebas double-counting deposit<br>• Verifikasi kas masuk, tolak transfer, refund/alih deposit atomik, & audit trail<br>• Ekspor rekap keuangan ke Microsoft Excel (`.xlsx`) & PDF resmi |

---

### 📥 Unduhan Paket Instalasi Resmi (v1.1.35)

#### 🖥️ Desktop Windows (PC Meja Operasional & PC Pimpinan)
* **[KBM-Operasional-Setup.exe](https://github.com/crediblemark-official/Aplikasi-Keuangan-KBM-Printing/releases/download/v1.1.35/KBM-Operasional-Setup.exe)**
* **[KBM-Owner-Dashboard-Setup.exe](https://github.com/crediblemark-official/Aplikasi-Keuangan-KBM-Printing/releases/download/v1.1.35/KBM-Owner-Dashboard-Setup.exe)**

#### 📱 Mobile Android (Smartphone & Tablet)
* **[KBM-Operasional.apk](https://github.com/crediblemark-official/Aplikasi-Keuangan-KBM-Printing/releases/download/v1.1.35/KBM-Operasional.apk)**
* **[KBM-Owner-Dashboard.apk](https://github.com/crediblemark-official/Aplikasi-Keuangan-KBM-Printing/releases/download/v1.1.35/KBM-Owner-Dashboard.apk)**

---

*Build & Release Timestamp: 30 November 2026 — v1.1.35 Data Safety, Accounting & UX Polish.*
