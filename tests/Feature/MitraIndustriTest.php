<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\VerificationStatus;
use App\Models\DokumenLegalitasVendor;
use App\Models\PerusahaanBuyer;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class MitraIndustriTest extends TestCase
{
    use RefreshDatabase;

    private User $superadmin;

    private User $manajemen;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed([RoleSeeder::class, PermissionSeeder::class]);

        $this->superadmin = User::factory()->create([
            'role_id' => 1, // Superadmin
            'name' => 'Super Administrator',
            'email' => 'superadmin@pagora.test',
            'is_active' => true,
        ]);

        $this->manajemen = User::factory()->create([
            'role_id' => 5, // Manajemen (Tenant)
            'name' => 'Staff Manajemen',
            'email' => 'manajemen@pagora.test',
            'is_active' => true,
        ]);
    }

    private function createTenant(array $attributes = []): PerusahaanBuyer
    {
        return PerusahaanBuyer::factory()->create(array_merge([
            'company_name' => 'PT Buyer Mitra Industri',
            'tax_number' => '01.234.567.8-901.000',
            'address' => 'Jl. Jenderal Sudirman No. 10, Jakarta Pusat',
            'verification_status' => VerificationStatus::Pending,
        ], $attributes));
    }

    private function createVendor(array $attributes = []): Vendor
    {
        $name = $attributes['company_name'] ?? 'PT Rekanan Vendor Sukses';
        $slug = Str::slug($name).'-'.Str::lower(Str::random(6));

        return Vendor::create(array_merge([
            'company_name' => $name,
            'slug' => $slug,
            'contact_email' => 'vendor@rekanan.test',
            'phone' => '081234567890',
            'kategori_komoditas' => 'Beras & Jagung',
            'verification_status' => VerificationStatus::Approved,
            'is_active' => true,
        ], $attributes));
    }

    public function test_unauthenticated_user_cannot_access_mitra_industri(): void
    {
        $response = $this->get('/manajemen/mitra-industri');
        $response->assertRedirect('/login');
    }

    public function test_non_superadmin_cannot_access_mitra_industri(): void
    {
        $response = $this->actingAs($this->manajemen)->get('/manajemen/mitra-industri');
        $response->assertForbidden();
    }

    public function test_superadmin_can_access_mitra_industri_tenant_tab(): void
    {
        $this->createTenant();

        $response = $this->actingAs($this->superadmin)->get('/manajemen/mitra-industri?tab=tenant');

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Master/MitraIndustri/Index')
            ->where('active_tab', 'tenant')
            ->has('tenants.data', 1)
            ->where('tenants.meta.total', 1)
            ->where('tenant_stats', fn ($stats) => $stats['total'] === 1
                && $stats['pending'] === 1
                && $stats['approved'] === 0
                && $stats['rejected'] === 0)
        );
    }

    public function test_superadmin_can_access_unified_vendor_tab_and_filter_statuses(): void
    {
        $pendingVendor = $this->createVendor([
            'company_name' => 'PT Pending Vendor',
            'contact_email' => 'pending@rekanan.test',
            'verification_status' => VerificationStatus::Pending,
            'is_active' => true,
        ]);
        DokumenLegalitasVendor::create([
            'vendor_id' => $pendingVendor->id,
            'document_type' => 'nib',
            'document_number' => 'NIB-12345678',
            'file_path' => 'legalitas/nib.pdf',
            'verification_status' => VerificationStatus::Pending,
        ]);

        $approvedVendor = $this->createVendor([
            'company_name' => 'PT Disetujui Vendor',
            'contact_email' => 'approved@rekanan.test',
            'verification_status' => VerificationStatus::Approved,
            'is_active' => true,
        ]);

        $blockedVendor = $this->createVendor([
            'company_name' => 'PT Diblokir Vendor',
            'contact_email' => 'blocked@rekanan.test',
            'verification_status' => VerificationStatus::Approved,
            'is_active' => false,
            'block_reason' => 'Pelanggaran pengiriman',
        ]);

        $response = $this->actingAs($this->superadmin)->get('/manajemen/mitra-industri?tab=vendor');

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Master/MitraIndustri/Index')
            ->where('active_tab', 'vendor')
            ->has('vendor_docs.data', 3)
            ->where('vendor_docs.meta.total', 3)
            ->where('vendor_tab_stats', fn ($stats) => $stats['total'] === 3
                && $stats['approved'] === 1
                && $stats['pending'] === 1
                && $stats['rejected'] === 0
                && $stats['blocked'] === 1)
            ->has('vendor_stats', fn ($stats) => $stats
                ->where('total_vendors', 3)
                ->where('active_vendors', 2)
                ->where('blocked_vendors', 1)
                ->where('pending_review_vendors', 1)
            )
        );

        // Filter approved excludes blocked vendor
        $this->actingAs($this->superadmin)
            ->get('/manajemen/mitra-industri?tab=vendor&status=approved')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('vendor_docs.data', 1)
                ->where('vendor_docs.data.0.uuid', $approvedVendor->uuid)
            );

        // Filter blocked returns only blocked vendor with block_reason
        $this->actingAs($this->superadmin)
            ->get('/manajemen/mitra-industri?tab=vendor&status=blocked')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('vendor_docs.data', 1)
                ->where('vendor_docs.data.0.uuid', $blockedVendor->uuid)
                ->where('vendor_docs.data.0.is_active', false)
                ->where('vendor_docs.data.0.block_reason', 'Pelanggaran pengiriman')
            );
    }

    public function test_superadmin_can_verify_tenant_via_mitra_industri(): void
    {
        $tenant = $this->createTenant();
        $owner = User::factory()->create([
            'role_id' => 6,
            'tenant_id' => $tenant->id,
            'is_active' => false,
        ]);

        $response = $this->actingAs($this->superadmin)->post(
            "/manajemen/mitra-industri/tenant/{$tenant->uuid}/verifikasi",
            [
                'aksi' => 'approve',
            ]
        );

        $response->assertSessionHas('success');
        $tenant->refresh();
        $this->assertSame(VerificationStatus::Approved, $tenant->verification_status);
        $this->assertTrue($owner->fresh()->is_active);
    }

    public function test_superadmin_can_verify_vendor_doc_via_mitra_industri(): void
    {
        $vendor = $this->createVendor(['verification_status' => VerificationStatus::Pending]);
        $vendorUser = User::factory()->create([
            'role_id' => 4,
            'vendor_id' => $vendor->id,
            'is_active' => false,
        ]);
        $doc = DokumenLegalitasVendor::create([
            'vendor_id' => $vendor->id,
            'document_type' => 'nib',
            'document_number' => 'NIB-99998888',
            'file_path' => 'legalitas/nib.pdf',
            'verification_status' => VerificationStatus::Pending,
        ]);

        $response = $this->actingAs($this->superadmin)->post(
            "/manajemen/mitra-industri/vendor/{$doc->uuid}/verifikasi",
            [
                'aksi' => 'approve',
            ]
        );

        $response->assertSessionHas('success');
        $doc->refresh();
        $this->assertSame(VerificationStatus::Approved, $doc->verification_status);
        $this->assertTrue($vendorUser->fresh()->is_active);
    }

    public function test_superadmin_can_reject_and_download_vendor_doc_via_mitra_industri(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('legalitas/nib-reject.pdf', 'dummy-pdf');

        $vendor = $this->createVendor([
            'contact_email' => 'reject.vendor@rekanan.test',
            'verification_status' => VerificationStatus::Pending,
        ]);
        $doc = DokumenLegalitasVendor::create([
            'vendor_id' => $vendor->id,
            'document_type' => 'nib',
            'document_number' => 'NIB-00001111',
            'file_path' => 'legalitas/nib-reject.pdf',
            'verification_status' => VerificationStatus::Pending,
        ]);

        $this->actingAs($this->superadmin)
            ->get("/manajemen/mitra-industri/vendor/{$doc->uuid}/file")
            ->assertOk();

        $this->actingAs($this->superadmin)->post(
            "/manajemen/mitra-industri/vendor/{$doc->uuid}/verifikasi",
            [
                'aksi' => 'reject',
                'rejection_reason' => 'Nomor NIB buram dan tidak terbaca.',
            ]
        )->assertSessionHas('success');

        $doc->refresh();
        $this->assertSame(VerificationStatus::Rejected, $doc->verification_status);
        $this->assertSame('Nomor NIB buram dan tidak terbaca.', $doc->rejection_reason);
    }

    public function test_superadmin_can_block_and_unblock_vendor_via_mitra_industri(): void
    {
        $vendor = $this->createVendor(['is_active' => true]);

        // Blokir
        $response = $this->actingAs($this->superadmin)->post(
            "/manajemen/mitra-industri/vendor/{$vendor->uuid}/blokir",
            [
                'block_reason' => 'Vendor melanggar ketentuan operasional platform.',
            ]
        );

        $response->assertSessionHas('success');
        $vendor->refresh();
        $this->assertFalse($vendor->is_active);
        $this->assertSame('Vendor melanggar ketentuan operasional platform.', $vendor->block_reason);

        // Buka Blokir
        $responseUnblock = $this->actingAs($this->superadmin)->post(
            "/manajemen/mitra-industri/vendor/{$vendor->uuid}/buka-blokir"
        );

        $responseUnblock->assertSessionHas('success');
        $vendor->refresh();
        $this->assertTrue($vendor->is_active);
    }

    public function test_superadmin_can_bulk_approve_and_reject_vendor_docs_via_mitra_industri(): void
    {
        $vendor = $this->createVendor(['verification_status' => VerificationStatus::Pending]);
        $vendorUser = User::factory()->create([
            'role_id' => 4,
            'vendor_id' => $vendor->id,
            'is_active' => false,
        ]);

        $doc1 = DokumenLegalitasVendor::create([
            'vendor_id' => $vendor->id,
            'document_type' => 'npwp',
            'document_number' => '01.234.567.8-901.000',
            'file_path' => 'legalitas/npwp.pdf',
            'verification_status' => VerificationStatus::Pending,
        ]);
        $doc2 = DokumenLegalitasVendor::create([
            'vendor_id' => $vendor->id,
            'document_type' => 'nib',
            'document_number' => '912030088766',
            'file_path' => 'legalitas/nib.pdf',
            'verification_status' => VerificationStatus::Pending,
        ]);

        $this->actingAs($this->superadmin)
            ->post("/manajemen/mitra-industri/vendor/{$vendor->uuid}/verifikasi-semua", [
                'aksi' => 'approve',
            ])
            ->assertSessionHas('success');

        $this->assertSame(VerificationStatus::Approved, $vendor->fresh()->verification_status);
        $this->assertSame(VerificationStatus::Approved, $doc1->fresh()->verification_status);
        $this->assertSame(VerificationStatus::Approved, $doc2->fresh()->verification_status);
        $this->assertTrue($vendorUser->fresh()->is_active);

        $rejectedVendor = $this->createVendor([
            'verification_status' => VerificationStatus::Pending,
            'contact_email' => 'vendor-rejected@rekanan.test',
        ]);
        $rejectedDoc = DokumenLegalitasVendor::create([
            'vendor_id' => $rejectedVendor->id,
            'document_type' => 'npwp',
            'document_number' => '02.234.567.8-901.000',
            'file_path' => 'legalitas/npwp-2.pdf',
            'verification_status' => VerificationStatus::Pending,
        ]);

        $this->actingAs($this->superadmin)
            ->post("/manajemen/mitra-industri/vendor/{$rejectedVendor->uuid}/verifikasi-semua", [
                'aksi' => 'reject',
                'rejection_reason' => 'Dokumen tidak lengkap.',
            ])
            ->assertSessionHas('success');

        $this->assertSame(VerificationStatus::Rejected, $rejectedVendor->fresh()->verification_status);
        $this->assertSame(VerificationStatus::Rejected, $rejectedDoc->fresh()->verification_status);
        $this->assertSame('Dokumen tidak lengkap.', $rejectedDoc->fresh()->rejection_reason);
    }
}
