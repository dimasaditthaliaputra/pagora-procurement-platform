<?php

declare(strict_types=1);

use App\Enums\RoleName;
use App\Http\Controllers\AnalitikHargaController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\KerjaSamaController;
use App\Http\Controllers\KomoditasController;
use App\Http\Controllers\MitraIndustriController;
use App\Http\Controllers\NegotiationController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PegawaiController;
use App\Http\Controllers\PembayaranController;
use App\Http\Controllers\PenerimaanBarangController;
use App\Http\Controllers\PengaturanController;
use App\Http\Controllers\PengirimanController;
use App\Http\Controllers\PerusahaanController;
use App\Http\Controllers\ProfilController;
use App\Http\Controllers\PublicFileController;
use App\Http\Controllers\PurchaseOrderController;
use App\Http\Controllers\RoleAksesController;
use App\Http\Controllers\SengketaController;
use App\Http\Controllers\VendorController;
use App\Http\Controllers\VendorRegistrationController;
use App\Http\Controllers\VerifikasiDokumenController;
use App\Http\Controllers\VerifikasiTagihanController;
use App\Http\Controllers\VerifikasiTenantController;
use App\Models\DokumenLegalitasVendor;
use App\Models\Invoice;
use App\Models\Komoditas;
use App\Models\PenerimaanBarang;
use App\Models\Pengaturan;
use App\Models\Pengiriman;
use App\Models\PerusahaanBuyer;
use App\Models\PrediksiHarga;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\Sengketa;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Support\Facades\Route;

// Public Home & Legal Pages
Route::middleware('prevent-back-history')->group(function () {
    Route::get('/', [HomeController::class, 'index'])->name('home');
    Route::get('/syarat-dan-ketentuan', [HomeController::class, 'syaratKetentuan'])->name('syarat-ketentuan');
});

// Public uploads (avatar, logo) served via the app domain; no session needed for static files.
Route::get('/files/{path}', PublicFileController::class)
    ->where('path', '[A-Za-z0-9_\-./]+')
    ->withoutMiddleware('web')
    ->middleware('throttle:600,1')
    ->name('files.show');

// Guest Authentication Routes
// Midtrans HTTP notification: public, authenticated by its signature instead of login and CSRF (NFR-03, NFR-04).
Route::post('/pembayaran/midtrans/notifikasi', [PembayaranController::class, 'notification'])
    ->middleware('throttle:120,1')
    ->name('pembayaran.midtrans.notification');

Route::middleware(['guest', 'prevent-back-history'])->group(function () {
    Route::get('/login', [AuthController::class, 'login'])->name('login');
    Route::post('/login', [AuthController::class, 'storeAuth'])->name('login.store');

    // Account activation OTP
    Route::post('/login/otp', [AuthController::class, 'verifyLoginOtp'])
        ->middleware('throttle:10,1')
        ->name('login.otp.verify');

    Route::post('/login/otp/resend', [AuthController::class, 'resendLoginOtp'])
        ->middleware('throttle:6,1')
        ->name('login.otp.resend');

    Route::delete('/login/otp', [AuthController::class, 'cancelLoginOtp'])
        ->name('login.otp.cancel');

    Route::get('/forgot-password', [AuthController::class, 'forgotPassword'])
        ->name('password.request');

    Route::post('/forgot-password', [AuthController::class, 'storeForgotPassword'])
        ->middleware('throttle:6,1')
        ->name('password.email');

    Route::get('/reset-password/{token}', [AuthController::class, 'resetPassword'])
        ->name('password.reset');

    Route::post('/reset-password', [AuthController::class, 'storeResetPassword'])
        ->middleware('throttle:6,1')
        ->name('password.update');

    Route::get('/register', [AuthController::class, 'register'])
        ->name('register');

    Route::post('/register', [AuthController::class, 'storeRegister'])
        ->name('register.store');

    Route::post('/register/otp/kirim', [AuthController::class, 'sendRegisterOtp'])
        ->middleware('throttle:6,1')
        ->name('register.otp.send');

    Route::post('/register/otp/verifikasi', [AuthController::class, 'verifyRegisterOtp'])
        ->middleware('throttle:10,1')
        ->name('register.otp.verify');

    // Vendor Candidate Registration
    Route::prefix('register/vendor')
        ->name('register.vendor')
        ->group(function () {
            Route::get('/', [VendorRegistrationController::class, 'create']);

            Route::post('/', [VendorRegistrationController::class, 'store'])
                ->name('.store');

            Route::post('/otp', [VendorRegistrationController::class, 'sendOtp'])
                ->middleware('throttle:6,1')
                ->name('.otp');

            Route::post('/otp/verify', [VendorRegistrationController::class, 'verifyOtp'])
                ->middleware('throttle:10,1')
                ->name('.otp.verify');
        });

    Route::redirect('/register-vendor', '/register/vendor');

    Route::get('/register/sukses', [VendorRegistrationController::class, 'success'])
        ->name('register.success');

    Route::get('/auth/google/redirect', [AuthController::class, 'redirectToGoogle'])
        ->name('auth.google.redirect');

    Route::get('/auth/google/callback', [AuthController::class, 'handleGoogleCallback'])
        ->name('auth.google.callback');

    Route::post('/auth/google/cancel', [AuthController::class, 'cancelGoogleAuth'])
        ->name('auth.google.cancel');
});

// Authenticated Routes
Route::middleware(['auth', 'prevent-back-history'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])
        ->name('dashboard');

    Route::post('/logout', [AuthController::class, 'logout'])
        ->name('logout');

    // Profil Saya Routes
    Route::controller(ProfilController::class)
        ->prefix('profil')
        ->name('profil.')
        ->group(function () {
            Route::get('/', 'index')->name('index');
            Route::put('/', 'update')->name('update');

            Route::put('/password', 'updatePassword')
                ->middleware('throttle:6,1')
                ->name('password.update');
        });

    // Master Komoditas Routes
    Route::controller(KomoditasController::class)
        ->prefix('master/komoditas')
        ->name('master.komoditas.')
        ->group(function () {
            Route::get('/', 'index')
                ->can('viewAny', Komoditas::class)
                ->name('index');

            Route::get('/create', 'create')
                ->can('create', Komoditas::class)
                ->name('create');

            Route::post('/', 'store')
                ->can('create', Komoditas::class)
                ->name('store');

            Route::post('/impor-bi', 'importBankIndonesia')
                ->can('create', Komoditas::class)
                ->middleware('throttle:6,1')
                ->name('import-bi');

            Route::get('/{uuid}/edit', 'edit')
                ->whereUuid('uuid')
                ->can('viewAny', Komoditas::class)
                ->name('edit');

            Route::put('/{uuid}', 'update')
                ->whereUuid('uuid')
                ->can('viewAny', Komoditas::class)
                ->name('update');

            Route::delete('/{uuid}', 'destroy')
                ->whereUuid('uuid')
                ->can('viewAny', Komoditas::class)
                ->name('destroy');
        });

    // Dashboard Analitik: tren harga & Harga Pagu (UC-11)
    Route::controller(AnalitikHargaController::class)
        ->prefix('analitik-harga')
        ->name('analitik-harga.')
        ->group(function () {
            Route::get('/', 'index')
                ->can('viewAny', PrediksiHarga::class)
                ->name('index');

            Route::post('/{uuid}/perbarui', 'refresh')
                ->whereUuid('uuid')
                ->can('refresh', PrediksiHarga::class)
                ->middleware('throttle:6,1')
                ->name('refresh');
        });

    // Purchase Order & Negosiasi Routes
    Route::controller(PurchaseOrderController::class)
        ->prefix('purchase-order')
        ->name('purchase-order.')
        ->group(function () {
            Route::get('/', 'index')
                ->can('viewAny', PurchaseOrder::class)
                ->name('index');

            Route::get('/create', 'create')
                ->can('create', PurchaseOrder::class)
                ->name('create');

            Route::post('/', 'store')
                ->can('create', PurchaseOrder::class)
                ->name('store');

            Route::get('/{uuid}', 'show')
                ->whereUuid('uuid')
                ->can('viewAny', PurchaseOrder::class)
                ->name('show');

            Route::get('/{uuid}/edit', 'edit')
                ->whereUuid('uuid')
                ->can('create', PurchaseOrder::class)
                ->name('edit');

            Route::put('/{uuid}', 'update')
                ->whereUuid('uuid')
                ->name('update');

            Route::patch('/{uuid}/toggle-status', 'toggleStatus')
                ->whereUuid('uuid')
                ->name('toggle-status');

            Route::delete('/{uuid}', 'destroy')
                ->whereUuid('uuid')
                ->name('destroy');

            Route::post('/{uuid}/konfirmasi', 'konfirmasi')
                ->whereUuid('uuid')
                ->name('konfirmasi');

            Route::post('/{uuid}/batalkan', 'batalkan')
                ->whereUuid('uuid')
                ->name('batalkan');

            Route::get('/{uuid}/download', 'downloadPdf')
                ->whereUuid('uuid')
                ->can('viewAny', PurchaseOrder::class)
                ->name('download');
        });

    // Smart Negotiation Chat per item (UC-12, UC-13, FR-19..21). Messages reach the other party by polling (NFR-12).
    Route::controller(NegotiationController::class)
        ->prefix('purchase-order/{uuid}/negosiasi')
        ->whereUuid('uuid')
        ->name('purchase-order.negosiasi')
        ->group(function () {
            Route::get('/', 'show')->can('viewAny', PurchaseOrder::class);

            // ±20 polls/min per open chat at a 3 s interval; headroom for several tabs.
            Route::get('/pembaruan', 'poll')
                ->can('viewAny', PurchaseOrder::class)
                ->middleware('throttle:90,1')
                ->name('.poll');

            Route::middleware('throttle:30,1')->group(function () {
                Route::post('/pesan', 'storeMessage')->name('.message');
                Route::post('/item/{itemUuid}/tawar', 'offer')->whereUuid('itemUuid')->name('.offer');
                Route::post('/item/{itemUuid}/setujui', 'accept')->whereUuid('itemUuid')->name('.accept');
                Route::post('/item/{itemUuid}/keluarkan', 'removeItem')->whereUuid('itemUuid')->name('.remove');
            });
        });

    // Pengiriman Logistik (Self-Reporting Logistics — UC-14)
    Route::controller(PengirimanController::class)
        ->prefix('pengiriman')
        ->name('pengiriman.')
        ->group(function () {
            Route::get('/', 'index')->can('viewAny', Pengiriman::class)->name('index');
            Route::get('/create', 'create')->can('create', Pengiriman::class)->name('create');
            Route::post('/', 'store')->can('create', Pengiriman::class)->name('store');
            Route::get('/{uuid}', 'show')->whereUuid('uuid')->can('viewAny', Pengiriman::class)->name('show');
            Route::patch('/{uuid}/tiba', 'markArrived')->whereUuid('uuid')->can('viewAny', Pengiriman::class)->name('mark-arrived');
            Route::get('/{uuid}/download', 'downloadPdf')
                ->whereUuid('uuid')
                ->can('viewAny', Pengiriman::class)
                ->name('download');
        });

    // Inspeksi Barang & Laporan Kerusakan QC Gudang (Goods Receipt — UC-15 + «extend» Melaporkan Kerusakan Barang)
    Route::controller(PenerimaanBarangController::class)
        ->prefix('inspeksi-qc')
        ->name('inspeksi-qc.')
        ->group(function () {
            Route::get('/', 'index')->can('viewAny', PenerimaanBarang::class)->name('index');
            Route::get('/pesanan-in-transit', 'inTransitOrders')
                ->can('viewQueue', PenerimaanBarang::class)
                ->name('in-transit.index');
            Route::get('/create', 'create')->can('create', PenerimaanBarang::class)->name('create');
            Route::post('/', 'store')->can('create', PenerimaanBarang::class)->name('store');
            Route::get('/laporan-kerusakan', 'damageReports')
                ->can('viewAny', PenerimaanBarang::class)
                ->name('damage-reports.index');
            Route::get('/laporan-kerusakan/{itemUuid}', 'showDamageReport')
                ->whereUuid('itemUuid')
                ->can('viewAny', PenerimaanBarang::class)
                ->name('damage-reports.show');
            Route::post('/laporan-kerusakan/{itemUuid}/bukti', 'storeDamageEvidence')
                ->whereUuid('itemUuid')
                ->can('create', PenerimaanBarang::class)
                ->name('damage-reports.store-evidence');
            Route::get('/log-sengketa/{logUuid}/bukti', 'disputeLogPhoto')
                ->whereUuid('logUuid')
                ->can('viewAny', PenerimaanBarang::class)
                ->name('dispute-log.photo');
            Route::get('/item/{itemUuid}/foto/{index}', 'photo')
                ->whereUuid('itemUuid')
                ->whereNumber('index')
                ->can('viewAny', PenerimaanBarang::class)
                ->name('photo');
            Route::get('/{uuid}', 'show')->whereUuid('uuid')->can('viewAny', PenerimaanBarang::class)->name('show');
            Route::get('/{uuid}/download', 'downloadPdf')
                ->whereUuid('uuid')
                ->can('viewAny', PenerimaanBarang::class)
                ->name('download');
        });

    // Log Sengketa — Meninjau Kendala Pengadaan (UC-18, FR-31)
    Route::controller(SengketaController::class)
        ->prefix('log-sengketa')
        ->name('log-sengketa.')
        ->group(function () {
            Route::get('/', 'index')->can('viewAny', Sengketa::class)->name('index');
            Route::get('/{uuid}', 'show')->whereUuid('uuid')->can('viewAny', Sengketa::class)->name('show');
            Route::get('/{uuid}/unduh', 'export')->whereUuid('uuid')->can('viewAny', Sengketa::class)->name('export');
            Route::post('/{uuid}/tinjauan', 'storeReview')->whereUuid('uuid')->name('review.store');

            // Penyelesaian sengketa: Owner/Manajemen mengajukan & menetapkan Selesai, Vendor mengonfirmasi (UC-18, FR-40..42)
            Route::get('/{uuid}/penyelesaian', 'createResolution')->whereUuid('uuid')->can('viewAny', Sengketa::class)->name('resolution.create');
            Route::middleware('throttle:30,1')->group(function () {
                Route::post('/{uuid}/penyelesaian', 'proposeResolution')->whereUuid('uuid')->name('resolution.propose');
                Route::post('/{uuid}/selesai', 'resolve')->whereUuid('uuid')->name('resolve');
                Route::post('/{uuid}/pengiriman-ulang/keputusan', 'decideReshipment')->whereUuid('uuid')->name('reshipment.decide');
                Route::post('/{uuid}/credit-note/{creditNoteUuid}/keputusan', 'decideCreditNote')
                    ->whereUuid(['uuid', 'creditNoteUuid'])
                    ->name('credit-note.decide');
                Route::post('/{uuid}/retur/{returnUuid}/keputusan', 'decidePurchaseReturn')
                    ->whereUuid(['uuid', 'returnUuid'])
                    ->name('purchase-return.decide');
                Route::post('/{uuid}/retur/{returnUuid}/selesai', 'completePurchaseReturn')
                    ->whereUuid(['uuid', 'returnUuid'])
                    ->name('purchase-return.complete');
            });
            Route::get('/{uuid}/foto-qc/{itemUuid}/{index}', 'qcPhoto')
                ->whereUuid('uuid')
                ->whereUuid('itemUuid')
                ->whereNumber('index')
                ->can('viewAny', Sengketa::class)
                ->name('qc-photo');
            Route::get('/{uuid}/lampiran/{logUuid}', 'attachment')
                ->whereUuid('uuid')
                ->whereUuid('logUuid')
                ->can('viewAny', Sengketa::class)
                ->name('attachment');
        });

    // Manajemen Perusahaan
    Route::controller(PerusahaanController::class)
        ->prefix('manajemen/perusahaan')
        ->name('manajemen.perusahaan.')
        ->group(function () {
            Route::get('/', 'index')->name('index');
            Route::put('/', 'update')->name('update');
            Route::get('/dokumen/{uuid}', 'downloadDocument')->whereUuid('uuid')->name('dokumen.download');
        });

    // Manajemen Pengguna
    Route::controller(PegawaiController::class)
        ->prefix('manajemen/pengguna')
        ->name('manajemen.pengguna.')
        ->middleware('can:viewAny,'.User::class)
        ->group(function () {
            Route::get('/', 'index')->name('index');
            Route::post('/', 'store')->name('store');

            Route::get('/{uuid}', 'show')
                ->whereUuid('uuid')
                ->name('show');

            Route::put('/{uuid}', 'update')
                ->whereUuid('uuid')
                ->name('update');

            Route::patch('/{uuid}/toggle-status', 'toggleStatus')
                ->whereUuid('uuid')
                ->name('toggle-status');

            Route::delete('/{uuid}', 'destroy')
                ->whereUuid('uuid')
                ->name('destroy');
        });

    Route::redirect('/manajemen/internal-perusahaan', '/manajemen/pengguna');

    // Role & Hak Akses
    Route::controller(RoleAksesController::class)
        ->prefix('manajemen/role-akses')
        ->name('manajemen.role-akses.')
        ->middleware('can:viewAny,'.Role::class)
        ->group(function () {
            Route::get('/', 'index')->name('index');

            Route::put('/{role}', 'update')
                ->whereIn('role', array_column(RoleName::cases(), 'value'))
                ->name('update');
        });

    // Master Vendor & Pemblokiran Rekanan
    Route::controller(VendorController::class)
        ->prefix('master/vendor')
        ->name('master.vendor.')
        ->group(function () {
            Route::get('/', 'index')
                ->can('viewAny', Vendor::class)
                ->name('index');

            Route::post('/undang', 'undang')->name('undang');

            Route::get('/dokumen/{uuid}', 'downloadDocument')
                ->whereUuid('uuid')
                ->can('viewAny', Vendor::class)
                ->name('dokumen.download');

            Route::post('/{uuid}/kemitraan/undang', 'invitePartnership')
                ->whereUuid('uuid')
                ->name('kemitraan.undang');

            Route::post('/{uuid}/kemitraan/respon', 'respondPartnership')
                ->whereUuid('uuid')
                ->name('kemitraan.respon');

            Route::post('/{uuid}/kemitraan/akhiri', 'endPartnership')
                ->whereUuid('uuid')
                ->name('kemitraan.akhiri');

            Route::post('/{uuid}/blokir', 'blokir')
                ->whereUuid('uuid')
                ->name('blokir');

            Route::post('/{uuid}/buka-blokir', 'bukaBlokir')
                ->whereUuid('uuid')
                ->name('buka-blokir');

        });

    // Master Vendor Legal Document Verification
    Route::middleware([
        'superadmin',
        'can:viewAny,'.DokumenLegalitasVendor::class,
    ])
        ->prefix('master/vendor/verifikasi-dokumen')
        ->name('master.vendor.verifikasi-dokumen.')
        ->controller(VerifikasiDokumenController::class)
        ->group(function () {
            Route::get('/', 'index')->name('index');

            Route::post('/{uuid}/verifikasi', 'verify')
                ->whereUuid('uuid')
                ->name('verify');

            Route::get('/{uuid}/file', 'download')
                ->whereUuid('uuid')
                ->name('download');

            Route::post('/vendor/{vendorUuid}/verifikasi', 'verifyVendor')
                ->whereUuid('vendorUuid')
                ->name('verify-vendor');
        });

    // Master Tenant Legal Document Verification
    Route::middleware([
        'superadmin',
        'can:viewAny,'.PerusahaanBuyer::class,
    ])
        ->prefix('master/tenant/verifikasi-dokumen')
        ->name('master.tenant.verifikasi-dokumen.')
        ->controller(VerifikasiTenantController::class)
        ->group(function () {
            Route::get('/', 'index')->name('index');

            Route::post('/{uuid}/verifikasi', 'verify')
                ->whereUuid('uuid')
                ->name('verify');

            Route::get('/{uuid}/file', 'download')
                ->whereUuid('uuid')
                ->name('download');
        });

    // Manajemen Mitra Industri (Superadmin: Tenant & Vendor)
    Route::middleware('superadmin')
        ->prefix('manajemen/mitra-industri')
        ->name('manajemen.mitra-industri.')
        ->controller(MitraIndustriController::class)
        ->group(function () {
            Route::get('/', 'index')->name('index');

            // Aksi Tenant
            Route::post('/tenant/{uuid}/verifikasi', 'verifyTenant')
                ->whereUuid('uuid')
                ->name('tenant.verify');
            Route::get('/tenant/{uuid}/file', 'downloadTenantDoc')
                ->whereUuid('uuid')
                ->name('tenant.download');

            // Aksi Vendor
            Route::post('/vendor/{uuid}/verifikasi', 'verifyVendorDoc')
                ->whereUuid('uuid')
                ->name('vendor.verify');
            Route::get('/vendor/{uuid}/file', 'downloadVendorDoc')
                ->whereUuid('uuid')
                ->name('vendor.download');
            Route::post('/vendor/undang', 'undangVendor')->name('vendor.undang');
            Route::post('/vendor/{uuid}/blokir', 'blokirVendor')
                ->whereUuid('uuid')
                ->name('vendor.blokir');
            Route::post('/vendor/{uuid}/buka-blokir', 'bukaBlokirVendor')
                ->whereUuid('uuid')
                ->name('vendor.buka-blokir');
            Route::post('/vendor/{vendorUuid}/verifikasi-semua', 'verifyAllVendorDocs')
                ->whereUuid('vendorUuid')
                ->name('vendor.verify-all');
        });

    Route::redirect('/superadmin/verifikasi-dokumen', '/master/vendor/verifikasi-dokumen');

    // Pengaturan Aplikasi Routes
    Route::middleware([
        'superadmin',
        'can:viewAny,'.Pengaturan::class,
    ])
        ->prefix('pengaturan')
        ->name('pengaturan.')
        ->controller(PengaturanController::class)
        ->group(function () {
            Route::redirect('/', '/pengaturan/profil')->name('index');

            Route::get('/profil', 'profil')->name('profil');
            Route::post('/profil', 'updateProfil')->name('profil.update');

            Route::get('/integrasi', 'integrasi')->name('integrasi');
            Route::put('/integrasi', 'updateIntegrasi')->name('integrasi.update');
        });

    // Notifikasi Routes
    Route::controller(NotificationController::class)
        ->group(function () {
            Route::get('/notifikasi', 'index')->name('notifications.index');
            Route::get('/notifications', 'apiIndex')->name('notifications.api.index');
            Route::get('/notifications/unread-count', 'unreadCount')->name('notifications.unread-count');
            Route::post('/notifications/read-all', 'markAllAsRead')->name('notifications.read-all');

            Route::post('/notifications/{uuid}/read', 'markAsRead')
                ->whereUuid('uuid')
                ->name('notifications.read');
        });

    // Kerja Sama Vendor Routes
    Route::controller(KerjaSamaController::class)
        ->prefix('kerja-sama')
        ->name('kerja-sama.')
        ->group(function () {
            Route::get('/calon-mitra', 'calonMitraIndex')
                ->name('calon-mitra.index');

            Route::get('/calon-mitra/{uuid}', 'calonMitraShow')
                ->whereUuid('uuid')
                ->name('calon-mitra.show');

            Route::post('/calon-mitra/{uuid}/ajukan', 'ajukanKerjaSama')
                ->whereUuid('uuid')
                ->name('calon-mitra.ajukan');

            Route::post('/calon-mitra/{uuid}/tanggapi', 'tanggapiUndangan')
                ->whereUuid('uuid')
                ->name('calon-mitra.tanggapi');

            Route::post('/calon-mitra/{uuid}/batalkan', 'batalkanPengajuan')
                ->whereUuid('uuid')
                ->name('calon-mitra.batalkan');

            Route::post('/calon-mitra/{uuid}/akhiri', 'akhiriKerjaSama')
                ->whereUuid('uuid')
                ->name('calon-mitra.akhiri');

            Route::get('/undangan-masuk', 'incomingInvitations')
                ->name('undangan-masuk.index');

            Route::get('/undangan-masuk/{uuid}', 'showInvitation')
                ->whereUuid('uuid')
                ->name('undangan-masuk.show');

            Route::post('/undangan-masuk/{uuid}/tanggapi', 'respondInvitation')
                ->whereUuid('uuid')
                ->name('undangan-masuk.respond');
        });

    // Vendor Invoice Routes
    Route::controller(InvoiceController::class)
        ->prefix('invoice')
        ->name('invoice.')
        ->group(function () {
            Route::get('/', 'index')->name('index');

            Route::get('/create', 'create')
                ->middleware('can:create,'.Invoice::class)
                ->name('create');

            Route::get('/preview/{uuid}', 'preview')
                ->whereUuid('uuid')
                ->name('preview');

            Route::post('/', 'store')->name('store');

            Route::get('/{uuid}/download', 'downloadPdf')
                ->whereUuid('uuid')
                ->name('download');

            Route::get('/{uuid}', 'show')
                ->whereUuid('uuid')
                ->name('show');
        });

    // Buyer Invoice Verification & 3-Way Matching Routes (UC-17, FR-28..30)
    Route::controller(VerifikasiTagihanController::class)
        ->prefix('verifikasi-tagihan')
        ->name('verifikasi-tagihan.')
        ->middleware('can:verifyAny,'.Invoice::class)
        ->group(function () {
            Route::get('/', 'index')->name('index');
            Route::get('/{uuid}', 'show')->whereUuid('uuid')->name('show');
            Route::post('/{uuid}/verifikasi', 'verify')->whereUuid('uuid')->name('verify');
        });

    // Invoice payment through Midtrans Snap (UC-17, FR-29, FR-39)
    Route::controller(PembayaranController::class)
        ->prefix('pembayaran')
        ->name('pembayaran.')
        ->group(function () {
            Route::post('/{uuid}', 'store')->whereUuid('uuid')->middleware('throttle:20,1')->name('store');
            Route::post('/{uuid}/sinkron', 'sync')->whereUuid('uuid')->middleware('throttle:30,1')->name('sync');
        });
});
