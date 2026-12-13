# PAGORA — Design Database

> Panduan skema untuk developer & AI agent: **membuat / mengubah migration, model, enum, factory, dan seeder** secara konsisten.
> Urutan sumber kebenaran: **`PRD.md`** (bisnis, model data target §8, status §9) → **dokumen ini** (detail skema) → `RULES.md` (cara menulis kode).
> Setiap perubahan tabel/kolom/seeder **wajib** dicatat di §11 (Changelog).
> Diperbarui 31 Oktober 2026, diselaraskan dengan PRD rev. 5.

---

## 0. Status Skema (BACA INI)

- Dokumen ini menjelaskan **skema target** (Bahasa Inggris, PRD §8). Database saat ini **masih memakai nama Indonesia** dari ERD (`perusahaan_buyer`, `po_item`, `sengketa`, dst.).
- Semua migration yang ada **sudah masuk `main`**. Jangan mengeditnya. Perpindahan ke skema target dilakukan lewat **migration baru** (rename tabel/kolom, tambah tabel/kolom) sesuai §5.
- Setiap tabel di §4 mencantumkan **nama saat ini** agar agent bisa memetakan kode lama.
- Tanda **⚠️** = belum final; konfirmasi ke tim sebelum dibangun. Tanda **[baru]** = tabel/kolom yang belum ada di database.

## 1. Konvensi Wajib

| Hal | Aturan |
|---|---|
| DBMS | PostgreSQL |
| Bahasa | Nama tabel, kolom, nilai enum: **Bahasa Inggris** (PRD Q-26). Pengecualian: nilai `roles.name` `manajemen` & `qc_gudang` tetap (PRD Q-27) |
| Nama tabel | Plural `snake_case` (`purchase_orders`, `credit_notes`); pivot memakai dua nama berurutan (`vendor_commodity_categories`) |
| Nama class Model | **Tetap** nama domain yang sudah ada (`Komoditas`, `KerjaSama`, `Sengketa`); class untuk tabel **[baru]** memakai **Bahasa Inggris** (`CreditNote`, `Payment`, `PurchaseReturn`, …). Bila nama class ≠ nama tabel, Model **wajib** `protected $table` (RULES §11.1) |
| PK | `id` (`bigIncrements`), internal saja |
| Identifier publik | `uuid` (`uuid()->unique()`) di setiap tabel entitas; `slug` bila perlu URL terbaca |
| FK | `{singular}_id`, `foreignId()->constrained('<tabel>')`; `onDelete` eksplisit, default **`restrictOnDelete()`** |
| FK ke user dengan peran | Nama kolom menjelaskan peran: `created_by`, `verified_by`, `inspected_by`, `blocked_by`, `opened_by`, `resolved_by` |
| Uang | `decimal(15, 2)`; total/subtotal `decimal(17, 2)`; cast `decimal:2` |
| Kuantitas | `decimal(15, 3)` |
| Persentase | `decimal(5, 2)` (0–100) |
| Status | `string(30)` + **PHP Backed Enum** di `app/Enums` (nilai Inggris, `label()` Indonesia). Dilarang `enum()` DB |
| Boolean status | Prefix `is_` (`is_active`) |
| Waktu kejadian | Suffix `_at` (`verified_at`, `blocked_at`); tanggal bisnis suffix `_date` (`po_date`, `invoice_date`) |
| Timestamp | `timestamps()` kecuali tabel immutable (hanya `created_at`, §7) |
| Soft delete | Hanya data master & draf: `users`, `tenants`, `vendors`, `commodities`, `commodity_categories`, `purchase_orders` (untuk draf), `vendor_invitations`. Data transaksi tidak pernah dihapus |
| File | Simpan **path** (`string(500)`) atau `json` untuk banyak file. Berkas legalitas & bukti di disk privat (`storage/app/private`) |
| Index | Semua FK, kolom `status`, kolom yang sering difilter/diurutkan |
| Migration | `YYYY_MM_DD_HHMMSS_<aksi>_<tabel>_table`; satu tabel per file untuk `create`; wajib `down()` yang membalikkan |

## 2. Daftar Tabel

| # | Tabel target | Nama saat ini | Model | Ringkas |
|---|---|---|---|---|
| 1 | `roles` | ✅ `roles` (modul 1) | `Role` | 6 role RBAC |
| 2 | `users` | ✅ `users` (modul 1) | `User` | Akun semua role |
| 3 | `tenants` | `perusahaan_buyer` | `PerusahaanBuyer` | Perusahaan pembeli |
| 4 | `vendors` | `vendor` | `Vendor` | Perusahaan pemasok |
| 5 | `vendor_legal_documents` | `dokumen_legalitas_vendor` | `DokumenLegalitasVendor` | NPWP/SIUP vendor |
| 6 | `vendor_commodity_categories` | — [baru] | — (pivot) | Vendor ↔ kategori (M:N) |
| 7 | `vendor_invitations` | `undangan_vendor` | `UndanganVendor` | Undangan registrasi vendor |
| 8 | `tenant_invitations` | — [baru] | `TenantInvitation` | Undangan staf internal (UC-03) |
| 9 | `partnerships` | ✅ `partnerships` (modul 4; dulu `kerja_sama`) | `KerjaSama` | Kemitraan Tenant ↔ Vendor |
| 10 | `commodity_categories` | ✅ [baru] (modul 3) | `CommodityCategory` | Kategori global |
| 11 | `commodities` | ✅ `commodities` (modul 3; dulu `komoditas`) | `Komoditas` | Master komoditas global |
| 12 | `tenant_commodities` | ✅ [baru] (modul 3) | `TenantCommodity` | Aktivasi & toleransi susut per Tenant |
| 13 | `commodity_reference_prices` | ✅ `commodity_reference_prices` (modul 5; dulu `harga_referensi_komoditas`) | `HargaReferensiKomoditas` | Riwayat harga API BI |
| 14 | `price_predictions` | ✅ `price_predictions` (modul 5; dulu `prediksi_harga`) | `PrediksiHarga` | Hasil regresi + Harga Pagu |
| 15 | `purchase_orders` | `purchase_order` | `PurchaseOrder` | Header PO |
| 16 | `purchase_order_items` | `po_item` | `PoItem` | Item PO |
| 17 | `negotiation_messages` | ✅ `negotiation_messages` (dulu `chat_negosiasi`) | `ChatNegosiasi` | Pesan & tawaran (immutable) |
| 18 | `shipments` | ✅ `shipments` (modul 6; dulu `pengiriman`) | `Pengiriman` | Laporan pengiriman vendor |
| 19 | `goods_receipts` | `penerimaan_barang` | `PenerimaanBarang` | Header inspeksi QC |
| 20 | `goods_receipt_items` | `penerimaan_barang_item` | `PenerimaanBarangItem` | Hasil inspeksi per item |
| 21 | `invoices` | `invoice` | `Invoice` | Tagihan vendor |
| 22 | `invoice_items` | — [baru] | `InvoiceItem` | Rincian tagihan per item |
| 23 | `payments` | — [baru] | `Payment` | Pembayaran (invoice 1:N) |
| 24 | `disputes` | `sengketa` | `Sengketa` | Sengketa |
| 25 | `dispute_logs` | `log_sengketa` | `LogSengketa` | Log sengketa (immutable) |
| 26 | `credit_notes` | — [baru] | `CreditNote` | Potongan tagihan |
| 27 | `purchase_returns` | — [baru] | `PurchaseReturn` | Dokumen retur |
| 28 | `purchase_return_items` | — [baru] | `PurchaseReturnItem` | Item retur |
| 29 | `settings` | `pengaturan` | (cek model eksisting) | Konfigurasi sistem key-value (di luar PRD, sudah dipakai) |
| 30 | `permissions` | ✅ [baru] | `Permission` | Hak akses granular per modul (PRD Q-38) |
| 31 | `permission_role` | ✅ [baru] | — (pivot) | Role ↔ permission (M:N) |
| 32 | `notifications` | — [baru] | `Notification` | Log notifikasi in-app pengguna & riwayat lonceng (UC-23, FR-43) |

Tabel bawaan Laravel/Fortify (`password_reset_tokens`, `sessions`, `cache`, `jobs`, `passkeys`) tidak diubah.
Class model untuk tabel **[baru]** memakai Bahasa Inggris (keputusan §12 no. 6); class lama (`Komoditas`, `UndanganVendor`, dst.) tidak diganti namanya.

## 3. Diagram Relasi

```mermaid
erDiagram
    roles ||--o{ users : memiliki
    tenants ||--o{ users : mempekerjakan
    vendors |o--o{ users : memiliki
    vendors ||--|{ vendor_legal_documents : melampirkan
    vendors ||--|{ vendor_commodity_categories : menyediakan
    commodity_categories ||--o{ vendor_commodity_categories : dipilih
    users ||--o{ vendor_invitations : mengundang
    tenants ||--o{ tenant_invitations : mengundang
    tenants ||--o{ partnerships : bermitra
    vendors ||--o{ partnerships : bermitra

    commodity_categories ||--o{ commodities : mengelompokkan
    tenants ||--o{ tenant_commodities : mengaktifkan
    commodities ||--o{ tenant_commodities : diaktifkan
    commodities ||--o{ commodity_reference_prices : diriwayatkan
    commodities ||--o{ price_predictions : diproyeksikan

    tenants ||--o{ purchase_orders : menerbitkan
    vendors ||--o{ purchase_orders : memproses
    users ||--o{ purchase_orders : membuat
    price_predictions |o--o{ purchase_orders : mengacu
    purchase_orders ||--|{ purchase_order_items : mengandung
    commodities ||--o{ purchase_order_items : dipesan
    purchase_orders ||--o{ negotiation_messages : merekam
    purchase_order_items |o--o{ negotiation_messages : ditawar
    users ||--o{ negotiation_messages : mengirim

    purchase_orders ||--o{ shipments : dikirim
    shipments ||--o{ goods_receipts : diperiksa
    purchase_orders ||--o{ goods_receipts : diperiksa
    goods_receipts ||--|{ goods_receipt_items : mencatat
    purchase_order_items ||--o{ goods_receipt_items : diverifikasi

    purchase_orders ||--o{ invoices : menagih
    invoices ||--|{ invoice_items : merinci
    purchase_order_items ||--o{ invoice_items : ditagih
    invoices ||--o{ payments : dibayar

    purchase_orders ||--o{ disputes : memiliki
    purchase_order_items |o--o{ disputes : dipersoalkan
    invoices |o--o{ disputes : memicu
    disputes ||--o{ dispute_logs : mencatat
    users ||--o{ dispute_logs : menulis
    disputes ||--o{ credit_notes : menghasilkan
    invoices ||--o{ credit_notes : dikurangi
    disputes ||--o{ purchase_returns : menghasilkan
    purchase_orders ||--o{ purchase_returns : diretur
    purchase_returns ||--|{ purchase_return_items : merinci
    purchase_order_items ||--o{ purchase_return_items : diretur
```

## 4. Definisi Tabel

Notasi: `FK→tabel`, `NN` = not null, `U` = unique, `idx` = index. Semua tabel entitas punya `id` (PK) + `uuid` (U NN); tidak ditulis ulang.
Kolom `timestamps` tidak ditulis ulang kecuali tabel immutable. Kolom "Saat ini" kosong = sama atau baru.

### 4.1 `roles` ✅ (sudah dimigrasikan, modul 1; dulu `role`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| name | string(50) U NN | `nama_role` | `superadmin`, `owner`, `manajemen`, `purchasing`, `qc_gudang`, `vendor` |
| description | text null | `deskripsi` | |

`id` tetap: 1 superadmin, 2 purchasing (sebelumnya `buyer`), 3 qc_gudang, 4 vendor, 5 manajemen, 6 owner. Tabel ini **tidak** punya `uuid`.

**`permissions`** ✅ [baru] (PRD Q-38): `id`, `uuid` U, `name` string(100) U (`{module}.{action}`, mis. `komoditas.create`), `module` string(50) idx, `action` string(50), `label` string(150), `description` text null, `assignable_roles` json (nama role yang boleh menerima), `sort_order` smallint, timestamps.
**`permission_role`** ✅ [baru]: `role_id` FK→roles cascade, `permission_id` FK→permissions cascade, PK (`role_id`, `permission_id`). Katalog & default grant di `PermissionSeeder` (dipanggil dari `RoleSeeder`); grant yang sudah ada tidak ditimpa saat seeder dijalankan ulang.

### 4.2 `users` ✅ (softDeletes; kolom sudah dimigrasikan, modul 1)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| name | string(150) NN | `nama_lengkap` | |
| email | string(150) U NN | | |
| email_verified_at | timestamp null | | Terisi saat verifikasi OTP pendaftaran (tenant/vendor) berhasil atau registrasi via Google |
| password | string null | | null untuk akun Google-only |
| google_id | string U null | | Socialite |
| avatar | string(500) null | | |
| role_id | FK→roles NN, idx | | |
| tenant_id | FK→tenants null, idx | `perusahaan_id` | Untuk owner, manajemen, purchasing, qc_gudang |
| vendor_id | FK→vendors null, idx | | Untuk role vendor |
| is_active | boolean NN default true | `status_aktif` | Nonaktif = tidak bisa login |
| two_factor_* | | | Kolom Fortify, tidak diubah |
| remember_token | | | Ingat Saya maks 30 hari (konfigurasi, bukan kolom) |

Aturan (di Service/Form Request): role `vendor` ⇒ `vendor_id` terisi & `tenant_id` null; role Tenant ⇒ `tenant_id` terisi & `vendor_id` null; `superadmin` ⇒ keduanya null.

### 4.3 `tenants` (saat ini `perusahaan_buyer`, softDeletes)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| company_name | string(200) NN | `nama_perusahaan` | |
| tax_number | string(30) null | `nomor_npwp` | NPWP (indeks unik mutlak di-drop via migration 2026_11_19_000001 untuk mengakomodasi kantor cabang; fraud/spam dimitigasi via Pre-Registration Guard & Admin Duplication Flags) |
| phone | string(30) null | [baru] | Nomor telepon perusahaan (E.164) |
| legal_document_path | string(500) null | `file_url` | Berkas legalitas NPWP/SIUP tenant (format PDF, maks 5 MB) |
| logo_path | string(500) null | [baru] | Logo perusahaan opsional (PNG/JPG/WEBP, maks 2 MB) di disk publik |
| address | text null | `alamat` | Alamat jalan / detail lokasi |
| city | string(100) null | [baru] | Kota / Kabupaten |
| province | string(100) null, idx | [baru] | Provinsi (mengacu pada 38 provinsi resmi di Indonesia) |
| postal_code | string(10) null | [baru] | Kode pos (5 digit angka) |
| logo_path | string(500) null | [baru] | Logo perusahaan opsional (PNG/JPG/WEBP, maks 2 MB) di disk publik |
| verification_status | string(30) NN default `pending`, idx | [baru] | `pending`, `approved`, `rejected` |
| verification_note | text null | [baru] | Alasan penolakan |
| verified_by | FK→users null | [baru] | Superadmin |
| verified_at | timestamp null | [baru] | |
| is_active | boolean NN default true | `status_aktif` | |
| ~~tipe_paket~~ | | `tipe_paket` | **Dihapus** (langganan di luar cakupan, PRD Q-18) |

### 4.4 `vendors` (saat ini `vendor`, softDeletes)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| slug | string(160) U NN | | |
| company_name | string(200) NN | `nama_perusahaan` | |
| business_entity | string(30) NN default `pt` | [baru] | Bentuk Badan Usaha: `pt`, `cv`, `firma`, `koperasi`, `perorangan` |
| tax_number | string(30) null | [baru] | NPWP (wajib di form registrasi baru) |
| is_pkp | boolean NN default false | [baru] | Status PKP: true = PKP (menagih PPN), false = Non-PKP (Non PPN) |
| contact_email | string(150) U NN | `email_kontak` | |
| phone | string(30) null | `no_telepon` | |
| address | text null | `alamat` | Alamat jalan / detail lokasi |
| city | string(100) null | [baru] | Kota / Kabupaten |
| province | string(100) null, idx | [baru] | Provinsi (mengacu pada 38 provinsi resmi di Indonesia) |
| postal_code | string(10) null | [baru] | Kode pos (5 digit angka) |
| logo_path | string(500) null | [baru] | Logo perusahaan opsional (PNG/JPG/WEBP, maks 2 MB) di disk publik |
| verification_status | string(30) NN default `pending`, idx | `status_verifikasi` | `pending`, `approved`, `rejected` |
| is_active | boolean NN default true | `status_aktif` | `false` = **blokir global** (Superadmin) |
| block_reason | text null | `alasan_pemblokiran` | |
| blocked_by | FK→users null | | |
| blocked_at | timestamp null | `diblokir_pada` | |
| ~~kategori_komoditas~~ | | `kategori_komoditas` | Dipindah ke `vendor_commodity_categories`, lalu dihapus |
| ~~dokumen_legalitas~~ | | `dokumen_legalitas` | Duplikat `vendor_legal_documents`: (1) migration data memindahkan isinya ke `vendor_legal_documents`, (2) verifikasi jumlah & isi hasil pindahan, (3) baru hapus kolom di **migration terpisah** |

### 4.5 `vendor_legal_documents` (saat ini `dokumen_legalitas_vendor`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| vendor_id | FK→vendors NN, idx | | |
| document_type | string(50) NN | `jenis_dokumen` | `npwp`, `nib`, `ktp`, `sppkp`, `akta`, `sk_kemenkumham`, `siup` |
| document_number | string(100) null | `nomor_dokumen` | Non-unique mutlak di database untuk mengakomodasi multi-cabang/sister company; mitigasi fraud/spam ditangani via `RegistrationSecurityGuardService` & warning duplikasi verifikasi admin (UC-02, UC-21) |
| file_path | string(500) NN | `file_url` | Disk privat |
| verification_status | string(30) NN default `pending` | `status_verifikasi` | `pending`, `approved`, `rejected` |
| rejection_reason | text null | `alasan_penolakan` | |
| verified_by | FK→users null | `verif_by` | Superadmin |
| verified_at | timestamp null | `diverifikasi_pada` | |

### 4.6 `vendor_commodity_categories` [baru]
| Kolom | Tipe | Catatan |
|---|---|---|
| vendor_id | FK→vendors NN, cascadeOnDelete | |
| commodity_category_id | FK→commodity_categories NN, restrictOnDelete | |

Primary/unique: (`vendor_id`, `commodity_category_id`). Tanpa `uuid` (pivot murni). Minimal 1 baris per vendor (validasi di Service).

### 4.7 `vendor_invitations` (saat ini `undangan_vendor`, softDeletes)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| company_name | string(200) NN | `nama_perusahaan` | |
| email | string(150) NN, idx | | |
| commodity_category_id | FK→commodity_categories null | `kategori_komoditas` (string) | |
| message | text null | `pesan` | |
| token | string(64) U NN | | Acak, sekali pakai |
| status | string(30) NN default `pending`, idx | | `pending`, `accepted`, `expired`, `cancelled` (lihat catatan) |
| invited_by | FK→users NN | | Owner/Manajemen |
| tenant_id | FK→tenants null | [baru] | Tenant pengundang (bila diundang dari Tenant) |
| expires_at | timestamp null | | Saat ini 7 hari (`VendorService`) |
| registered_at | timestamp null | | Diisi saat status menjadi `accepted` |

Catatan status (keputusan §12 no. 4, disesuaikan dengan kode saat ini):
- Kode sekarang hanya memakai `pending` dan `terdaftar` (`VendorRegistrationService`) → migration data `terdaftar` → `accepted`.
- `expired` saat ini hanya dihitung dari `expires_at` (`UndanganVendor::isExpired()`); Service menyimpan `expired` saat undangan `pending` diakses setelah `expires_at`. `isValid()` tetap memeriksa `expires_at`.
- `cancelled`: undangan `pending` dibatalkan pengundang. Aksi batal belum ada di kode.

### 4.8 `tenant_invitations` [baru]
Undangan email staf internal (PRD UC-03, FR-03). Disetujui (keputusan §12 no. 3). Model `TenantInvitation`.

| Kolom | Tipe | Catatan |
|---|---|---|
| tenant_id | FK→tenants NN | |
| email | string(150) NN, idx | |
| role_id | FK→roles NN | Hanya `manajemen`, `purchasing`, `qc_gudang` |
| token | string(64) U NN | |
| status | string(30) NN default `pending` | `pending`, `accepted`, `declined`, `expired` |
| invited_by | FK→users NN | Owner |
| expires_at | timestamp null | |
| responded_at | timestamp null | |

### 4.9 `partnerships` ✅ (sudah dimigrasikan, modul 4; dulu `kerja_sama`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| tenant_id | FK→tenants NN | `id_perusahaan` | |
| vendor_id | FK→vendors NN | `id_vendor` | |
| requested_by | string(20) NN | [baru] | `tenant` / `vendor` (pihak pengaju, untuk tab "Undangan Masuk") |
| status | string(30) NN default `pending`, idx | `status_kerjasama` | `pending`, `agreed`, `rejected`, `cancelled`, `blocked` |
| rejection_reason | text null | `catatan_penolakan` | |
| block_reason | text null | [baru] | Blokir per Tenant |
| blocked_by | FK→users null | [baru] | Owner/Manajemen |
| blocked_at | timestamp null | [baru] | |

Unique: (`tenant_id`, `vendor_id`). Pengajuan ulang setelah `rejected`/`cancelled` memperbarui baris yang sama ⚠️.

### 4.10 `commodity_categories` ✅ [baru] (softDeletes; modul 3)
| Kolom | Tipe | Catatan |
|---|---|---|
| name | string(100) U NN | Diisi dari nilai `komoditas.kategori` yang ada |
| description | text null | |
| is_active | boolean NN default true | |

### 4.11 `commodities` ✅ (softDeletes; sudah dimigrasikan, modul 3; dulu `komoditas`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| sku | string(50) U null | | |
| slug | string(160) U NN | | |
| name | string(150) U NN | `nama_komoditas` | |
| commodity_category_id | FK→commodity_categories null, idx | `kategori` (string) | Wajib untuk data baru |
| unit | string(20) NN | `satuan` | `kg`, `liter`, `butir`, dst. |
| default_shrinkage_tolerance | decimal(5,2) NN default 0 | `batas_susut` | Persen |
| api_reference_code | string(50) null | `kode_referensi_api` | Kode komoditas API BI |
| specification | text null | `spesifikasi` | |
| is_active | boolean NN default true | `status` | |

Dikelola Superadmin (global).

### 4.12 `tenant_commodities` ✅ [baru] (modul 3)
| Kolom | Tipe | Catatan |
|---|---|---|
| tenant_id | FK→tenants NN | |
| commodity_id | FK→commodities NN | |
| is_active | boolean NN default true | |
| shrinkage_tolerance | decimal(5,2) null | Null = pakai `commodities.default_shrinkage_tolerance` |

Unique: (`tenant_id`, `commodity_id`).

### 4.13 `commodity_reference_prices` ✅ (modul 5; dulu `harga_referensi_komoditas`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| commodity_id | FK→commodities NN | `komoditas_id` | |
| date | date NN | `tanggal` | |
| price | decimal(15,2) NN | `harga` | Per satuan |
| source | string(100) null | `sumber_data` | `bank_indonesia` / `seeder` |
| created_at | timestamp | | |

Unique: (`commodity_id`, `date`, `source`). Index: (`commodity_id`, `date`).

### 4.14 `price_predictions` ✅ (modul 5; dulu `prediksi_harga`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| commodity_id | FK→commodities NN | `komoditas_id` | |
| prediction_date | date NN | `tanggal_prediksi` | Periode yang diprediksi |
| predicted_price | decimal(15,2) NN | `harga_prediksi` | |
| recommended_ceiling_price | decimal(15,2) NN | `harga_pagu_rekomendasi` | **Harga Pagu** |
| calculated_at | timestamp NN | `dihitung_pada` | |

Index: (`commodity_id`, `prediction_date`), (`commodity_id`, `calculated_at`). Satu baris per hari prediksi; setiap perhitungan menambah **batch** baru dengan `calculated_at` yang sama (baris lama tidak diubah karena dirujuk `purchase_order.prediksi_harga_id`). **Harga Pagu = `recommended_ceiling_price` tertinggi dalam batch terbaru** (horizon 30 hari; keputusan pemilik proyek 2026-11-19). Rumus di `PricePredictionService::ceilingPrice()`; sementara `predicted_price × 1.05` (§8.5).

### 4.15 `purchase_orders` (saat ini `purchase_order`, softDeletes untuk draf)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| po_number | string(50) U NN | `nomor_po` | `PO-2026-0001` |
| tenant_id | FK→tenants NN, idx | `perusahaan_buyer_id` | |
| vendor_id | FK→vendors NN, idx | | Wajib mitra `agreed` (BR-03) |
| created_by | FK→users NN | | |
| price_prediction_id | FK→price_predictions null | `prediksi_harga_id` | |
| ceiling_price_reference | decimal(15,2) null | `harga_pagu_acuan` | Snapshot Harga Pagu; **tidak dikirim ke Vendor** |
| status | string(30) NN default `draft`, idx | | Enum §6 |
| po_date | date NN | `tanggal_po` | |
| notes | text null | `catatan` | |
| cancellation_reason | text null | `alasan_pembatalan` | Alasan pembatalan PO (wajib saat dibatalkan) |
| locked_at | timestamp null | [baru] | Diisi saat `agreed` |

Soft delete hanya untuk PO `draft` (hapus draf, UC-12).

### 4.16 `purchase_order_items` (saat ini `po_item`; sebagian kolom sudah ada, nama tabel/kolom lama dipertahankan sampai modul 6)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| purchase_order_id | FK→purchase_orders NN, idx | | |
| commodity_id | FK→commodities NN | `komoditas_id` | |
| quantity | decimal(15,3) NN | `jumlah_pesanan` | |
| estimated_unit_price | decimal(15,2) NN | ✅ `estimated_unit_price` | Estimasi anggaran; **tidak dikirim ke Vendor** |
| vendor_offer_price | decimal(15,2) null | `harga_tawar_vendor` | Tawaran terakhir Vendor |
| unit_price | decimal(15,2) null | `harga_satuan_po` (✅ nullable) | Selama negosiasi: ajuan Purchasing terakhir; saat `agreed`: harga final |
| subtotal | decimal(17,2) null | | `quantity × unit_price` |
| negotiation_status | string(30) NN default `pending`, idx | `status_item` (✅ nilai baru, idx) | `pending`, `countered`, `agreed`, `removed` (`NegotiationStatus`); `menunggu` → `pending` |

### 4.17 `negotiation_messages` ✅ (dulu `chat_negosiasi`, **immutable**; trigger PostgreSQL `negotiation_messages_immutable`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| purchase_order_id | FK→purchase_orders NN, idx | | |
| purchase_order_item_id | FK→purchase_order_items null | [baru] | Tawaran per item |
| sender_id | FK→users NN | `pengirim_id` | |
| type | string(30) NN default `text` | [baru] | `text`, `offer`, `acceptance`, `item_removed`, `system` (`NegotiationMessageType`) |
| message | text null | `pesan_teks` | |
| offer_amount | decimal(15,2) null | `nominal_tawar` | **Harga satuan** per item (bukan total PO) |
| created_at | timestamp NN | | |

### 4.18 `shipments` (saat ini `pengiriman`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| purchase_order_id | FK→purchase_orders NN, idx | | 1 PO : N (pengiriman ulang) |
| dispute_id | FK→disputes null | [baru] | Diisi bila pengiriman ulang hasil sengketa |
| route | string(50) NN | `jalur_pengiriman` | |
| carrier_name | string(150) NN | `nama_armada_ekspedisi` | |
| vehicle_plate_number | string(20) NN | `no_polisi_armada` | |
| estimated_arrival_date | date NN | `perkiraan_tanggal_tiba` | ETA |
| status | string(30) NN default `in_transit` | | `in_transit`, `arrived` |
| reported_by | FK→users NN | `dilaporkan_oleh` | Vendor |
| created_at | timestamp | | Tambah `updated_at` untuk status `arrived` |

### 4.19 `goods_receipts` (saat ini `penerimaan_barang`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| purchase_order_id | FK→purchase_orders NN, idx | | |
| shipment_id | FK→shipments NN | [baru] | |
| inspected_by | FK→users NN | `check_by` | QC Gudang |
| matched_plate_number | string(20) null | `no_polisi_dicocokkan` | |
| inspected_at | timestamp NN | `tanggal_pemeriksaan` | |
| notes | text null | `catatan` | |
| created_at | timestamp | | |

### 4.20 `goods_receipt_items` (saat ini `penerimaan_barang_item`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| goods_receipt_id | FK→goods_receipts NN | `penerimaan_barang_id` | |
| purchase_order_item_id | FK→purchase_order_items NN, idx | `po_item_id` | |
| received_quantity | decimal(15,3) NN | `jumlah_diterima` | |
| status | string(30) NN | | `accepted`, `rejected` |
| notes | text null | `catatan` | Wajib bila `rejected` |
| rejection_photos | json null | `foto_bukti_penolakan` (string) | Array path; **≥ 1 bila `rejected`**, ≤ 5 MB/berkas; immutable |
| created_at | timestamp | | |

### 4.21 `invoices` (saat ini `invoice`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| purchase_order_id | FK→purchase_orders NN, idx | | 1 PO : N invoice |
| vendor_id | FK→vendors NN, idx | [baru] | Disalin dari `purchase_orders.vendor_id` oleh Service (wajib sama); untuk unique per vendor |
| vendor_invoice_number | string(100) NN | `nomor_invoice_vendor` | **UNIQUE (`vendor_id`, `vendor_invoice_number`)** |
| total_amount | decimal(17,2) NN | `jumlah_tagihan` | Σ `invoice_items.subtotal` |
| file_path | string(500) null | `file_invoice` | |
| invoice_date | date NN | `tanggal_invoice` | |
| matching_status | string(30) NN default `pending`, idx | `status_matching` | `pending`, `matched`, `mismatched` |
| matching_result | json null | [baru] | Detail per item (qty PO / diterima / ditagih, harga) |
| verified_by | FK→users null | `diverifikasi_oleh` | Purchasing/Owner |
| verified_at | timestamp null | `diverifikasi_pada` | |

### 4.22 `invoice_items` [baru]
| Kolom | Tipe | Catatan |
|---|---|---|
| invoice_id | FK→invoices NN | |
| purchase_order_item_id | FK→purchase_order_items NN | Hanya item `accepted` yang belum ditagih |
| quantity | decimal(15,3) NN | |
| unit_price | decimal(15,2) NN | Salinan `purchase_order_items.unit_price` |
| subtotal | decimal(17,2) NN | |

### 4.23 `payments` ✅ (modul 10)
| Kolom | Tipe | Catatan |
|---|---|---|
| uuid | uuid U NN | |
| invoice_id | FK→invoice NN, idx | 1 invoice : N payments |
| payment_number | string(50) U NN | `PAY-YYYY-0001` |
| gateway_order_id | string(100) U NN | `order_id` ke Midtrans: `payment_number` + sufiks acak (database yang di-reset tidak boleh memakai ulang order id) |
| payment_date | timestamp null | Diisi saat berhasil |
| amount | decimal(17,2) NN | Tagihan − credit note `confirmed` − pembayaran `paid` (rupiah bulat, syarat Midtrans) |
| payment_method | string(50) null | `payment_type` dari gateway |
| payment_status | string(30) NN default `pending`, idx | `pending`, `paid`, `failed` |
| reference_number | string(100) null, idx | `transaction_id` Midtrans |
| snap_token | string(100) null | Token Snap untuk melanjutkan pembayaran `pending`; tidak dikirim ke frontend selain saat memulai |
| proof_file | string(500) null | Belum diisi (Midtrans tidak memberi berkas) |
| created_by | FK→users NN | |
| created_at, updated_at | timestamp | |

### 4.24 `disputes` ✅ (modul 9; dulu `sengketa`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| purchase_order_id | FK→purchase_orders NN, idx | [baru] | |
| purchase_order_item_id | FK→purchase_order_items null | [baru] | Sengketa per item (QC) |
| invoice_id | FK→invoices null | | Sengketa 3-Way Matching |
| trigger_type | string(30) NN | [baru] | `goods_mismatch`, `qc_rejected`, `quantity_mismatch`, `amount_mismatch`, `settlement_disagreement` |
| reason | text NN | [baru] | |
| opened_by | FK→users null | `dibuka_oleh` (NN) | Null = dibuka otomatis oleh sistem |
| status | string(30) NN default `open`, idx | | `open`, `awaiting_response`, `in_mediation`, `resolved` |
| resolution_type | string(30) null | [baru] | `reshipment`, `return`, `credit_note` |
| resolution_notes | text null | [baru] | |
| vendor_confirmed_by | FK→users null | [baru] | |
| vendor_confirmed_at | timestamp null | [baru] | Wajib sebelum `resolved` bila penyelesaian butuh Vendor |
| resolved_by | FK→users null | [baru] | Hanya Owner/Manajemen |
| opened_at | timestamp NN | `tanggal_dibuka` | |
| resolved_at | timestamp null | `tanggal_selesai` | |

Setelah `resolved`, baris tidak boleh diubah (dijaga Service + trigger §7).

### 4.25 `dispute_logs` ✅ (modul 9; dulu `log_sengketa`, **immutable**; trigger PostgreSQL `dispute_logs_immutable`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| dispute_id | FK→disputes NN, idx | `sengketa_id` | |
| user_id | FK→users null | (NN) | Null = sistem |
| type | string(30) NN | [baru] | `note`, `status_change`, `evidence`, `chat_snapshot`, `resolution` |
| message | text null | `isi_pesan` | |
| attachment_path | string(500) null | `file_bukti` | |
| created_at | timestamp NN | | |

### 4.26 `credit_notes` ✅ [baru] (modul 9)
| Kolom | Tipe | Catatan |
|---|---|---|
| credit_note_number | string(50) U NN | |
| invoice_id | FK→invoices NN, idx | |
| dispute_id | FK→disputes NN, idx | Satu sengketa dapat > 1 credit note |
| credit_date | date NN | |
| amount | decimal(17,2) NN | Total credit note `confirmed` ≤ `invoices.total_amount` |
| reason | text NN | |
| status | string(30) NN default `draft` | `draft`, `awaiting_vendor_confirmation`, `confirmed`, `rejected` |
| vendor_confirmed_by | FK→users null | |
| vendor_confirmed_at | timestamp null | |
| created_by | FK→users NN | Owner/Manajemen |

### 4.27 `purchase_returns` ✅ [baru] (modul 9)
| Kolom | Tipe | Catatan |
|---|---|---|
| return_number | string(50) U NN | |
| purchase_order_id | FK→purchase_orders NN, idx | |
| dispute_id | FK→disputes NN, idx | |
| return_date | date NN | |
| reason | text NN | |
| status | string(30) NN default `draft` | `draft`, `awaiting_vendor_confirmation`, `confirmed`, `rejected`, `completed` |
| vendor_confirmed_by | FK→users null | |
| vendor_confirmed_at | timestamp null | |
| created_by | FK→users NN | |

### 4.28 `purchase_return_items` ✅ [baru] (modul 9)
| Kolom | Tipe | Catatan |
|---|---|---|
| purchase_return_id | FK→purchase_returns NN | |
| purchase_order_item_id | FK→purchase_order_items NN | |
| goods_receipt_item_id | FK→goods_receipt_items NN | Item yang ditolak QC |
| quantity | decimal(15,3) NN | ≤ kuantitas ditolak |
| notes | text null | |

### 4.29 `settings` (saat ini `pengaturan`)
| Kolom | Tipe | Saat ini | Catatan |
|---|---|---|---|
| group | string(50) NN, idx | `grup` | |
| key | string(100) U NN | `kunci` | |
| value | text null | `nilai` | |
| is_encrypted | boolean NN default false | `terenkripsi` | Kunci API/secret |
| updated_by | FK→users null, nullOnDelete | `diubah_oleh` | |

Kredensial produksi tetap di `.env` (NFR-06); tabel ini hanya untuk konfigurasi yang boleh diubah dari UI.

### 4.30 `notifications` [baru]
Log notifikasi in-app untuk pengguna (staf tenant, vendor, superadmin).
Dipicu oleh event sistem seperti pengajuan PO, penawaran harga baru, kemitraan, pengiriman logistik, inspeksi QC gudang, penagihan/pembayaran, sengketa, serta pendaftaran & verifikasi akun. Seluruh kueri tampilan dan penghitungan belum dibaca wajib menyaring berdasarkan `type` sesuai izin RBAC aktif dan otorisasi `action_url` penerima sehingga notifikasi yang tidak berhak diakses disembunyikan (kecuali pengingat informasi `system` tanpa tautan akses).

| Kolom | Tipe | Catatan |
|---|---|---|
| id | bigIncrements PK | |
| uuid | uuid U NN | Identifier publik untuk API / navigasi |
| user_id | FK→users NN, cascadeOnDelete, idx | Penerima notifikasi |
| type | string(50) NN | `purchase_order`, `negotiation`, `partnership`, `shipment`, `goods_receipt`, `inspection`, `invoice`, `dispute`, `verification`, `employee`, `commodity`, `tenant`, `vendor`, `system` |
| title | string(255) NN | Judul notifikasi (Bahasa Indonesia ramah & kontekstual) |
| message | text NN | Ringkasan pesan notifikasi sesuai peran penerima |
| action_url | string(500) null | URL tujuan saat item ditekan (mis. `/purchase-order/UUID/negosiasi`) |
| data | json null | Payload metadata fleksibel |
| read_at | timestamp null, idx | Null = belum dibaca; waktu = sudah dibaca |
| created_at | timestamp NN | Waktu notifikasi dibuat |
| updated_at | timestamp NN | |

**Index**: `uuid` (unique), `user_id`, `read_at`, `created_at`, composite `[user_id, read_at]`.

## 5. Strategi Migrasi ke Skema Target

Karena migration lama sudah di `main`, refactor dilakukan **per modul** dengan migration baru. Setiap langkah harus membuat aplikasi tetap berjalan dan test lulus.

**Pola per modul**
1. Migration rename: `Schema::rename('komoditas', 'commodities')` lalu `$table->renameColumn('nama_komoditas', 'name')` (satu file per tabel, `down()` membalikkan).
2. Migration tambah/ubah kolom & tabel baru modul tsb (data lama dipindahkan di migration yang sama atau migration data terpisah).
3. Perbarui Model (`$table`, `$fillable`, `casts()`, relasi), Enum, Factory, Seeder, Repository, Resource (key Inggris), Form Request, frontend props, dan test **dalam PR yang sama**.
4. `php artisan migrate:fresh --seed` dan `php artisan test --compact` lulus.
5. Catat di §11.

**Urutan modul (mengikuti ketergantungan FK)**

> Keputusan 2026-11-02: modul 5 dan seterusnya **tidak** memakai PR rename terpisah. Tabel dibuat langsung dengan nama Inggris saat fiturnya dibangun; migration rename hanya dipakai bila tabel lama sudah dipakai kode.
1. ✅ `roles` (+ ubah `buyer` → `purchasing`), `users`
2. `tenants`, `vendors`, `vendor_legal_documents`, `vendor_invitations`, `settings`
3. ✅ `commodity_categories` [baru] → `commodities` (pindahkan `kategori` string ke FK) → `tenant_commodities` [baru]; `vendor_commodity_categories` [baru] **belum**, dikerjakan bersama registrasi vendor ≥ 1 kategori
4. ✅ `partnerships`
5. ✅ `commodity_reference_prices`, `price_predictions`
6. `purchase_orders`, `purchase_order_items`, `negotiation_messages`
7. `shipments`, `goods_receipts`, `goods_receipt_items`
8. `invoices`, `invoice_items` [baru], `payments` [baru]
9. ✅ `disputes`, `dispute_logs`, `credit_notes` [baru], `purchase_returns` [baru], `purchase_return_items` [baru]
10. `tenant_invitations` [baru]

**Perubahan nilai enum** dilakukan di migration data (`UPDATE ... SET status = 'negotiation' WHERE status = 'negosiasi'`) bersamaan dengan perubahan Enum PHP.

## 6. Status & Enum

Nilai lengkap + label UI ada di **PRD §9**. Ringkasan untuk skema:

| Enum (class saat ini → nilai target) | Kolom | Nilai target | Nilai saat ini |
|---|---|---|---|
| `StatusPurchaseOrder` | `purchase_orders.status` | `draft`, `negotiation`, `agreed`, `in_transit`, `partially_received`, `received`, `invoiced`, `ready_to_pay`, `paid`, `completed`, `cancelled` | `draft`, `menunggu_tanggapan`*, `negosiasi`, `disepakati`, `dalam_pengiriman`, `diterima_gudang`, `ditagih`, `lunas`, `dibatalkan`, `sengketa`* |
| `StatusKerjaSama` | `partnerships.status` | `pending`, `agreed`, `rejected`, `cancelled`, `blocked` | `diajukan`, `aktif`, `ditolak`, `berakhir` |
| `StatusSengketa` | `disputes.status` | `open`, `awaiting_response`, `in_mediation`, `resolved` | `terbuka`, `dalam_mediasi`, `selesai` |
| `StatusUndanganVendor` [baru] | `vendor_invitations.status` | `pending`, `accepted`, `expired`, `cancelled` | `pending`, `terdaftar` (string tanpa Enum) |
| `StatusTenantInvitation` [baru] | `tenant_invitations.status` | `pending`, `accepted`, `declined`, `expired` | — (tabel baru) |
| [baru] | `purchase_order_items.negotiation_status` | `pending`, `countered`, `agreed`, `removed` | `menunggu` |
| [baru] | `goods_receipt_items.status` | `accepted`, `rejected` | (string bebas) |
| [baru] | `invoices.matching_status` | `pending`, `matched`, `mismatched` | `pending` |
| [baru] | `payments.payment_status` | `pending`, `paid`, `failed` | — |
| [baru] | `credit_notes.status` | `draft`, `awaiting_vendor_confirmation`, `confirmed`, `rejected` | — |
| [baru] | `purchase_returns.status` | `draft`, `awaiting_vendor_confirmation`, `confirmed`, `rejected`, `completed` | — |
| [baru] | `disputes.trigger_type` | `goods_mismatch`, `qc_rejected`, `quantity_mismatch`, `amount_mismatch`, `settlement_disagreement` | — |
| [baru] | `disputes.resolution_type` | `reshipment`, `return`, `credit_note` | — |
| [baru] | `tenants/vendors/vendor_legal_documents.verification_status` | `pending`, `approved`, `rejected` | `pending` |

\* Dihapus dari enum PO (PRD Q-15). Status PO dan status sengketa terpisah; PO "dibekukan" = punya sengketa yang belum `resolved`.

Transisi status hanya di **Service** (RULES §9.2). Diagram transisi: PRD §9.1 (PO) dan §9.3 (sengketa).

## 7. Immutability

Tabel/baris berikut tidak boleh di-UPDATE/DELETE (PRD BR-17):

| Objek | Jenis | Penjagaan |
|---|---|---|
| `negotiation_messages` | Seluruh tabel | Hanya `created_at`; Model `const UPDATED_AT = null`; Repository tanpa update/delete; trigger DB |
| `dispute_logs` | Seluruh tabel | Sama seperti di atas |
| `goods_receipt_items.rejection_photos` | Kolom | Service tidak pernah mengubah; file tidak dihapus dari storage |
| `disputes` berstatus `resolved` | Baris | Service menolak perubahan; trigger DB (cek `OLD.status = 'resolved'`) |
| `credit_notes`, `purchase_returns` berstatus `confirmed` | Baris | Service menolak perubahan (kecuali retur `confirmed` → `completed`) |
| Harga di `purchase_order_items` setelah PO `agreed` | Kolom | Service + Policy (PO terkunci) |

Trigger PostgreSQL untuk tabel immutable penuh, di migration terpisah:

```php
DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION reject_update_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table % is immutable', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER dispute_logs_immutable
BEFORE UPDATE OR DELETE ON dispute_logs
FOR EACH ROW EXECUTE FUNCTION reject_update_delete();
SQL);
```
- Ulangi untuk `negotiation_messages`. `down()` wajib `DROP TRIGGER` lalu `DROP FUNCTION` bila tidak dipakai tabel lain.
- Trigger dibuat **setelah** migration rename tabel terkait.
- Seeder hanya INSERT; `migrate:fresh` men-drop tabel sehingga aman.

## 8. Seeder

### 8.1 Prinsip
- **Idempotent**: `updateOrCreate`/`firstOrCreate` dengan kunci unik (`roles.id`, `commodities.sku`, `users.email`, `po_number`).
- **Deterministik**: tanpa `rand()` tanpa seed; tren harga memakai rumus tetap.
- **Reference seeder** (selalu jalan) vs **demo seeder** (hanya `local`/`testing`).
- Seeder tidak memanggil API BI atau payment gateway; harga dummy diberi `source = 'seeder'`.
- Akun demo memakai password dev `password` (di-hash). Jangan commit password asli.
- Transisi status pada data demo dibuat lewat nilai akhir yang **konsisten** (mis. PO `agreed` punya `locked_at`, semua item `agreed`, `unit_price` & `subtotal` terisi).

### 8.2 Urutan di `DatabaseSeeder`

| Urutan | Seeder (saat ini) | Jenis | Isi target |
|---|---|---|---|
| 1 | `RoleSeeder` | reference | 6 role; id 2 = `purchasing` |
| 2 | `CommodityCategorySeeder` [baru] ⚠️ | reference | Kategori master (Pangan Pokok, Bumbu & Rempah, …); dipakai pemetaan kategori saat impor komoditas BI |
| 3 | ~~`KomoditasSeeder`~~ (dihapus 2026-11-19) | — | Komoditas tidak di-seed. Superadmin mengimpor dari PIHPS BI (Master Komoditas → **Impor dari BI**); seeder demo yang butuh komoditas/PO dilewati bila belum ada |
| 4 | `PerusahaanBuyerSeeder` | demo | 1 Tenant `approved` (+ 1 `pending` untuk uji verifikasi ⚠️) |
| 5 | `VendorSeeder` | demo | 3 vendor: 2 `approved`, 1 `pending`; + kategori komoditas |
| 6 | `UserSeeder` | demo | Akun §8.3 |
| 7 | `DokumenLegalitasVendorSeeder` | demo | NPWP + SIUP tiap vendor (path dummy) |
| 8 | `TenantCommoditySeeder` [baru] ⚠️ | demo | Aktivasi komoditas untuk Tenant demo |
| 9 | `KerjaSamaSeeder` | demo | 2 mitra `agreed`, 1 `pending`, 1 `blocked` |
| 10 | `HargaReferensiKomoditasSeeder` | demo | ±90 hari histori per komoditas |
| 11 | `PrediksiHargaSeeder` | demo | 1 batch prediksi 30 hari per komoditas (regresi atas data dummy, tanpa memanggil price service) |
| 12 | `PurchaseOrderSeeder` | demo | Skenario §8.4 + item + pesan negosiasi |
| 13 | `PengirimanSeeder` | demo | Untuk PO ≥ `in_transit` (+ 1 pengiriman ulang) |
| 14 | `PenerimaanBarangSeeder` | demo | Item `accepted` + 1 item `rejected` berfoto |
| 15 | `InvoiceSeeder` | demo | Invoice + `invoice_items`; 1 `matched`, 1 `mismatched` |
| 16 | `PaymentSeeder` [baru] | demo | 1 `paid`, 1 `failed` |
| 17 | `SengketaSeeder` | demo | Sengketa per pemicu QC & matching + `dispute_logs`; 1 `resolved` dengan credit note, 1 dengan retur |

### 8.3 Akun demo (`UserSeeder`)

| Email | Role | Keterangan |
|---|---|---|
| `superadmin@pagora.test` | superadmin | Platform |
| `owner@pagora.test` | owner | Tenant demo |
| `manajemen@pagora.test` | manajemen | Tenant demo |
| `buyer@pagora.test` | purchasing | Tenant demo (email lama dipertahankan agar tidak memutus akun dev) ⚠️ |
| `qc@pagora.test` | qc_gudang | Tenant demo |
| `vendor1@pagora.test`, `vendor2@pagora.test` | vendor | Vendor `approved`, mitra `agreed` |
| `vendor3@pagora.test` | vendor | Vendor `pending` (uji verifikasi) |
| `blokir@pagora.test` | vendor | `is_active = false` (uji login ditolak) |

### 8.4 Skenario PO demo (`PurchaseOrderSeeder`)

Minimal satu PO per status: `draft`, `negotiation` (dengan pesan & 1 item `countered`), `agreed`, `in_transit`, `partially_received` (dengan sengketa item terbuka), `received`, `invoiced`, `ready_to_pay`, `paid`, `completed`, `cancelled` (termasuk 1 karena semua item `removed`). Setiap PO memiliki ≥ 2 item.

### 8.5 Harga Pagu di seeder
Gunakan Service yang sama dengan aplikasi. Rumus **sementara** (keputusan §12 no. 1): `recommended_ceiling_price = predicted_price × 1.05`. Margin 5% belum final dan perlu validasi, jadi simpan margin sebagai satu konstanta/konfigurasi di Service (bukan angka tersebar) dengan komentar `// TODO: validasi margin Harga Pagu`.

## 9. Prosedur Menambah/Mengubah Tabel atau Kolom

1. **Baca** PRD (FR/BR terkait) dan bagian tabel di dokumen ini.
2. **Cek kondisi nyata** repo: `database/migrations`, `app/Models`, `app/Enums`, `database/seeders`, `database/factories`. Bila berbeda dari dokumen ini, **laporkan selisihnya**; jangan menimpa diam-diam.
3. **Buat migration baru** (`php artisan make:migration ...`). Jangan edit migration yang sudah di `main`. Edit langsung hanya bila migration baru di branch sendiri dan belum di-push.
4. `down()` wajib membalikkan perubahan.
5. **Perbarui Model**: `$table`, `$fillable`, `casts()` (enum, json, decimal, date), relasi, `SoftDeletes` bila perlu.
6. **Perbarui Enum** di `app/Enums` dan migration data bila nilai berubah.
7. **Perbarui Factory & Seeder**; tetap idempotent dan urutan §8.2 utuh.
8. **Perbarui Policy / Repository / Service / Resource / Form Request / frontend** sesuai `RULES.md`.
9. **Verifikasi**: `php artisan migrate:fresh --seed`, `php artisan migrate:rollback` sekali, dan `php artisan test --compact`.
10. **Perbarui dokumen ini** (§2, §3, §4, §6, §8) dan tambahkan baris di **§11**. Bila mengubah model data, perbarui juga PRD §8.
11. Commit di branch `feat/...` format `feat : ...`, lalu Pull Request.

### Larangan
- Jangan hard delete data transaksi atau mengubah data immutable (§7).
- Jangan menambah tabel/kolom di luar PRD tanpa menandainya ⚠️ dan memberi tahu user.
- Jangan memakai `enum()` DB; gunakan string + PHP Enum.
- Jangan menaruh transisi status, 3-Way Matching, atau scoping Tenant di seeder/controller.
- Jangan menghapus kolom/tabel sebelum memeriksa seluruh FK dan pemakaian di kode.
- Jangan membuat nama tabel/kolom berbahasa Indonesia baru.

## 10. Aturan 3-Way Matching

Dijalankan per **invoice**, per **item** (`invoice_items`):

1. **PO**: `purchase_order_items.quantity` dan `unit_price` (harga terkunci).
2. **Gudang**: Σ `goods_receipt_items.received_quantity` berstatus `accepted` untuk item tsb, dikurangi kuantitas yang sudah ditagih invoice lain.
3. **Invoice**: `invoice_items.quantity`, `unit_price`, `subtotal`.

Cocok bila untuk setiap item: `invoice_items.quantity ≤ kuantitas diterima yang belum ditagih`, `invoice_items.unit_price = purchase_order_items.unit_price`, dan `invoices.total_amount = Σ invoice_items.subtotal`.

- Hasil detail disimpan di `invoices.matching_result` (JSON).
- Cocok → `matching_status = matched`, PO → `ready_to_pay`.
- Gagal → `matching_status = mismatched`, buat `disputes` (`trigger_type` = `quantity_mismatch` / `amount_mismatch`) + `dispute_logs` (`type = status_change`); **status PO tidak diubah** (PRD BR-14).
- Nominal yang dibayar = `total_amount` − Σ `credit_notes.amount` berstatus `confirmed` (BR-26).
- Toleransi selisih: **0** untuk tahap awal (keputusan §12 no. 2); selisih sekecil apa pun → `mismatched`.

## 11. Changelog Skema

| Tanggal | Perubahan | Oleh |
|---|---|---|
| 2026-10-21 | Draf awal 18 tabel dari ERD + SKPL | — |
| 2026-10-21 | Tambah role `owner` | — |
| 2026-10-21 | Migration diselaraskan ke ERD final (nama kolom Indonesia, `uuid` di semua tabel). `role.id`: 1 superadmin, 2 buyer, 3 qc_gudang, 4 vendor, 5 manajemen, 6 owner | — |
| 2026-10-27 | Tabel `pengaturan` (konfigurasi sistem) | — |
| 2026-10-30 | Tabel `undangan_vendor` | — |
| 2026-10-31 | **Dokumen diselaraskan ke PRD rev. 5** (skema target, belum dimigrasikan): penamaan Inggris; role `buyer` → `purchasing`; tabel baru `commodity_categories`, `tenant_commodities`, `vendor_commodity_categories`, `invoice_items`, `payments`, `credit_notes`, `purchase_returns`, `purchase_return_items`, `tenant_invitations` ⚠️; kolom baru di `tenants`, `vendors`, `partnerships`, `purchase_orders`, `purchase_order_items`, `negotiation_messages`, `shipments`, `goods_receipts`, `invoices`, `disputes`, `dispute_logs`; enum Inggris; hapus `tipe_paket`; strategi migrasi per modul (§5) | — |
| 2026-10-31 | Keputusan teknis §12: `tenant_invitations` disetujui; status `vendor_invitations` = `pending`/`accepted`/`expired`/`cancelled`; `invoices.vendor_id` [baru] + UNIQUE (`vendor_id`, `vendor_invoice_number`); prosedur hapus `vendors.dokumen_legalitas`; class baru berbahasa Inggris; Harga Pagu sementara × 1.05; toleransi matching 0; refactor bertahap per PR | — |
| 2026-10-31 | **Modul 1 selesai**: `role` → `roles` (`name`, `description`), nilai `buyer` → `purchasing`; `users`: `nama_lengkap` → `name`, `perusahaan_id` → `tenant_id`, `status_aktif` → `is_active` + index `role_id`/`tenant_id`/`vendor_id`. Migration `2026_10_31_120942_*`, `2026_10_31_120943_*`. `session.lifetime` default 30 menit, Ingat Saya 30 hari (`auth.guards.web.remember`) | — |
| 2026-11-02 | **RBAC hybrid** (PRD Q-38): tabel baru `permissions` + `permission_role`, migration `2026_11_02_200001_*`, `PermissionSeeder` (20 permission) | — |
| 2026-11-02 | **Modul 4 selesai**: `kerja_sama` → `partnerships` (`tenant_id`, `vendor_id`, `status`, `rejection_reason`; kolom baru `requested_by` default `tenant`, `block_reason`, `blocked_by`, `blocked_at`); status `diajukan/aktif/ditolak/berakhir` → `pending/agreed/rejected/cancelled` + `blocked`. Blokir per Tenant (UC-19) belum dipindah dari `vendors.block_*` | — |
| 2026-11-01 | **Modul 3 selesai**: `commodity_categories` [baru] (kategori dari `komoditas.kategori` dipindah ke FK `commodity_category_id`, kolom lama dihapus); `komoditas` → `commodities` (`name`, `unit`, `default_shrinkage_tolerance`, `api_reference_code`, `specification`, `is_active`); `tenant_commodities` [baru] (Tenant lama otomatis mengaktifkan semua komoditas aktif). `vendor_commodity_categories` ditunda | — |
| 2026-11-03 | Tabel `notifications` [baru] untuk in-app notification bell menu & log notifikasi pengguna (UC-23, FR-43) | — |
| 2026-11-05 | **Modul 6 (`shipments`) selesai**: `pengiriman` → `shipments` (`route`, `carrier_name`, `vehicle_plate_number`, `estimated_arrival_date`, `reported_by` NOT NULL; kolom baru `dispute_id` FK nullable ke `sengketa`, `updated_at`, index `purchase_order_id` & `status`); nilai status `in_transit` / `arrived` (`StatusPengiriman`); permission `pengiriman.view_any` & `pengiriman.create` (UC-14, FR-22, FR-23) | — |
| 2026-11-05 | **Modul 7 (`goods_receipts`, `goods_receipt_items`) + kolom sengketa QC selesai**: `penerimaan_barang` → `goods_receipts` (`shipment_id` FK ke `shipments`, `inspected_by`, `matched_plate_number`, `inspected_at`, `notes`); `penerimaan_barang_item` → `goods_receipt_items` (`goods_receipt_id`, `purchase_order_item_id`, `received_quantity`, `status` `accepted`/`rejected`, `notes`, `rejection_photos` JSON array immutable); tambah kolom `purchase_order_id`, `purchase_order_item_id`, `trigger_type`, `reason` di `sengketa` dan `type` di `log_sengketa`; permission `penerimaan_barang.view_any` & `penerimaan_barang.create` (UC-15, FR-24..26, BR-09, BR-10, BR-17) | — |
| 2026-11-16 | Tambah kolom `phone` di tabel `tenants` (string(30) nullable) untuk nomor telepon perusahaan pembeli (PRD UC-01, FR-01) | — |
| 2026-11-17 | Tambah kolom `is_pkp` di tabel `vendors` (boolean default false) untuk status PKP (PPN / Non PPN), serta tipe dokumen `sppkp` dan `akta` di `vendor_legal_documents` (PRD UC-02, FR-02) | — |
| 2026-11-18 | Tambah kolom `business_entity` di tabel `vendors` (string(30) default `pt`) untuk Bentuk Badan Usaha (`pt`, `cv`, `firma`, `koperasi`, `perorangan`), serta pemisahan tipe dokumen `akta` (Akta Pendirian) dan `sk_kemenkumham` (SK Kemenkumham) di `vendor_legal_documents` (Wajib bila badan hukum, disembunyikan bila Perorangan/UD) | — |
| 2026-11-19 | Drop constraint UNIQUE pada `tenants.tax_number` via migration 2026_11_19_000001 untuk skenario kantor cabang; implementasi `RegistrationSecurityGuardService` (Pre-Registration Blacklist Guard & Pending Spam Guard) serta sistem peringatan flag duplikasi dokumen legalitas untuk Admin Verifikator (Tenant & Vendor) | — |
| 2026-11-19 | **Modul 5 selesai**: `harga_referensi_komoditas` → `commodity_reference_prices` (`commodity_id`, `date`, `price`, `source` `bank_indonesia`/`seeder`; UNIQUE (`commodity_id`, `date`, `source`) untuk upsert sinkronisasi BI); `prediksi_harga` → `price_predictions` (`commodity_id`, `prediction_date`, `predicted_price`, `recommended_ceiling_price`, `calculated_at`; index tambahan (`commodity_id`, `calculated_at`) untuk batch terbaru). Migration `2026_11_19_083605_*`, `2026_11_19_083606_*`. Permission `harga_pagu.view_any` (default owner, purchasing). `api_reference_code` = kode PIHPS (`com_N`), dipilih dari daftar BI di form Komoditas (unik per komoditas aktif) atau lewat **Impor dari BI**; `KomoditasSeeder` dihapus. Data dari price service (jenis harga 3 = Pedagang Besar) (UC-11, FR-15, FR-16) | — |
| 2026-11-19 | **Negosiasi per item (FR-19..21)**: `chat_negosiasi` → `negotiation_messages` (`sender_id`, `message`, `offer_amount` = harga satuan; kolom baru `purchase_order_item_id` FK nullable ke `po_item`, `type`; index (`purchase_order_id`, `id`) untuk polling) + trigger immutable PostgreSQL `reject_update_delete()`; `po_item`: kolom baru `estimated_unit_price` (NN, diisi dari `harga_satuan_po` lama), `harga_satuan_po` & `subtotal` nullable, `status_item` `menunggu` → `pending` + index. Migration `2026_11_19_110016_*`, `2026_11_19_110017_*`, `2026_11_19_110050_*`. Rename `purchase_order`/`po_item` tetap di modul 6 | — |
| 2026-11-19 | **Modul 9 selesai (Sengketa, Credit Note, Retur — UC-18, FR-38, FR-40..42)**: `sengketa` → `disputes` (`dibuka_oleh` → `opened_by` nullable = sistem, `tanggal_dibuka` → `opened_at`, `tanggal_selesai` → `resolved_at`, `reason` NOT NULL; kolom baru `resolution_type`, `resolution_notes`, `vendor_confirmed_by`, `vendor_confirmed_at`, `resolved_by`, index `invoice_id`); status `terbuka/dalam_mediasi/selesai` → `open/in_mediation/resolved` + `awaiting_response`; `log_sengketa` → `dispute_logs` (`sengketa_id` → `dispute_id`, `isi_pesan` → `message`, `file_bukti` → `attachment_path`, `user_id` nullable = sistem); tabel baru `credit_notes`, `purchase_returns`, `purchase_return_items` (+`uuid`, `timestamps`); trigger PostgreSQL `dispute_logs_immutable` dan `disputes_resolved_immutable`. Nomor dokumen otomatis `CN-YYYY-0001` / `RTR-YYYY-0001`. Alur: Owner/Manajemen mengajukan penyelesaian (dokumen langsung `awaiting_vendor_confirmation`, status `draft` belum dipakai) → Vendor konfirmasi/tolak → Owner/Manajemen menetapkan `resolved`; retur `confirmed` → `completed` ditandai **Vendor**. Invoice `mismatched` dapat **diverifikasi ulang** setelah semua sengketanya `resolved`: cocok bila `total_amount` − Σ credit note `confirmed` = Σ min(qty ditagih, qty diterima) × harga PO. Permission baru `sengketa.resolve` (owner, manajemen) dan `sengketa.respond` (vendor). Migration `2026_11_19_150001_*` s.d. `2026_11_19_150006_*` | — |
| 2026-11-20 | **Modul 10 selesai (Pembayaran Midtrans — UC-17 langkah 5–7, FR-29, FR-39, BR-13, BR-26, NFR-04)**: tabel baru `payments` (`uuid`, `gateway_order_id` unik, `snap_token`, `timestamps`; nomor `PAY-YYYY-0001`). Midtrans Snap lewat HTTP client Laravel (tanpa paket baru); `.env`: `MIDTRANS_MERCHANT_ID`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION` (`false` = Sandbox; `true` = Production dengan kode yang sama). Pembayaran dimulai Owner/Purchasing hanya bila invoice `matched`, PO `ready_to_pay`, tanpa sengketa terbuka; jumlah = tagihan − credit note `confirmed` − pembayaran `paid`. Notifikasi Midtrans `POST /pembayaran/midtrans/notifikasi` (publik, tanpa CSRF) diverifikasi `signature_key` (SHA512) dan jumlahnya; `settlement`/`capture` → `paid`, `deny`/`cancel`/`expire`/`failure` → `failed` (boleh dicoba lagi), `paid` tidak pernah berubah. Semua invoice PO lunas → PO `lunas`. Tombol tutup Snap memanggil `POST /pembayaran/{uuid}/sinkron` (status API Midtrans) agar tetap sinkron tanpa URL publik. Migration `2026_11_20_100001_*` | — |
| 2026-12-09 | Tambah kolom alamat terstruktur (`city` string(100) nullable, `province` string(100) nullable + index, `postal_code` string(10) nullable) pada tabel `tenants` dan `vendors` beserta backfill dari kolom `address` eksisting untuk mendukung input wajib alamat jalan, kota/kabupaten, provinsi (38 provinsi resmi di Indonesia), dan kode pos 5 digit pada registrasi & pembaruan profil perusahaan (PRD UC-01, UC-02, UC-07, FR-01, FR-02, FR-08) | — |
| 2026-12-10 | Penyelarasan akses & visibilitas tabel `notifications` (`PRD` UC-23, FR-43): pendokumentasian seluruh nilai `type` aktif (`shipment`, `goods_receipt`, `inspection`, `invoice`, `dispute`, `employee`, `commodity`, `tenant`, `vendor`), filter berbasis izin RBAC & akses `action_url` untuk menyembunyikan notifikasi yang tidak berhak diakses pengguna, serta perbaikan target tautan & copywriting ramah per role; tidak ada perubahan struktur kolom DB | — |
| 2026-12-13 | Tambah kolom opsional `logo_path` (`string(500) nullable`) pada tabel `tenants` dan `vendors` untuk unggah logo perusahaan (PNG/JPG/WEBP, maks 2 MB) pada registrasi dan profil perusahaan serta kop surat dokumen PDF resmi | - |

## 12. Keputusan Teknis (2026-10-31)

| No. | Hal | Keputusan |
|---|---|---|
| 1 | Rumus Harga Pagu | Sementara `predicted_price × 1.05`. Margin 5% **belum final** dan perlu validasi (§8.5) |
| 2 | Toleransi 3-Way Matching | **0** untuk tahap awal; selisih sekecil apa pun diperiksa (§10) |
| 3 | `tenant_invitations` | **Disetujui** untuk undangan staf UC-03 (§4.8) |
| 4 | Status `vendor_invitations` | `pending`, `accepted`, `expired`, `cancelled`, disesuaikan dengan kode yang ada (§4.7) |
| 5 | `vendors.dokumen_legalitas` | Pindahkan data ke `vendor_legal_documents`, verifikasi, lalu hapus kolom lama (§4.4) |
| 6 | Nama class tabel baru | **Bahasa Inggris**: `CreditNote`, `Payment`, `PurchaseReturn`, dst. (§1, §2) |
| 7 | Nomor invoice vendor | Unik per vendor: **UNIQUE (`vendor_id`, `vendor_invoice_number`)**; `invoices.vendor_id` ditambahkan (§4.21) |
| 8 | Strategi refactor | **Bertahap, satu modul per PR** sesuai urutan §5 |

Tidak ada pertanyaan teknis yang terbuka. Yang masih perlu ditindaklanjuti: validasi margin Harga Pagu (no. 1).
