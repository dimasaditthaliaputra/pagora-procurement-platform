<p align="center">
  <img src="resources/assets/logo/logo.png" alt="Logo PAGORA" width="76" />
</p>

<h1 align="center">PAGORA</h1>

<p align="center">
  Aplikasi web <em>e-procurement</em> B2B untuk pengadaan bahan baku industri yang mengintegrasikan acuan Harga Pagu, negosiasi per item, pelacakan pengiriman, inspeksi <em>Quality Control</em>, penanganan sengketa, verifikasi tagihan melalui <em>3-Way Matching</em>, dan pembayaran Midtrans.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/PHP-8.3%2B-777BB4?style=flat-square&logo=php&logoColor=white" alt="PHP 8.3+" />
  <img src="https://img.shields.io/badge/Laravel-13.x-FF2D20?style=flat-square&logo=laravel&logoColor=white" alt="Laravel 13.x" />
  <img src="https://img.shields.io/badge/Inertia.js-v3-9553E9?style=flat-square&logo=inertia&logoColor=white" alt="Inertia.js v3" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/PostgreSQL-pgsql-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
</p>

---

## Daftar Isi

1. [Ringkasan Aplikasi](#ringkasan-aplikasi)
2. [Fitur Utama](#fitur-utama)
3. [Tangkapan Layar Aplikasi](#tangkapan-layar-aplikasi)
4. [Technology Stack](#technology-stack)
5. [Arsitektur dan Struktur Direktori](#arsitektur-dan-struktur-direktori)
6. [Instalasi dan Konfigurasi](#instalasi-dan-konfigurasi)
7. [Pengujian Aplikasi](#pengujian-aplikasi)
8. [Deployment](#deployment)
9. [Dokumentasi Terkait dan Lisensi](#dokumentasi-terkait-dan-lisensi)

---

## Ringkasan Aplikasi

### Latar Belakang

Proses pengadaan bahan baku antar-perusahaan (*business-to-business* / B2B) melibatkan koordinasi lintas fungsi antara tim pembelian (*purchasing*), pemasok (*vendor*), penerimaan gudang (*Quality Control*), manajemen, dan pemilik perusahaan. Tanpa sistem terintegrasi, informasi harga acuan, riwayat negosiasi, dokumen pengiriman, berita acara inspeksi, dan tagihan sering tersimpan secara terpisah sehingga menyulitkan pengendalian biaya maupun audit transaksi.

### Permasalahan yang Ditangani

- **Keterbatasan acuan harga saat penyusunan PO:** tim pembelian memerlukan referensi harga pasar historis dan proyeksi harga agar batas penawaran dapat ditentukan secara objektif.
- **Fragmentasi data operasional:** dokumen *Purchase Order* (PO), data armada pengiriman, hasil inspeksi gudang, dan *invoice* vendor perlu saling terhubung agar rekonsiliasi dapat dilakukan secara konsisten.
- **Penanganan sengketa mutu barang:** penolakan item akibat ketidaksesuaian fisik atau kualitas harus terdokumentasi beserta bukti foto sebelum proses pembayaran dapat dilanjutkan.

### Tujuan Pengembangan

PAGORA dikembangkan sebagai platform *e-procurement* B2B terpusat untuk:

1. Menyediakan acuan Harga Pagu berbasis data harga pangan Bank Indonesia (PIHPS) guna mendukung pengambilan keputusan pembelian.
2. Mendokumentasikan siklus transaksi pengadaan secara berurutan mulai dari kemitraan, pembuatan PO, negosiasi, pengiriman, inspeksi QC, sengketa, verifikasi tagihan, hingga pembayaran.
3. Menerapkan pemisahan hak akses berbasis peran (*Role-Based Access Control* / RBAC) serta isolasi data antar-organisasi (*multi-tenant*).

### Target Pengguna dan Pembagian Hak Akses

Aplikasi menerapkan enam peran tetap yang didefinisikan pada `app/Enums/RoleName.php` dan ditegakkan melalui Laravel Policy:

| Peran | Nilai Sistem | Tanggung Jawab Utama |
| :--- | :--- | :--- |
| **Superadmin** | `superadmin` | Memverifikasi pendaftaran perusahaan pembeli (*tenant*) dan dokumen legalitas vendor, mengelola katalog komoditas global, mengatur peran dan akses, mengelola pengguna lintas organisasi, serta mengubah pengaturan aplikasi. |
| **Owner** | `owner` | Memantau ringkasan pengadaan perusahaan, mengakses analitik Harga Pagu, mengelola profil perusahaan dan pengguna internal, memverifikasi tagihan, serta melakukan pembayaran. |
| **Manajemen** | `manajemen` | Mengawasi aspek operasional dan kemitraan, meninjau serta menyelesaikan sengketa, dan mengelola akun peran `purchasing` serta `qc_gudang`. |
| **Purchasing** | `purchasing` | Memantau Harga Pagu, menyusun dan mengelola PO, menjalankan negosiasi harga per item bersama vendor, serta memverifikasi kelayakan tagihan. |
| **QC Gudang** | `qc_gudang` | Memeriksa armada yang tiba di gudang, melakukan inspeksi fisik penerimaan barang, mengunggah bukti foto kerusakan, dan mencatat penolakan item yang membuka Log Sengketa. |
| **Vendor** | `vendor` | Mengelola dokumen legalitas, meninjau undangan kerja sama, menanggapi negosiasi PO, melaporkan pengiriman armada, menerbitkan *invoice*, dan memantau proses sengketa. |

---

## Fitur Utama

Seluruh modul berikut didokumentasikan berdasarkan implementasi aktual pada kode sumber repository.

### 1. Autentikasi dan Onboarding

- Pendaftaran perusahaan pembeli melalui `/register` dan pendaftaran vendor melalui `/register/vendor` dengan mekanisme validasi keamanan (`RegistrationSecurityGuardService`).
- Autentikasi berbasis Laravel Fortify dan opsi masuk menggunakan Google OAuth 2.0 (`laravel/socialite`).
- Aktivasi akun menggunakan kode OTP melalui email (`OtpService`) serta alur lupa dan reset kata sandi.
- Pembatasan akses di `HandleInertiaRequests` agar hanya akun aktif dengan perusahaan berstatus disetujui (*approved*) yang diperlakukan sebagai sesi terautentikasi.

### 2. Dashboard dan Navigasi

- Enam tampilan dashboard yang disesuaikan dengan peran pengguna (`Superadmin`, `Owner`, `Manajemen`, `Purchasing`, `QC Gudang`, dan `Vendor`).
- Sidebar navigasi (`AppSidebar.jsx`) yang menyaring menu secara dinamis berdasarkan `auth.can`, dilengkapi pencarian menu dan mode ciut (*collapsible icon*).
- Baris header (`DashboardLayout.jsx`) yang memuat navigasi breadcrumb atau tab `Dashboard` dan `Dashboard Analitik` (khusus peran berakses Harga Pagu), tombol **Buku Panduan** yang membuka dokumen PDF di tab baru melalui `/files/docs/pagora-manual-book.pdf`, pengalih tema (`ThemeToggle`), serta pusat notifikasi (`NotificationBell` dan halaman `/notifikasi`).

### 3. Analitik Harga dan Perhitungan Harga Pagu

- Integrasi dengan layanan pendamping pada Git submodule `pagora-price-service` (`PriceServiceClient`, `PricePredictionService`) untuk mengambil data harga pangan Bank Indonesia (PIHPS) dan proyeksi harga 30 hari.
- Halaman `/analitik-harga` yang menampilkan grafik tren historis, prediksi harga, dan rekomendasi Harga Pagu beserta opsi pembaruan data.
- Penjadwalan sinkronisasi harian melalui command `harga-pagu:sync` pada pukul 08:00 `Asia/Jakarta` (`routes/console.php`).
- Informasi Harga Pagu bersifat internal bagi sisi pembeli (`owner` dan `purchasing`) dan tidak ditampilkan kepada vendor.

### 4. Purchase Order dan Negosiasi

- Pengelolaan siklus PO pada `/purchase-order` meliputi pembuatan, penyuntingan draf, pembatalan, dan penghapusan draf dengan pencarian, filter, serta pengurutan berbasis server (*server-side*).
- Modul negosiasi harga per item pada `/purchase-order/{uuid}/negosiasi` (`NegotiationController`) yang mendukung pembaruan pesan secara berkala (`use-negotiation-polling`).
- Penguncian harga dan parameter PO setelah seluruh item aktif mencapai kesepakatan.

### 5. Pengiriman dan Inspeksi Quality Control

- Pelaporan mandiri oleh vendor melalui `/pengiriman` (`PengirimanController`) mencakup informasi armada, plat nomor, jalur pengiriman, dan estimasi waktu tiba (ETA), disertai konfirmasi kedatangan.
- Antrean inspeksi barang tiba pada `/inspeksi-qc` (`PenerimaanBarangController`) untuk mencatat kuantitas diterima dan ditolak, mencocokkan plat armada, serta mengunggah bukti foto.
- Halaman khusus laporan kerusakan untuk memantau ketidaksesuaian fisik maupun mutu barang.

### 6. Log Sengketa dan Mediasi

- Pencatatan sengketa pada `/log-sengketa` (`SengketaController`, `DisputeResolutionService`) baik yang dipicu otomatis oleh penolakan item QC maupun secara manual.
- Galeri bukti foto, panel penyelesaian, dialog keputusan mediasi, serta keputusan pengiriman ulang (*reshipment*).
- Ekspor dokumen penyelesaian sengketa dalam format PDF menggunakan `barryvdh/laravel-dompdf` (`SengketaPdfExporter`).

### 7. Verifikasi Tagihan melalui 3-Way Matching

- Penerbitan dan pratinjau *invoice* oleh vendor melalui `/invoice` (`InvoiceController`).
- Pemeriksaan kelayakan tagihan pada `/verifikasi-tagihan` (`VerifikasiTagihanController`) yang mencocokkan data antara PO, penerimaan barang gudang, dan *invoice* vendor secara otomatis sebelum tagihan dinyatakan sesuai untuk dibayar.

### 8. Integrasi Pembayaran Midtrans

- Pemrosesan pembayaran transaksi yang telah lolos verifikasi melalui Midtrans Snap (`/pembayaran`, `PembayaranController`, `PaymentService`, `MidtransClient`), termasuk pemilihan metode pembayaran.
- Endpoint webhook `POST /pembayaran/midtrans/notifikasi` tanpa sesi web dan diverifikasi menggunakan tanda tangan (*signature*) Midtrans untuk memperbarui status pembayaran.

### 9. Kemitraan, Master Data, dan Pengaturan

- Pengelolaan Mitra Industri (`/manajemen/mitra-industri`), Rekanan Vendor (`/master/vendor`), Calon Mitra dan undangan kerja sama (`/kerja-sama`).
- Verifikasi tenant (`/master/tenant/verifikasi-dokumen`) dan verifikasi dokumen legalitas vendor (`/master/vendor/verifikasi-dokumen`).
- Pengelolaan master komoditas (`/master/komoditas`), pengguna internal (`/manajemen/pengguna`), peran dan hak akses (`/manajemen/role-akses`), profil pengguna (`/profil`), profil perusahaan (`/manajemen/perusahaan`), serta pengaturan aplikasi (`/pengaturan`).

### 10. Halaman Publik

- Landing page utama (`/`) yang menjelaskan fitur, alur kerja, peran pengguna, dan mekanisme keamanan data.
- Halaman Syarat dan Ketentuan (`/syarat-dan-ketentuan`) yang sumber isinya dibaca dari `docs/terms-and-conditions.json`.
- Penyajian berkas publik melalui `/files/{path}` (`PublicFileController`) untuk direktori yang diizinkan (`avatar`, `pengaturan`, `company-logos`, dan `docs`).

---

## Tangkapan Layar Aplikasi

Gambar berikut merupakan tangkapan layar aktual dari aplikasi PAGORA yang berjalan pada `pagora.my.id`.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/landing-page.png" alt="Halaman utama publik PAGORA" width="100%" /><br />
      <sub><strong>Gambar 1. Landing Page</strong> (<code>/</code>): halaman publik utama yang menampilkan ringkasan fungsi dan alur kerja pengadaan.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/dashboard-superadmin.png" alt="Dashboard Superadmin PAGORA" width="100%" /><br />
      <sub><strong>Gambar 2. Dashboard Superadmin</strong> (<code>/dashboard</code>): ringkasan metrik ekosistem serta header utilitas (Buku Panduan, tema, dan notifikasi).</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/analitik-harga.png" alt="Dashboard Analitik Harga dan Harga Pagu" width="100%" /><br />
      <sub><strong>Gambar 3. Analitik Harga</strong> (<code>/analitik-harga</code>): grafik tren harga historis Bank Indonesia (PIHPS), prediksi 30 hari, dan rekomendasi Harga Pagu.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/purchase-order.png" alt="Halaman daftar Purchase Order" width="100%" /><br />
      <sub><strong>Gambar 4. Purchase Order</strong> (<code>/purchase-order</code>): ringkasan status transaksi, pencarian, filter multi-kriteria, dan tabel daftar PO.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/inspeksi-qc.png" alt="Halaman pengecekan dan inspeksi QC" width="100%" /><br />
      <sub><strong>Gambar 5. Inspeksi QC</strong> (<code>/inspeksi-qc</code>): antrean pemeriksaan barang tiba, status penerimaan atau penolakan, dan tab laporan kerusakan.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/verifikasi-tagihan.png" alt="Halaman verifikasi kelayakan tagihan" width="100%" /><br />
      <sub><strong>Gambar 6. Verifikasi Tagihan</strong> (<code>/verifikasi-tagihan</code>): hasil evaluasi <em>3-Way Matching</em> antara PO, penerimaan gudang, dan <em>invoice</em> vendor.</sub>
    </td>
  </tr>
</table>

---

## Technology Stack

Versi di bawah ini diverifikasi langsung dari `composer.json`, `composer.lock`, dan `package.json`.

| Kategori | Teknologi | Versi Terpasang / Constraint |
| :--- | :--- | :--- |
| **Bahasa & Runtime Backend** | PHP | `^8.3` (ekstensi wajib: `ext-gd` dan ekstensi standar Laravel) |
| **Framework Backend** | `laravel/framework` | `^13.17` (`v13.33.0` pada lockfile) |
| **Penghubung SPA** | `inertiajs/inertia-laravel` | `^3.4` (`v3.4.0` pada lockfile) |
| **Frontend Library** | `react`, `react-dom`, `@inertiajs/react` | `^19.3.0`, `^3.7.1` |
| **Styling & Build Tool** | `tailwindcss`, `@tailwindcss/vite`, `vite` | `^4.3.3`, `^8.0.0` |
| **Komponen Antarmuka** | `radix-ui`, `shadcn`, `@tanstack/react-table`, `react-dropzone`, `cmdk`, `lucide-react`, `sonner`, `next-themes`, `@fontsource-variable/geist` | Sesuai `package.json` |
| **Animasi Halaman Publik** | `framer-motion`, `gsap`, `lenis` | `^13.4.5`, `^3.15.0`, `^1.3.26` |
| **Basis Data** | PostgreSQL (`pgsql`, contoh konfigurasi mendukung Supabase pooler); SQLite untuk pengujian | Sesuai `.env.example` dan `phpunit.xml` |
| **Autentikasi & Otorisasi** | `laravel/fortify`, `laravel/socialite` (Google OAuth), Laravel Policy & RBAC | `^1.41` (`v1.41.0`), `^5.31` (`v5.31.0`) |
| **Penyimpanan Berkas** | Disk lokal (pengembangan) dan Cloudflare R2 via `league/flysystem-aws-s3-v3` | `^3.0` (`3.35.3`) |
| **Pembuatan Dokumen PDF** | `barryvdh/laravel-dompdf` | `^3.1` (`v3.1.2`) |
| **Layanan Eksternal** | Midtrans Snap, SMTP relay (Brevo atau server SMTP lain), `pagora-price-service` (Git submodule) | Sesuai `config/services.php` dan `.gitmodules` |
| **Pengujian & Pemformatan** | `phpunit/phpunit`, `@playwright/test`, `laravel/pint` | `^12.5.12`, `^1.65.2`, `^1.27` |
| **Lingkungan Deployment** | Heroku (`Procfile`: `web`, `release`, `worker`) | Sesuai `Procfile` |

---

## Arsitektur dan Struktur Direktori

PAGORA menerapkan arsitektur monolith berbasis **Laravel** dan **Inertia.js (React)**. Seluruh rute web ditangani oleh Laravel, sementara lapisan presentasi dirender sebagai *Single Page Application* menggunakan React tanpa membangun API REST terpisah untuk halaman internal.

Pada sisi backend, logika aplikasi dipisahkan ke dalam beberapa lapisan:

1. **Middleware & Routing (`routes/web.php`, `app/Http/Middleware/`):** menangani identitas request (`AssignRequestId`), pembatasan riwayat cache (`PreventBackHistory`), otorisasi Superadmin (`EnsureSuperadmin`), serta berbagi state pengguna, peran, izin navigasi, dan jumlah notifikasi belum dibaca (`HandleInertiaRequests`).
2. **Controller (`app/Http/Controllers/`):** memvalidasi permintaan, memanggil Policy untuk otorisasi, meneruskan proses ke Service, dan mengembalikan respons Inertia atau JSON/PDF.
3. **Service (`app/Services/`):** menyimpan logika bisnis dan orkestrasi integrasi eksternal (`MidtransClient`, `PriceServiceClient`, `FileStorageService`, `SengketaPdfExporter`, dan layanan domain lainnya).
4. **Repository (`app/Repositories/`):** menyediakan abstraksi akses data melalui interface dan implementasi Eloquent.
5. **Model, Policy, & Enum (`app/Models/`, `app/Policies/`, `app/Enums/`):** merepresentasikan skema data, aturan akses lintas peran dan organisasi, serta konstanta domain.

Integrasi dengan layanan harga BI PIHPS dipisahkan pada Git submodule `pagora-price-service`, sedangkan berkas unggahan diarahkan ke disk lokal atau Cloudflare R2 berdasarkan nilai `UPLOAD_STORAGE`.

```text
pagora-website/
├── app/
│   ├── Actions/               # Action autentikasi Laravel Fortify
│   ├── Console/Commands/      # Command Artisan (SendTestMail, SyncHargaPagu)
│   ├── Enums/                 # Enum domain (mis. RoleName, VerificationStatus)
│   ├── Helpers/               # Helper format, NPWP, nomor telepon, dan logo PDF
│   ├── Http/
│   │   ├── Controllers/       # Controller web, Inertia, webhook, dan file publik
│   │   └── Middleware/        # Middleware request, keamanan, dan shared props Inertia
│   ├── Mail/                  # Kelas mailable email dan OTP
│   ├── Models/                # Model Eloquent dan relasi antar-entitas
│   ├── Notifications/         # Kelas notifikasi aplikasi
│   ├── Policies/              # Aturan otorisasi berbasis peran dan kepemilikan data
│   ├── Providers/             # Registrasi service dan binding repository
│   ├── Repositories/          # Interface dan implementasi akses data
│   ├── Rules/                 # Aturan validasi kustom
│   └── Services/              # Logika bisnis dan klien layanan eksternal
├── config/                    # Konfigurasi Laravel, filesystems (R2), dan services
├── database/
│   ├── factories/             # Factory data pengujian
│   ├── migrations/            # Definisi skema migrasi basis data
│   └── seeders/               # Seeder peran, izin, komoditas, dan data awal
├── docs/
│   ├── posters/               # Aset visual poster
│   ├── screenshots/           # Tangkapan layar aktual untuk README
│   ├── terms-and-conditions.json
│   └── terms-and-conditions.md
├── pagora-price-service/      # Git submodule layanan harga BI PIHPS dan prediksi
├── public/                    # Document root dan aset statis publik
├── resources/
│   ├── assets/logo/           # Aset logo PAGORA
│   ├── css/                   # Stylesheet Tailwind CSS v4
│   ├── js/
│   │   ├── Components/        # Komponen bersama (AppSidebar, NotificationBell, ThemeToggle, DataTable, UI)
│   │   ├── Layouts/           # Tata letak terautentikasi (DashboardLayout)
│   │   ├── Pages/             # Halaman Inertia per modul aplikasi
│   │   ├── data/              # Data statis landing page
│   │   ├── hooks/             # Custom React hooks
│   │   ├── lib/               # Utilitas format, validasi, notifikasi, dan suara
│   │   └── app.jsx            # Entry point aplikasi React dan Inertia
│   └── views/                 # Template root Blade dan template PDF
├── routes/
│   ├── web.php                # Definisi rute web, autentikasi, dan webhook
│   └── console.php            # Jadwal tugas Artisan dan refresh materialized view
├── tests/
│   ├── Feature/               # Pengujian fitur (PHPUnit)
│   ├── Unit/                  # Pengujian unit (PHPUnit)
│   └── e2e/                   # Spesifikasi dan utilitas pengujian Playwright
├── Procfile                   # Definisi proses Heroku (web, release, worker)
├── phpunit.xml                # Konfigurasi PHPUnit
├── playwright.config.js       # Konfigurasi Playwright E2E
├── vite.config.js             # Konfigurasi Vite
├── composer.json              # Dependensi dan skrip Composer
└── package.json               # Dependensi dan skrip npm
```

---

## Instalasi dan Konfigurasi

### Prasyarat Sistem

- **PHP** `>= 8.3` dengan ekstensi `gd`, `mbstring`, `openssl`, `pdo_pgsql` (atau `pdo_sqlite` untuk pengujian), `curl`, `fileinfo`, `xml`, `dom`, dan `bcmath`.
- **Composer** `>= 2.7`.
- **Node.js** `24.x` (sesuai deklarasi `engines` pada `package.json`) dan **npm**.
- **PostgreSQL** untuk lingkungan pengembangan atau produksi.
- **Git** untuk menyalin repository beserta submodule `pagora-price-service`.

### 1. Clone Repository

Sertakan opsi `--recurse-submodules` agar layanan `pagora-price-service` ikut terunduh:

```bash
git clone --recurse-submodules https://github.com/dimasaditthaliaputra/pagora-procurement-platform.git pagora-website
cd pagora-website
```

Apabila repository sudah telanjur di-clone tanpa submodule, jalankan:

```bash
git submodule update --init --recursive
```

### 2. Konfigurasi Environment

Salin berkas `.env.example` menjadi `.env`, lalu sesuaikan nilai konfigurasi sesuai lingkungan masing-masing:

```bash
cp .env.example .env
```

Ringkasan variabel utama yang digunakan aplikasi (merujuk pada `.env.example`, `config/filesystems.php`, dan `config/services.php`):

| Kelompok | Variabel | Keterangan |
| :--- | :--- | :--- |
| **Aplikasi** | `APP_NAME`, `APP_ENV`, `APP_DEBUG`, `APP_URL`, `APP_KEY` | Identitas dan URL dasar aplikasi. |
| **Basis Data** | `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Nilai bawaan pada `.env.example` menggunakan `pgsql`. |
| **Session, Cache, Queue** | `SESSION_DRIVER`, `CACHE_STORE`, `QUEUE_CONNECTION` | Nilai bawaan menggunakan driver `database`. |
| **Email / OTP** | `MAIL_MAILER`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS` | Konfigurasi pengiriman email aktivasi OTP dan notifikasi. |
| **Penyimpanan Berkas** | `UPLOAD_STORAGE`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`, `R2_PUBLIC_URL` | Gunakan `local` untuk pengembangan atau `r2` untuk Cloudflare R2. Jika `R2_PUBLIC_URL` dikosongkan, berkas publik disajikan melalui `/files/{path}` pada domain aplikasi. |
| **Google OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Kredensial masuk menggunakan akun Google. |
| **Price Service** | `PRICE_SERVICE_URL`, `PRICE_SERVICE_API_KEY`, `PRICE_SERVICE_TIMEOUT` | Alamat dan kunci akses ke `pagora-price-service` (bawaan timeout `120` detik). |
| **Midtrans** | `MIDTRANS_MERCHANT_ID`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION`, `MIDTRANS_NOTIFICATION_URL` | Kredensial pembayaran Midtrans Snap dan URL webhook notifikasi. |

### 3. Instalasi Dependensi, Migrasi, dan Build Aset

```bash
composer install
php artisan key:generate
php artisan migrate
php artisan db:seed
npm install
npm run build
```

Perintah `php artisan db:seed` bersifat opsional dan digunakan untuk mengisi data awal seperti peran, izin, komoditas, serta data sampel.

Repository juga menyediakan skrip otomatisasi pada `composer.json`:

```bash
composer run setup
```

Skrip `setup` menjalankan instalasi Composer, penyalinan `.env.example` (jika `.env` belum ada), pembuatan `APP_KEY`, migrasi dengan `--force`, `npm install --ignore-scripts`, dan `npm run build`.

### 4. Menjalankan Aplikasi Secara Lokal

Jalankan server pengembangan Laravel dan Vite melalui skrip bawaan:

```bash
composer run dev
```

Atau jalankan secara terpisah pada dua sesi terminal:

```bash
# Terminal 1: server backend Laravel
php artisan serve

# Terminal 2: server pengembangan Vite
npm run dev
```

Aplikasi dapat diakses melalui `http://localhost:8000`. Jika menjalankan proses antrean atau penjadwalan secara lokal, gunakan perintah:

```bash
php artisan queue:work
php artisan schedule:work
```

---

## Pengujian Aplikasi

Pengujian perangkat lunak pada repository ini terdiri atas tiga jenis:

### 1. Unit dan Feature Test (PHPUnit)

Konfigurasi pengujian backend berada pada `phpunit.xml` dengan direktori `tests/Unit/` dan `tests/Feature/`.

```bash
# Membersihkan cache konfigurasi lalu menjalankan seluruh test PHPUnit
composer test

# Menjalankan pengujian secara langsung atau terfilter
php artisan test --compact
php artisan test --compact --filter=PublicFile
```

### 2. End-to-End Test (Playwright)

Pengujian E2E dikonfigurasi melalui `playwright.config.js` dengan spesifikasi berada pada `tests/e2e/specs/`. Konfigurasi tersebut menjalankan satu worker Chromium (`1440x1000`, locale `id-ID`) dan secara otomatis memulai server lokal terisolasi berbasis SQLite melalui `tests/e2e/support/serve.js`.

```bash
npx playwright test
```

Laporan hasil pengujian disimpan pada `tests/e2e/.runtime/report`.

### 3. Pemeriksaan Gaya Kode PHP (Laravel Pint)

```bash
vendor/bin/pint --format agent
```

> Catatan: bagian ini mendokumentasikan metode pengujian yang tersedia pada repository. Status kelulusan seluruh suite pengujian harus diverifikasi ulang setiap kali terdapat perubahan kode.

---

## Deployment

Konfigurasi deployment produksi ditujukan untuk **Heroku** dan didefinisikan pada `Procfile`:

| Proses | Perintah | Fungsi |
| :--- | :--- | :--- |
| `web` | `php artisan optimize && heroku-php-apache2 public/` | Mengoptimalkan cache Laravel dan melayani aplikasi web melalui Apache. |
| `release` | `php artisan migrate --force` | Menjalankan migrasi basis data secara otomatis setiap rilis baru. |
| `worker` | `php artisan queue:work --tries=3 --max-time=3600` | Memproses pekerjaan antrean (*queue jobs*) di latar belakang. |

### Kebutuhan Environment Produksi

- Tetapkan `APP_ENV=production`, `APP_DEBUG=false`, dan `APP_URL` sesuai domain produksi.
- Gunakan basis data PostgreSQL terkelola dan pastikan seluruh kredensial SMTP, Google OAuth, `pagora-price-service`, serta Midtrans (`MIDTRANS_IS_PRODUCTION=true` untuk transaksi produksi) telah dikonfigurasi pada *config vars* Heroku.
- Karena sistem berkas Heroku bersifat sementara (*ephemeral*), wajib menetapkan `UPLOAD_STORAGE=r2` beserta kredensial Cloudflare R2 agar berkas unggahan (avatar, logo, dokumen legalitas, foto inspeksi QC, dan PDF Buku Panduan pada `docs/pagora-manual-book.pdf`) tersimpan permanen.
- Pastikan layanan `pagora-price-service` berjalan terpisah dan dapat dijangkau melalui `PRICE_SERVICE_URL`, serta jadwalkan `php artisan schedule:run` untuk menjalankan sinkronisasi `harga-pagu:sync` harian dan pembaruan *materialized view* `mv_platform_monthly` setiap 10 menit pada PostgreSQL.

---

## Dokumentasi Terkait dan Lisensi

### Dokumentasi Terkait

- [PAGORA Docs](https://pbl-docs.vercel.app/): dokumentasi teknis sistem pengadaan (arsitektur MVC dan Service Repository, alur data, aturan frontend, standar penulisan kode, serta alur kerja Git).
- [Syarat dan Ketentuan](docs/terms-and-conditions.md) (sumber tampilan halaman `/syarat-dan-ketentuan` berada pada `docs/terms-and-conditions.json`).
- **Buku Panduan Pengguna (PDF):** dapat diakses melalui tombol **Buku Panduan** pada header dashboard, footer halaman publik, serta halaman registrasi (`/files/docs/pagora-manual-book.pdf`).
