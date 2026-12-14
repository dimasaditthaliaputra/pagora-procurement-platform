<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\RoleName;
use App\Enums\StatusKerjaSama;
use App\Enums\StatusPurchaseOrder;
use App\Enums\VerificationStatus;
use App\Helpers\LocationHelper;
use App\Models\CommodityCategory;
use App\Models\DokumenLegalitasVendor;
use App\Models\KerjaSama;
use App\Models\PerusahaanBuyer;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\CommodityCategorySeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RekananVendorTest extends TestCase
{
    use RefreshDatabase;

    private PerusahaanBuyer $tenant;

    private User $owner;

    private User $manajemen;

    private User $purchasing;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(CommodityCategorySeeder::class);

        $this->tenant = PerusahaanBuyer::factory()->create([
            'company_name' => 'PT Pembeli Utama',
            'verification_status' => VerificationStatus::Approved,
            'is_active' => true,
        ]);

        $this->owner = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Owner->value)->value('id'),
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        $this->manajemen = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Manajemen->value)->value('id'),
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        $this->purchasing = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Purchasing->value)->value('id'),
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);
    }

    private function createVendor(array $overrides = []): Vendor
    {
        $name = $overrides['company_name'] ?? 'PT Vendor '.Str::random(5);

        return Vendor::create(array_merge([
            'company_name' => $name,
            'slug' => Str::slug($name).'-'.Str::lower(Str::random(6)),
            'business_entity' => 'pt',
            'tax_number' => '012345678901234',
            'is_pkp' => true,
            'contact_email' => Str::lower(Str::random(6)).'@vendor.test',
            'phone' => '+6281234567890',
            'address' => 'Jl. Industri No. 10 Surabaya',
            'kategori_komoditas' => 'Pangan Pokok',
            'verification_status' => VerificationStatus::Approved->value,
            'is_active' => true,
        ], $overrides));
    }

    public function test_tenant_only_sees_active_and_approved_vendors_with_accurate_partner_stats(): void
    {
        $agreedVendor = $this->createVendor(['company_name' => 'PT Aktif Mitra']);
        $pendingVendor = $this->createVendor(['company_name' => 'PT Menunggu Respons']);
        $terminatedVendor = $this->createVendor(['company_name' => 'PT Berakhir']);
        $unpartneredVendor = $this->createVendor(['company_name' => 'PT Belum Bermitra']);

        // Must be excluded from tenant listing:
        $this->createVendor([
            'company_name' => 'PT Pending Platform',
            'verification_status' => VerificationStatus::Pending->value,
        ]);
        $this->createVendor([
            'company_name' => 'PT Rejected Platform',
            'verification_status' => VerificationStatus::Rejected->value,
        ]);
        $this->createVendor([
            'company_name' => 'PT Global Blocked',
            'is_active' => false,
        ]);

        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $agreedVendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Agreed,
        ]);
        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $pendingVendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Pending,
        ]);
        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $terminatedVendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Cancelled,
        ]);

        $response = $this->actingAs($this->owner)->get('/master/vendor');

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Master/Vendor/Index')
                ->has('vendors.data', 4)
                ->where('partner_stats.total', 4)
                ->where('partner_stats.agreed', 1)
                ->where('partner_stats.pending', 1)
                ->where('partner_stats.terminated', 1)
                ->has('kategori_options', 13)
            );

        // Filter by partnership_status=agreed
        $this->actingAs($this->owner)
            ->get('/master/vendor?partnership_status=agreed')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('vendors.data', 1)
                ->where('vendors.data.0.uuid', $agreedVendor->uuid)
            );

        // Filter by partnership_status=none
        $this->actingAs($this->owner)
            ->get('/master/vendor?partnership_status=none')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('vendors.data', 1)
                ->where('vendors.data.0.uuid', $unpartneredVendor->uuid)
            );
    }

    public function test_tenant_can_filter_vendors_by_commodity_category(): void
    {
        $spiceCategory = CommodityCategory::where('name', 'Bumbu & Rempah')->firstOrFail();
        $grainCategory = CommodityCategory::where('name', 'Pangan Pokok')->firstOrFail();

        $spiceVendor = $this->createVendor(['company_name' => 'PT Rempah Nusantara', 'kategori_komoditas' => null]);
        $spiceVendor->commodityCategories()->attach($spiceCategory->id);

        $grainVendor = $this->createVendor(['company_name' => 'PT Beras Utama', 'kategori_komoditas' => null]);
        $grainVendor->commodityCategories()->attach($grainCategory->id);

        $this->actingAs($this->manajemen)
            ->get('/master/vendor?category='.urlencode('Bumbu & Rempah'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('vendors.data', 1)
                ->where('vendors.data.0.uuid', $spiceVendor->uuid)
                ->where('vendors.data.0.commodity_categories.0', 'Bumbu & Rempah')
            );
    }

    public function test_tenant_can_download_verified_vendor_document_but_not_blocked_vendor_document(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('vendors/dokumen/approved-npwp.pdf', '%PDF-1.4 valid');
        Storage::disk('local')->put('vendors/dokumen/approved-ktp.pdf', '%PDF-1.4 personal-ktp');
        Storage::disk('local')->put('vendors/dokumen/blocked-npwp.pdf', '%PDF-1.4 blocked');

        $approvedVendor = $this->createVendor();
        $approvedDoc = DokumenLegalitasVendor::create([
            'vendor_id' => $approvedVendor->id,
            'document_type' => 'npwp',
            'document_number' => '01.234.567.8-901.000',
            'file_path' => 'vendors/dokumen/approved-npwp.pdf',
            'verification_status' => VerificationStatus::Approved,
        ]);
        $personalKtpDoc = DokumenLegalitasVendor::create([
            'vendor_id' => $approvedVendor->id,
            'document_type' => 'ktp',
            'document_number' => '3374010101860002',
            'file_path' => 'vendors/dokumen/approved-ktp.pdf',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $blockedVendor = $this->createVendor(['is_active' => false]);
        $blockedDoc = DokumenLegalitasVendor::create([
            'vendor_id' => $blockedVendor->id,
            'document_type' => 'npwp',
            'document_number' => '09.876.543.2-100.000',
            'file_path' => 'vendors/dokumen/blocked-npwp.pdf',
            'verification_status' => VerificationStatus::Approved,
        ]);

        // Resource exposes only business legal documents (KTP hidden) with pure-digit NPWP
        $this->actingAs($this->owner)
            ->get('/master/vendor')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('vendors.data.0.documents', 1)
                ->where('vendors.data.0.documents.0.document_number', '012345678901000')
                ->where('vendors.data.0.documents.0.file_url', route('master.vendor.dokumen.download', $approvedDoc->uuid))
            );

        $this->actingAs($this->owner)
            ->get(route('master.vendor.dokumen.download', $approvedDoc->uuid))
            ->assertOk();

        $this->actingAs($this->owner)
            ->getJson(route('master.vendor.dokumen.download', $personalKtpDoc->uuid))
            ->assertForbidden();

        $this->actingAs($this->owner)
            ->getJson(route('master.vendor.dokumen.download', $blockedDoc->uuid))
            ->assertForbidden();
    }

    public function test_tenant_can_accept_and_reject_incoming_vendor_partnership_request(): void
    {
        $vendorA = $this->createVendor(['company_name' => 'PT Terima']);
        $vendorB = $this->createVendor(['company_name' => 'PT Tolak']);

        User::factory()->create([
            'role_id' => Role::where('name', RoleName::Vendor->value)->value('id'),
            'vendor_id' => $vendorA->id,
            'is_active' => true,
        ]);

        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendorA->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Pending,
        ]);

        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendorB->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Pending,
        ]);

        // Accept
        $this->actingAs($this->manajemen)
            ->post(route('master.vendor.kemitraan.respon', $vendorA->uuid), [
                'action' => 'accept',
            ])
            ->assertRedirect(route('master.vendor.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendorA->id,
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        // Reject requires reason
        $this->actingAs($this->owner)
            ->post(route('master.vendor.kemitraan.respon', $vendorB->uuid), [
                'action' => 'reject',
                'rejection_reason' => '',
            ])
            ->assertSessionHasErrors(['rejection_reason']);

        $this->actingAs($this->owner)
            ->post(route('master.vendor.kemitraan.respon', $vendorB->uuid), [
                'action' => 'reject',
                'rejection_reason' => 'Kapasitas pasokan belum sesuai kebutuhan gudang.',
            ])
            ->assertRedirect(route('master.vendor.index'));

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendorB->id,
            'status' => StatusKerjaSama::Rejected->value,
            'rejection_reason' => 'Kapasitas pasokan belum sesuai kebutuhan gudang.',
        ]);
    }

    public function test_tenant_can_end_partnership_only_when_no_active_po_exists(): void
    {
        $vendor = $this->createVendor();

        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Agreed,
        ]);

        $po = PurchaseOrder::factory()->create([
            'perusahaan_buyer_id' => $this->tenant->id,
            'vendor_id' => $vendor->id,
            'status' => StatusPurchaseOrder::Disepakati,
        ]);

        // Blocked by active PO (BR-19)
        $this->actingAs($this->owner)
            ->post(route('master.vendor.kemitraan.akhiri', $vendor->uuid))
            ->assertSessionHasErrors(['partnership']);

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendor->id,
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        // Once PO is settled/lunas, ending succeeds
        $po->update(['status' => StatusPurchaseOrder::Lunas]);

        $this->actingAs($this->owner)
            ->post(route('master.vendor.kemitraan.akhiri', $vendor->uuid))
            ->assertRedirect(route('master.vendor.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendor->id,
            'status' => StatusKerjaSama::Cancelled->value,
        ]);
    }

    public function test_purchasing_cannot_respond_to_or_end_partnership(): void
    {
        $vendor = $this->createVendor();
        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Pending,
        ]);

        $this->actingAs($this->purchasing)
            ->postJson(route('master.vendor.kemitraan.respon', $vendor->uuid), ['action' => 'accept'])
            ->assertForbidden();

        $this->actingAs($this->purchasing)
            ->postJson(route('master.vendor.kemitraan.akhiri', $vendor->uuid))
            ->assertForbidden();
    }

    public function test_tenant_can_filter_vendors_by_lokasi_and_receives_province_options(): void
    {
        $vendorSby = $this->createVendor([
            'company_name' => 'PT Pangan Surabaya',
            'address' => 'Jl. Industri No. 10, Kota Surabaya, Jawa Timur',
        ]);
        $vendorBdg = $this->createVendor([
            'company_name' => 'PT Pangan Bandung',
            'address' => 'Jl. Soekarno Hatta No. 5, Kota Bandung, Jawa Barat',
        ]);

        $this->actingAs($this->owner)
            ->get(route('master.vendor.index', ['lokasi' => 'Jawa Timur']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Master/Vendor/Index')
                ->where('province_options', LocationHelper::OFFICIAL_PROVINCES)
                ->has('province_options', 38)
                ->has('vendors.data', 1)
                ->where('vendors.data.0.uuid', $vendorSby->uuid)
                ->where('vendors.data.0.city', 'Kota Surabaya')
                ->where('vendors.data.0.province', 'Jawa Timur')
                ->missing('vendors.data.'.$vendorBdg->uuid)
            );
    }

    public function test_tenant_can_send_partnership_invitation_with_optional_message_up_to_600_chars(): void
    {
        $vendor = $this->createVendor(['company_name' => 'PT Vendor Undangan Kerja Sama']);
        $vendorUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Vendor->value)->value('id'),
            'vendor_id' => $vendor->id,
            'is_active' => true,
        ]);

        // Message > 600 chars rejected
        $this->actingAs($this->manajemen)
            ->post(route('master.vendor.kemitraan.undang', $vendor->uuid), [
                'message' => str_repeat('A', 601),
            ])
            ->assertSessionHasErrors('message');

        // Purchasing cannot invite partnership
        $this->actingAs($this->purchasing)
            ->postJson(route('master.vendor.kemitraan.undang', $vendor->uuid), [
                'message' => 'Tidak berhak.',
            ])
            ->assertForbidden();

        // Manajemen invites with valid message <= 600 chars
        $message = 'Kami mengundang perusahaan Anda untuk menjalin kerja sama pasok rutin bulanan.';
        $this->actingAs($this->manajemen)
            ->post(route('master.vendor.kemitraan.undang', $vendor->uuid), [
                'message' => $message,
            ])
            ->assertRedirect(route('master.vendor.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Pending->value,
            'message' => $message,
        ]);

        $this->actingAs($this->manajemen)
            ->get(route('master.vendor.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('vendors.data.0.partnership.status', StatusKerjaSama::Pending->value)
                ->where('vendors.data.0.partnership.requested_by', 'tenant')
                ->where('vendors.data.0.partnership.message', $message)
            );

        // Vendor sees the incoming invitation on Calon Mitra and can accept it
        $this->actingAs($vendorUser)
            ->get(route('kerja-sama.calon-mitra.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('tenants.data.0.uuid', $this->tenant->uuid)
                ->where('tenants.data.0.partnership.status', StatusKerjaSama::Pending->value)
                ->where('tenants.data.0.partnership.requested_by', 'tenant')
                ->where('tenants.data.0.partnership.message', $message)
            );
    }
}
