<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\NegotiationStatus;
use App\Enums\RoleName;
use App\Enums\StatusItemPenerimaan;
use App\Enums\StatusPengiriman;
use App\Enums\StatusPurchaseOrder;
use App\Enums\VerificationStatus;
use App\Helpers\PdfLogoHelper;
use App\Mail\OtpMail;
use App\Models\CommodityCategory;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Komoditas;
use App\Models\PenerimaanBarang;
use App\Models\PenerimaanBarangItem;
use App\Models\Pengiriman;
use App\Models\PerusahaanBuyer;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\CommodityCategorySeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OfficialPdfAndCompanyLogoTest extends TestCase
{
    use RefreshDatabase;

    private PerusahaanBuyer $tenant;

    private PerusahaanBuyer $otherTenant;

    private Vendor $vendor;

    private Vendor $otherVendor;

    private User $owner;

    private User $purchasing;

    private User $qc;

    private User $manajemen;

    private User $vendorUser;

    private User $otherTenantOwner;

    private User $otherVendorUser;

    private Komoditas $commodity;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(CommodityCategorySeeder::class);

        Storage::fake('local');
        Storage::fake('public');

        $this->tenant = PerusahaanBuyer::factory()->create([
            'company_name' => 'PT Pembeli Utama Nusantara',
            'tax_number' => '012345678901234',
            'phone' => '+6281200001111',
            'address' => 'Jl. Industri Utama No. 10',
            'city' => 'Kabupaten Bekasi',
            'province' => 'Jawa Barat',
            'postal_code' => '17530',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $this->otherTenant = PerusahaanBuyer::factory()->create([
            'company_name' => 'PT Pembeli Lain',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $this->vendor = Vendor::factory()->create([
            'company_name' => 'CV Pemasok Andalan Jaya',
            'tax_number' => '098765432109876',
            'contact_email' => 'vendor-utama@test.id',
            'phone' => '+6281399990000',
            'address' => 'Jl. Logistik Raya No. 88',
            'city' => 'Kota Surabaya',
            'province' => 'Jawa Timur',
            'postal_code' => '60293',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $this->otherVendor = Vendor::factory()->create([
            'company_name' => 'CV Pemasok Lain',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $this->owner = $this->makeUser(RoleName::Owner, $this->tenant->id);
        $this->purchasing = $this->makeUser(RoleName::Purchasing, $this->tenant->id);
        $this->qc = $this->makeUser(RoleName::QcGudang, $this->tenant->id);
        $this->manajemen = $this->makeUser(RoleName::Manajemen, $this->tenant->id);
        $this->vendorUser = $this->makeUser(RoleName::Vendor, null, $this->vendor->id);

        $this->otherTenantOwner = $this->makeUser(RoleName::Owner, $this->otherTenant->id);
        $this->otherVendorUser = $this->makeUser(RoleName::Vendor, null, $this->otherVendor->id);

        $category = CommodityCategory::first();
        $this->commodity = Komoditas::create([
            'uuid' => (string) Str::uuid(),
            'sku' => 'KOM-PDF-001',
            'slug' => 'beras-premium-pdf-test',
            'name' => 'Beras Premium Uji',
            'commodity_category_id' => $category?->id,
            'unit' => 'kg',
            'default_shrinkage_tolerance' => 2.50,
            'is_active' => true,
        ]);
    }

    private function makeUser(RoleName $role, ?int $tenantId = null, ?int $vendorId = null): User
    {
        return User::factory()->create([
            'role_id' => Role::where('name', $role->value)->value('id'),
            'tenant_id' => $tenantId,
            'vendor_id' => $vendorId,
            'is_active' => true,
        ]);
    }

    private function requestTenantOtp(string $email): string
    {
        $this->postJson('/register/otp/kirim', ['email' => $email])->assertOk();

        $code = '';
        Mail::assertQueued(OtpMail::class, function (OtpMail $mail) use ($email, &$code) {
            if ($mail->hasTo($email)) {
                $code = $mail->code;

                return true;
            }

            return false;
        });

        return $code;
    }

    private function requestVendorOtp(string $email): string
    {
        $this->postJson('/register/vendor/otp', ['contact_email' => $email])->assertOk();

        $code = '';
        Mail::assertQueued(OtpMail::class, function (OtpMail $mail) use ($email, &$code) {
            if ($mail->hasTo($email)) {
                $code = $mail->code;

                return true;
            }

            return false;
        });

        return $code;
    }

    /**
     * @return array{
     *     po: PurchaseOrder,
     *     poItem: PoItem,
     *     shipment: Pengiriman,
     *     receipt: PenerimaanBarang,
     *     invoice: Invoice,
     * }
     */
    private function createFullProcurementChain(): array
    {
        $po = PurchaseOrder::create([
            'uuid' => (string) Str::uuid(),
            'nomor_po' => 'PO-2026-8801',
            'vendor_id' => $this->vendor->id,
            'created_by' => $this->purchasing->id,
            'perusahaan_buyer_id' => $this->tenant->id,
            'harga_pagu_acuan' => 1500000,
            'status' => StatusPurchaseOrder::Ditagih,
            'tanggal_po' => now()->toDateString(),
            'catatan' => 'Pengadaan uji PDF resmi',
            'locked_at' => now(),
        ]);

        $poItem = PoItem::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'komoditas_id' => $this->commodity->id,
            'jumlah_pesanan' => 100.000,
            'estimated_unit_price' => 14500.00,
            'harga_satuan_po' => 14000.00,
            'subtotal' => 1400000.00,
            'status_item' => NegotiationStatus::Agreed,
        ]);

        $shipment = Pengiriman::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'route' => 'Surabaya - Bekasi',
            'carrier_name' => 'Ekspedisi Nusantara Jaya',
            'vehicle_plate_number' => 'B 9123 KLM',
            'estimated_arrival_date' => now()->addDay()->toDateString(),
            'status' => StatusPengiriman::Arrived,
            'reported_by' => $this->vendorUser->id,
        ]);

        $receipt = PenerimaanBarang::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'shipment_id' => $shipment->id,
            'inspected_by' => $this->qc->id,
            'matched_plate_number' => 'B 9123 KLM',
            'inspected_at' => now(),
            'notes' => 'Kemasan rapi dan sesuai spesifikasi.',
        ]);

        PenerimaanBarangItem::create([
            'uuid' => (string) Str::uuid(),
            'goods_receipt_id' => $receipt->id,
            'purchase_order_item_id' => $poItem->id,
            'received_quantity' => 100.000,
            'status' => StatusItemPenerimaan::Accepted,
            'notes' => 'Lolos inspeksi QC.',
        ]);

        $invoice = Invoice::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'vendor_id' => $this->vendor->id,
            'nomor_invoice_vendor' => 'INV/2026/001',
            'jumlah_tagihan' => 1400000.00,
            'tanggal_invoice' => now()->toDateString(),
            'status_matching' => 'pending',
        ]);

        InvoiceItem::create([
            'uuid' => (string) Str::uuid(),
            'invoice_id' => $invoice->id,
            'purchase_order_item_id' => $poItem->id,
            'quantity' => 100.000,
            'unit_price' => 14000.00,
            'subtotal' => 1400000.00,
        ]);

        return compact('po', 'poItem', 'shipment', 'receipt', 'invoice');
    }

    public function test_official_pagora_logo_resolves_as_valid_data_uri(): void
    {
        $uri = PdfLogoHelper::getLogoDataUri();

        $this->assertNotNull($uri);
        $this->assertStringStartsWith('data:image/png;base64,', $uri);
    }

    public function test_tenant_registration_accepts_optional_logo_and_validates_format_and_size(): void
    {
        Mail::fake();

        $email = 'owner.logo@perusahaan-uji.test';
        $otp = $this->requestTenantOtp($email);

        $response = $this->post('/register', [
            'name' => 'Budi Santoso',
            'email' => $email,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'otp' => $otp,
            'nama_perusahaan' => 'PT Tenant Dengan Logo',
            'telepon' => '081234567890',
            'alamat' => 'Jl. Sudirman Kav. 12',
            'kota' => 'Jakarta Selatan',
            'provinsi' => 'DKI Jakarta',
            'kode_pos' => '12950',
            'logo' => UploadedFile::fake()->image('tenant-logo.png', 200, 200),
            'nomor_npwp' => '123456789012345',
            'dokumen_npwp' => UploadedFile::fake()->create('npwp.pdf', 100, 'application/pdf'),
            'nomor_nib' => '1234567890123',
            'dokumen_nib' => UploadedFile::fake()->create('nib.pdf', 100, 'application/pdf'),
            'nomor_ktp' => '3201010101010001',
            'dokumen_ktp' => UploadedFile::fake()->create('ktp.pdf', 100, 'application/pdf'),
        ]);

        $response->assertRedirect(route('register.success'));

        /** @var FilesystemAdapter $publicDisk */
        $publicDisk = Storage::disk('public');

        $tenant = PerusahaanBuyer::where('company_name', 'PT Tenant Dengan Logo')->firstOrFail();
        $this->assertNotNull($tenant->logo_path);
        $publicDisk->assertExists((string) $tenant->logo_path);

        // Invalid format (> 2 MB or PDF) must be rejected
        $emailInvalid = 'owner.invalid@perusahaan-uji.test';
        $otpInvalid = $this->requestTenantOtp($emailInvalid);

        $invalidResponse = $this->post('/register', [
            'name' => 'Siti Aminah',
            'email' => $emailInvalid,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'otp' => $otpInvalid,
            'nama_perusahaan' => 'PT Tenant Logo Salah',
            'telepon' => '081234567891',
            'alamat' => 'Jl. Thamrin No. 5',
            'kota' => 'Jakarta Pusat',
            'provinsi' => 'DKI Jakarta',
            'kode_pos' => '10350',
            'logo' => UploadedFile::fake()->create('bukan-gambar.pdf', 100, 'application/pdf'),
            'nomor_npwp' => '223456789012345',
            'dokumen_npwp' => UploadedFile::fake()->create('npwp.pdf', 100, 'application/pdf'),
            'nomor_nib' => '2234567890123',
            'dokumen_nib' => UploadedFile::fake()->create('nib.pdf', 100, 'application/pdf'),
            'nomor_ktp' => '3201010101010002',
            'dokumen_ktp' => UploadedFile::fake()->create('ktp.pdf', 100, 'application/pdf'),
        ]);

        $invalidResponse->assertSessionHasErrors('logo');
    }

    public function test_vendor_registration_accepts_optional_logo_and_validates_size(): void
    {
        Mail::fake();
        $category = CommodityCategory::firstOrFail();

        $email = 'vendor.logo@pemasok-uji.test';
        $otp = $this->requestVendorOtp($email);

        $response = $this->post('/register/vendor', [
            'name' => 'Andi Wijaya',
            'email' => $email,
            'contact_email' => $email,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'otp' => $otp,
            'business_entity' => 'pt',
            'company_name' => 'PT Vendor Dengan Logo',
            'phone' => '081298765432',
            'address' => 'Jl. Ahmad Yani No. 20',
            'city' => 'Kota Surabaya',
            'province' => 'Jawa Timur',
            'postal_code' => '60234',
            'logo' => UploadedFile::fake()->image('vendor-logo.webp', 180, 180),
            'commodity_category_uuids' => [$category->uuid],
            'pkp_status' => 'non_ppn',
            'is_pkp' => false,
            'tax_number' => '323456789012345',
            'dokumen_npwp' => UploadedFile::fake()->create('npwp.pdf', 100, 'application/pdf'),
            'nomor_nib' => '3234567890123',
            'dokumen_nib' => UploadedFile::fake()->create('nib.pdf', 100, 'application/pdf'),
            'nomor_ktp' => '3578010101010001',
            'dokumen_ktp' => UploadedFile::fake()->create('ktp.pdf', 100, 'application/pdf'),
            'nomor_akta' => 'AKTA-001',
            'dokumen_akta' => UploadedFile::fake()->create('akta.pdf', 100, 'application/pdf'),
            'nomor_sk_kemenkumham' => 'SK-001',
            'dokumen_sk_kemenkumham' => UploadedFile::fake()->create('sk.pdf', 100, 'application/pdf'),
        ]);

        $response->assertRedirect(route('register.success'));

        /** @var FilesystemAdapter $publicDisk */
        $publicDisk = Storage::disk('public');

        $vendor = Vendor::where('company_name', 'PT Vendor Dengan Logo')->firstOrFail();
        $this->assertNotNull($vendor->logo_path);
        $publicDisk->assertExists((string) $vendor->logo_path);

        // Oversized logo (> 2 MB) must fail validation
        $emailBig = 'vendor.big@pemasok-uji.test';
        $otpBig = $this->requestVendorOtp($emailBig);

        $oversizedResponse = $this->post('/register/vendor', [
            'name' => 'Rudi Hartono',
            'email' => $emailBig,
            'contact_email' => $emailBig,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'otp' => $otpBig,
            'business_entity' => 'perorangan',
            'company_name' => 'UD Vendor Logo Besar',
            'phone' => '081298765433',
            'address' => 'Jl. Merdeka No. 99',
            'city' => 'Kota Bandung',
            'province' => 'Jawa Barat',
            'postal_code' => '40111',
            'logo' => UploadedFile::fake()->create('oversized.png', 2500, 'image/png'),
            'commodity_category_uuids' => [$category->uuid],
            'pkp_status' => 'non_ppn',
            'is_pkp' => false,
            'tax_number' => '423456789012345',
            'dokumen_npwp' => UploadedFile::fake()->create('npwp.pdf', 100, 'application/pdf'),
            'nomor_nib' => '4234567890123',
            'dokumen_nib' => UploadedFile::fake()->create('nib.pdf', 100, 'application/pdf'),
            'nomor_ktp' => '3273010101010001',
            'dokumen_ktp' => UploadedFile::fake()->create('ktp.pdf', 100, 'application/pdf'),
        ]);

        $oversizedResponse->assertSessionHasErrors('logo');
    }

    public function test_tenant_owner_and_vendor_can_upload_replace_and_remove_company_logo(): void
    {
        /** @var FilesystemAdapter $publicDisk */
        $publicDisk = Storage::disk('public');

        // Manajemen may not mutate Company Profile
        $this->actingAs($this->manajemen)->get('/manajemen/perusahaan')->assertForbidden();

        // 1. Tenant Owner uploads logo
        $uploadResponse = $this->actingAs($this->owner)->post('/manajemen/perusahaan', [
            '_method' => 'put',
            'company_name' => $this->tenant->company_name,
            'phone' => '081200001111',
            'address' => $this->tenant->address,
            'city' => $this->tenant->city,
            'province' => $this->tenant->province,
            'postal_code' => $this->tenant->postal_code,
            'logo' => UploadedFile::fake()->image('tenant-1.png', 200, 200),
        ]);

        $uploadResponse->assertRedirect('/manajemen/perusahaan');
        $this->tenant->refresh();
        $firstPath = (string) $this->tenant->logo_path;
        $this->assertNotSame('', $firstPath);
        $publicDisk->assertExists($firstPath);

        $this->actingAs($this->owner)
            ->get('/manajemen/perusahaan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('perusahaan.logo_url', $publicDisk->url($firstPath))
            );

        // Public file route serves company-logos
        $this->get('/files/'.$firstPath)->assertOk();

        // 2. Tenant Owner replaces logo -> old file deleted
        $this->actingAs($this->owner)->post('/manajemen/perusahaan', [
            '_method' => 'put',
            'company_name' => $this->tenant->company_name,
            'phone' => '081200001111',
            'address' => $this->tenant->address,
            'city' => $this->tenant->city,
            'province' => $this->tenant->province,
            'postal_code' => $this->tenant->postal_code,
            'logo' => UploadedFile::fake()->image('tenant-2.jpg', 200, 200),
        ])->assertRedirect('/manajemen/perusahaan');

        $this->tenant->refresh();
        $secondPath = (string) $this->tenant->logo_path;
        $this->assertNotSame('', $secondPath);
        $this->assertNotSame($firstPath, $secondPath);
        $publicDisk->assertMissing($firstPath);
        $publicDisk->assertExists($secondPath);

        // 3. Tenant Owner deletes logo
        $this->actingAs($this->owner)->post('/manajemen/perusahaan', [
            '_method' => 'put',
            'company_name' => $this->tenant->company_name,
            'phone' => '081200001111',
            'address' => $this->tenant->address,
            'city' => $this->tenant->city,
            'province' => $this->tenant->province,
            'postal_code' => $this->tenant->postal_code,
            'hapus_logo' => true,
        ])->assertRedirect('/manajemen/perusahaan');

        $this->tenant->refresh();
        $this->assertNull($this->tenant->logo_path);
        $publicDisk->assertMissing($secondPath);

        // 4. Vendor uploads and deletes logo
        $this->actingAs($this->vendorUser)->post('/manajemen/perusahaan', [
            '_method' => 'put',
            'company_name' => $this->vendor->company_name,
            'contact_email' => $this->vendor->contact_email,
            'phone' => '081399990000',
            'address' => $this->vendor->address,
            'city' => $this->vendor->city,
            'province' => $this->vendor->province,
            'postal_code' => $this->vendor->postal_code,
            'logo' => UploadedFile::fake()->image('vendor-1.png', 200, 200),
        ])->assertRedirect('/manajemen/perusahaan');

        $this->vendor->refresh();
        $vendorLogoPath = (string) $this->vendor->logo_path;
        $this->assertNotSame('', $vendorLogoPath);
        $publicDisk->assertExists($vendorLogoPath);

        $this->actingAs($this->vendorUser)->post('/manajemen/perusahaan', [
            '_method' => 'put',
            'company_name' => $this->vendor->company_name,
            'contact_email' => $this->vendor->contact_email,
            'phone' => '081399990000',
            'address' => $this->vendor->address,
            'city' => $this->vendor->city,
            'province' => $this->vendor->province,
            'postal_code' => $this->vendor->postal_code,
            'hapus_logo' => true,
        ])->assertRedirect('/manajemen/perusahaan');

        $this->vendor->refresh();
        $this->assertNull($this->vendor->logo_path);
        $publicDisk->assertMissing($vendorLogoPath);
    }

    public function test_all_four_pdf_templates_render_with_company_logos_and_without_logos(): void
    {
        $chain = $this->createFullProcurementChain();

        // Part 1: Without logos -> no company logo <img>, official PAGORA logo present, clean kop surat text
        $poHtmlNoLogo = view('pdf.purchase-order', ['po' => $chain['po']->fresh(['tenant', 'vendor', 'poItems.komoditas'])])->render();
        $sjHtmlNoLogo = view('pdf.surat-jalan', ['shipment' => $chain['shipment']->fresh(['purchaseOrder.tenant', 'purchaseOrder.vendor', 'purchaseOrder.poItems.komoditas', 'reporter'])])->render();
        $baHtmlNoLogo = view('pdf.berita-acara-qc', ['receipt' => $chain['receipt']->fresh(['purchaseOrder.tenant', 'purchaseOrder.vendor', 'shipment', 'inspector', 'items.poItem.komoditas'])])->render();
        $invHtmlNoLogo = view('pdf.invoice', ['invoice' => $chain['invoice']->fresh(['vendor', 'purchaseOrder.tenant', 'purchaseOrder.vendor', 'items.purchaseOrderItem.komoditas'])])->render();

        foreach ([$poHtmlNoLogo, $sjHtmlNoLogo, $baHtmlNoLogo, $invHtmlNoLogo] as $html) {
            $this->assertStringContainsString('alt="Logo PAGORA"', $html);
            $this->assertStringContainsString('data:image/png;base64,', $html);
        }

        $this->assertStringNotContainsString('alt="Logo '.$this->tenant->company_name.'"', $poHtmlNoLogo);
        $this->assertStringContainsString($this->tenant->company_name, $poHtmlNoLogo);
        $this->assertStringContainsString('NPWP: '.$this->tenant->tax_number, $poHtmlNoLogo);

        $this->assertStringNotContainsString('alt="Logo '.$this->vendor->company_name.'"', $sjHtmlNoLogo);
        $this->assertStringContainsString($this->vendor->company_name, $sjHtmlNoLogo);
        $this->assertStringContainsString('NPWP: '.$this->vendor->tax_number, $sjHtmlNoLogo);

        $this->assertStringNotContainsString('alt="Logo '.$this->tenant->company_name.'"', $baHtmlNoLogo);
        $this->assertStringNotContainsString('alt="Logo '.$this->vendor->company_name.'"', $invHtmlNoLogo);

        // Part 2: With logos uploaded -> PO & QC show Tenant logo, Surat Jalan & Invoice show Vendor logo
        $tenantLogoPath = UploadedFile::fake()->image('tenant.png', 120, 120)->store('company-logos/tenants', 'public');
        $vendorLogoPath = UploadedFile::fake()->image('vendor.png', 120, 120)->store('company-logos/vendors', 'public');

        $this->tenant->update(['logo_path' => $tenantLogoPath]);
        $this->vendor->update(['logo_path' => $vendorLogoPath]);

        $poHtmlWithLogo = view('pdf.purchase-order', ['po' => $chain['po']->fresh(['tenant', 'vendor', 'poItems.komoditas'])])->render();
        $sjHtmlWithLogo = view('pdf.surat-jalan', ['shipment' => $chain['shipment']->fresh(['purchaseOrder.tenant', 'purchaseOrder.vendor', 'purchaseOrder.poItems.komoditas', 'reporter'])])->render();
        $baHtmlWithLogo = view('pdf.berita-acara-qc', ['receipt' => $chain['receipt']->fresh(['purchaseOrder.tenant', 'purchaseOrder.vendor', 'shipment', 'inspector', 'items.poItem.komoditas'])])->render();
        $invHtmlWithLogo = view('pdf.invoice', ['invoice' => $chain['invoice']->fresh(['vendor', 'purchaseOrder.tenant', 'purchaseOrder.vendor', 'items.purchaseOrderItem.komoditas'])])->render();

        $this->assertStringContainsString('alt="Logo '.$this->tenant->company_name.'"', $poHtmlWithLogo);
        $this->assertStringNotContainsString('alt="Logo '.$this->vendor->company_name.'"', $poHtmlWithLogo);

        $this->assertStringContainsString('alt="Logo '.$this->vendor->company_name.'"', $sjHtmlWithLogo);
        $this->assertStringNotContainsString('alt="Logo '.$this->tenant->company_name.'"', $sjHtmlWithLogo);

        $this->assertStringContainsString('alt="Logo '.$this->tenant->company_name.'"', $baHtmlWithLogo);
        $this->assertStringNotContainsString('alt="Logo '.$this->vendor->company_name.'"', $baHtmlWithLogo);

        $this->assertStringContainsString('alt="Logo '.$this->vendor->company_name.'"', $invHtmlWithLogo);
        $this->assertStringNotContainsString('alt="Logo '.$this->tenant->company_name.'"', $invHtmlWithLogo);
    }

    public function test_all_four_pdf_download_endpoints_work_for_authorized_actors_and_enforce_isolation(): void
    {
        $chain = $this->createFullProcurementChain();

        // Store logos for both companies and download all 4 PDFs
        $tenantLogoPath = UploadedFile::fake()->image('tenant.png', 100, 100)->store('company-logos/tenants', 'public');
        $vendorLogoPath = UploadedFile::fake()->image('vendor.png', 100, 100)->store('company-logos/vendors', 'public');
        $this->tenant->update(['logo_path' => $tenantLogoPath]);
        $this->vendor->update(['logo_path' => $vendorLogoPath]);

        // 1. Purchase Order PDF (Tenant Purchasing & Vendor)
        $poRes = $this->actingAs($this->purchasing)->get("/purchase-order/{$chain['po']->uuid}/download");
        $poRes->assertOk();
        $this->assertSame('application/pdf', $poRes->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', (string) $poRes->getContent());

        $this->actingAs($this->vendorUser)->get("/purchase-order/{$chain['po']->uuid}/download")->assertOk();
        $this->actingAs($this->otherTenantOwner)->get("/purchase-order/{$chain['po']->uuid}/download")->assertNotFound();
        $this->actingAs($this->otherVendorUser)->get("/purchase-order/{$chain['po']->uuid}/download")->assertNotFound();

        // 2. Surat Jalan PDF (Vendor & Tenant)
        $sjRes = $this->actingAs($this->vendorUser)->get("/pengiriman/{$chain['shipment']->uuid}/download");
        $sjRes->assertOk();
        $this->assertSame('application/pdf', $sjRes->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', (string) $sjRes->getContent());

        $this->actingAs($this->qc)->get("/pengiriman/{$chain['shipment']->uuid}/download")->assertOk();
        $this->actingAs($this->otherTenantOwner)->get("/pengiriman/{$chain['shipment']->uuid}/download")->assertNotFound();

        // 3. Berita Acara Inspeksi QC PDF (QC Gudang, Owner, Vendor)
        $baRes = $this->actingAs($this->qc)->get("/inspeksi-qc/{$chain['receipt']->uuid}/download");
        $baRes->assertOk();
        $this->assertSame('application/pdf', $baRes->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', (string) $baRes->getContent());

        $this->actingAs($this->vendorUser)->get("/inspeksi-qc/{$chain['receipt']->uuid}/download")->assertOk();
        $this->actingAs($this->otherVendorUser)->get("/inspeksi-qc/{$chain['receipt']->uuid}/download")->assertNotFound();

        // 4. Invoice PDF (BOTH Vendor AND Tenant Owner / Purchasing, even with slashes in invoice number)
        $invVendorRes = $this->actingAs($this->vendorUser)->get("/invoice/{$chain['invoice']->uuid}/download");
        $invVendorRes->assertOk();
        $this->assertSame('application/pdf', $invVendorRes->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', (string) $invVendorRes->getContent());

        $invBuyerRes = $this->actingAs($this->purchasing)->get("/invoice/{$chain['invoice']->uuid}/download");
        $invBuyerRes->assertOk();
        $this->assertSame('application/pdf', $invBuyerRes->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', (string) $invBuyerRes->getContent());

        $this->actingAs($this->owner)->get("/invoice/{$chain['invoice']->uuid}/download")->assertOk();
        $this->actingAs($this->qc)->get("/invoice/{$chain['invoice']->uuid}/download")->assertForbidden();
        $this->actingAs($this->otherTenantOwner)->get("/invoice/{$chain['invoice']->uuid}/download")->assertNotFound();
        $this->actingAs($this->otherVendorUser)->get("/invoice/{$chain['invoice']->uuid}/download")->assertNotFound();

        // Also verify Draft PO cannot be downloaded by Vendor
        $draftPo = PurchaseOrder::create([
            'uuid' => (string) Str::uuid(),
            'nomor_po' => 'PO-2026-8802',
            'vendor_id' => $this->vendor->id,
            'created_by' => $this->purchasing->id,
            'perusahaan_buyer_id' => $this->tenant->id,
            'status' => StatusPurchaseOrder::Draft,
            'tanggal_po' => now()->toDateString(),
        ]);

        $this->actingAs($this->purchasing)->get("/purchase-order/{$draftPo->uuid}/download")->assertOk();
        $this->actingAs($this->vendorUser)->get("/purchase-order/{$draftPo->uuid}/download")->assertForbidden();
    }
}
