<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\RoleName;
use App\Enums\StatusKerjaSama;
use App\Enums\StatusPurchaseOrder;
use App\Enums\VerificationStatus;
use App\Helpers\LocationHelper;
use App\Models\KerjaSama;
use App\Models\PerusahaanBuyer;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\CommodityCategorySeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CalonMitraTest extends TestCase
{
    use RefreshDatabase;

    private Vendor $vendor;

    private User $vendorUser;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(CommodityCategorySeeder::class);

        $this->vendor = Vendor::create([
            'company_name' => 'PT Pemasok Nusantara',
            'slug' => 'pt-pemasok-nusantara-'.Str::lower(Str::random(6)),
            'business_entity' => 'pt',
            'tax_number' => '012345678901234',
            'is_pkp' => true,
            'contact_email' => 'vendor@pemasok.test',
            'phone' => '081234567890',
            'address' => 'Jl. Raya Industri No. 1, Kota Surabaya, Jawa Timur',
            'kategori_komoditas' => 'Pangan Pokok',
            'verification_status' => VerificationStatus::Approved->value,
            'is_active' => true,
        ]);

        $this->vendorUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Vendor->value)->value('id'),
            'vendor_id' => $this->vendor->id,
            'is_active' => true,
        ]);
    }

    private function createTenantWithOwner(array $tenantOverrides = [], string $ownerEmail = ''): PerusahaanBuyer
    {
        $tenant = PerusahaanBuyer::factory()->create(array_merge([
            'verification_status' => VerificationStatus::Approved,
            'is_active' => true,
            'tax_number' => '01.234.567.8-901.000',
            'address' => 'Jl. Pemuda No. 12',
            'city' => 'Kota Surabaya',
            'province' => 'Jawa Timur',
            'postal_code' => '60271',
        ], $tenantOverrides));

        User::factory()->create([
            'role_id' => Role::where('name', RoleName::Owner->value)->value('id'),
            'tenant_id' => $tenant->id,
            'email' => $ownerEmail !== '' ? $ownerEmail : 'owner.'.Str::lower(Str::random(6)).'@tenant.test',
            'is_active' => true,
        ]);

        return $tenant;
    }

    public function test_vendor_sees_all_active_approved_tenants_with_accurate_stats_and_province_options(): void
    {
        $tenantAgreed = $this->createTenantWithOwner([
            'company_name' => 'PT Pembeli Sepakat',
            'address' => 'Jl. Ahmad Yani No. 1, Kota Surabaya, Jawa Timur',
        ], 'sepakat@tenant.test');
        $tenantIncoming = $this->createTenantWithOwner([
            'company_name' => 'PT Pembeli Mengundang',
            'address' => 'Jl. Asia Afrika No. 8, Kota Bandung, Jawa Barat',
        ], 'mengundang@tenant.test');
        $tenantOutgoing = $this->createTenantWithOwner([
            'company_name' => 'PT Pembeli Diajukan',
            'address' => 'Jl. Pandanaran No. 5, Kota Semarang, Jawa Tengah',
        ], 'diajukan@tenant.test');
        $tenantOpen = $this->createTenantWithOwner([
            'company_name' => 'PT Pembeli Terbuka',
            'address' => 'Jl. Sudirman No. 20, Jakarta Selatan, DKI Jakarta',
        ], 'terbuka@tenant.test');

        // Excluded platform tenants
        $this->createTenantWithOwner([
            'company_name' => 'PT Pembeli Pending',
            'verification_status' => VerificationStatus::Pending,
            'is_active' => true,
        ]);
        $this->createTenantWithOwner([
            'company_name' => 'PT Pembeli Nonaktif',
            'verification_status' => VerificationStatus::Approved,
            'is_active' => false,
        ]);

        KerjaSama::create([
            'tenant_id' => $tenantAgreed->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Agreed,
        ]);
        KerjaSama::create([
            'tenant_id' => $tenantIncoming->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Pending,
            'message' => 'Mohon bergabung menjadi mitra pasok beras kami.',
        ]);
        KerjaSama::create([
            'tenant_id' => $tenantOutgoing->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Pending,
        ]);

        $this->actingAs($this->vendorUser)
            ->get(route('kerja-sama.calon-mitra.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('KerjaSama/CalonMitra/Index')
                ->where('partner_stats.total', 4)
                ->where('partner_stats.agreed', 1)
                ->where('partner_stats.incoming_invitation', 1)
                ->where('partner_stats.outgoing_pending', 1)
                ->where('province_options', LocationHelper::OFFICIAL_PROVINCES)
                ->has('province_options', 38)
                ->has('tenants.data', 4)
            );
    }

    public function test_vendor_can_filter_by_location_search_and_partnership_status(): void
    {
        $tenantSby = $this->createTenantWithOwner([
            'company_name' => 'PT Mitra Surabaya',
            'address' => 'Jl. Basuki Rahmat No. 10',
            'city' => 'Kota Surabaya',
            'province' => 'Jawa Timur',
            'postal_code' => '60271',
        ], 'sby-owner@tenant.test');
        $tenantBdg = $this->createTenantWithOwner([
            'company_name' => 'PT Mitra Bandung',
            'address' => 'Jl. Braga No. 2',
            'city' => 'Kota Bandung',
            'province' => 'Jawa Barat',
            'postal_code' => '40111',
        ], 'bdg-owner@tenant.test');

        KerjaSama::create([
            'tenant_id' => $tenantSby->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Agreed,
        ]);
        KerjaSama::create([
            'tenant_id' => $tenantBdg->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Pending,
        ]);

        // Filter lokasi by official province
        $this->actingAs($this->vendorUser)
            ->get(route('kerja-sama.calon-mitra.index', ['lokasi' => 'Jawa Timur']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('tenants.data', 1)
                ->where('tenants.data.0.uuid', $tenantSby->uuid)
                ->where('tenants.data.0.city', 'Kota Surabaya')
                ->where('tenants.data.0.province', 'Jawa Timur')
            );

        // Disambiguate Papua vs Papua Barat Daya
        $tenantPapua = $this->createTenantWithOwner([
            'company_name' => 'PT Mitra Jayapura',
            'address' => 'Jl. Raya Abepura No. 1',
            'city' => 'Kota Jayapura',
            'province' => 'Papua',
            'postal_code' => '99351',
        ], 'jayapura@tenant.test');
        $this->createTenantWithOwner([
            'company_name' => 'PT Mitra Sorong',
            'address' => 'Jl. Basuki Rahmat No. 3',
            'city' => 'Kota Sorong',
            'province' => 'Papua Barat Daya',
            'postal_code' => '98416',
        ], 'sorong@tenant.test');

        $this->actingAs($this->vendorUser)
            ->get(route('kerja-sama.calon-mitra.index', ['lokasi' => 'Papua']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('tenants.data', 1)
                ->where('tenants.data.0.uuid', $tenantPapua->uuid)
                ->where('tenants.data.0.province', 'Papua')
            );

        // Filter search by owner email
        $this->actingAs($this->vendorUser)
            ->get(route('kerja-sama.calon-mitra.index', ['search' => 'bdg-owner@tenant.test']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('tenants.data', 1)
                ->where('tenants.data.0.uuid', $tenantBdg->uuid)
                ->where('tenants.data.0.contact_email', 'bdg-owner@tenant.test')
            );

        // Filter partnership_status = incoming_invitation
        $this->actingAs($this->vendorUser)
            ->get(route('kerja-sama.calon-mitra.index', ['partnership_status' => 'incoming_invitation']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('tenants.data', 1)
                ->where('tenants.data.0.uuid', $tenantBdg->uuid)
            );
    }

    public function test_resource_hides_tax_number_and_address_until_partnership_is_agreed(): void
    {
        $tenantPending = $this->createTenantWithOwner([
            'company_name' => 'PT Belum Sepakat',
            'tax_number' => '99.888.777.6-555.000',
            'address' => 'Jl. Rahasia Pengiriman No. 99',
            'city' => 'Kota Surabaya',
            'province' => 'Jawa Timur',
            'postal_code' => '60271',
        ]);
        $tenantAgreed = $this->createTenantWithOwner([
            'company_name' => 'PT Sudah Sepakat',
            'tax_number' => '11.222.333.4-555.000',
            'address' => 'Jl. Gudang Utama No. 88',
            'city' => 'Kota Bandung',
            'province' => 'Jawa Barat',
            'postal_code' => '40111',
        ]);

        KerjaSama::create([
            'tenant_id' => $tenantAgreed->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Agreed,
        ]);

        $this->actingAs($this->vendorUser)
            ->get(route('kerja-sama.calon-mitra.index', ['partnership_status' => 'none']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('tenants.data', 1)
                ->where('tenants.data.0.uuid', $tenantPending->uuid)
                ->where('tenants.data.0.tax_number', null)
                ->where('tenants.data.0.address', null)
            );

        $this->actingAs($this->vendorUser)
            ->get(route('kerja-sama.calon-mitra.index', ['partnership_status' => 'agreed']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('tenants.data', 1)
                ->where('tenants.data.0.uuid', $tenantAgreed->uuid)
                ->where('tenants.data.0.tax_number', '112223334555000')
                ->where('tenants.data.0.address', 'Jl. Gudang Utama No. 88, Kota Bandung, Jawa Barat 40111')
                ->where('tenants.data.0.postal_code', '40111')
            );
    }

    public function test_vendor_can_submit_cancel_and_reapply_partnership(): void
    {
        $tenant = $this->createTenantWithOwner();

        // Submit with optional message
        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.ajukan', $tenant->uuid), [
                'message' => 'Kami siap memasok rutin setiap minggu.',
            ])
            ->assertRedirect(route('kerja-sama.calon-mitra.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $tenant->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Pending->value,
            'message' => 'Kami siap memasok rutin setiap minggu.',
        ]);

        // Cancel outgoing request
        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.batalkan', $tenant->uuid))
            ->assertRedirect(route('kerja-sama.calon-mitra.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $tenant->id,
            'vendor_id' => $this->vendor->id,
            'status' => StatusKerjaSama::Cancelled->value,
        ]);

        // Re-apply after cancellation
        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.ajukan', $tenant->uuid), [
                'message' => 'Pengajuan ulang dengan penawaran terbaru.',
            ])
            ->assertRedirect(route('kerja-sama.calon-mitra.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $tenant->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'vendor',
            'status' => StatusKerjaSama::Pending->value,
            'message' => 'Pengajuan ulang dengan penawaran terbaru.',
        ]);
    }

    public function test_vendor_can_respond_to_incoming_invitation_from_calon_mitra(): void
    {
        $tenantAccept = $this->createTenantWithOwner();
        $tenantReject = $this->createTenantWithOwner();

        KerjaSama::create([
            'tenant_id' => $tenantAccept->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Pending,
            'message' => 'Undangan resmi.',
        ]);
        KerjaSama::create([
            'tenant_id' => $tenantReject->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Pending,
        ]);

        // Accept
        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.tanggapi', $tenantAccept->uuid), [
                'action' => 'accept',
            ])
            ->assertRedirect(route('kerja-sama.calon-mitra.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $tenantAccept->id,
            'vendor_id' => $this->vendor->id,
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        // Reject requires reason
        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.tanggapi', $tenantReject->uuid), [
                'action' => 'reject',
                'rejection_reason' => '',
            ])
            ->assertSessionHasErrors(['rejection_reason']);

        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.tanggapi', $tenantReject->uuid), [
                'action' => 'reject',
                'rejection_reason' => 'Jarak pengiriman terlalu jauh untuk armada kami.',
            ])
            ->assertRedirect(route('kerja-sama.calon-mitra.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $tenantReject->id,
            'vendor_id' => $this->vendor->id,
            'status' => StatusKerjaSama::Rejected->value,
            'rejection_reason' => 'Jarak pengiriman terlalu jauh untuk armada kami.',
        ]);
    }

    public function test_vendor_can_end_partnership_only_when_no_active_po_exists(): void
    {
        $tenant = $this->createTenantWithOwner();

        KerjaSama::create([
            'tenant_id' => $tenant->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Agreed,
        ]);

        $po = PurchaseOrder::factory()->create([
            'perusahaan_buyer_id' => $tenant->id,
            'vendor_id' => $this->vendor->id,
            'status' => StatusPurchaseOrder::Disepakati,
        ]);

        // Blocked by active PO (BR-19)
        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.akhiri', $tenant->uuid))
            ->assertSessionHasErrors(['partnership']);

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $tenant->id,
            'vendor_id' => $this->vendor->id,
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        // Once PO is Lunas, ending succeeds
        $po->update(['status' => StatusPurchaseOrder::Lunas]);

        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.akhiri', $tenant->uuid))
            ->assertRedirect(route('kerja-sama.calon-mitra.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $tenant->id,
            'vendor_id' => $this->vendor->id,
            'status' => StatusKerjaSama::Cancelled->value,
        ]);
    }

    public function test_vendor_partnership_message_is_limited_to_600_characters(): void
    {
        $tenant = $this->createTenantWithOwner();

        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.ajukan', $tenant->uuid), [
                'message' => str_repeat('B', 601),
            ])
            ->assertSessionHasErrors('message');

        $validMessage = str_repeat('B', 600);
        $this->actingAs($this->vendorUser)
            ->post(route('kerja-sama.calon-mitra.ajukan', $tenant->uuid), [
                'message' => $validMessage,
            ])
            ->assertRedirect(route('kerja-sama.calon-mitra.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('partnerships', [
            'tenant_id' => $tenant->id,
            'vendor_id' => $this->vendor->id,
            'message' => $validMessage,
        ]);
    }
}
