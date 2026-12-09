<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\RoleName;
use App\Enums\VerificationStatus;
use App\Models\DokumenLegalitasTenant;
use App\Models\DokumenLegalitasVendor;
use App\Models\PerusahaanBuyer;
use App\Models\Role;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\DokumenLegalitasTenantSeeder;
use Database\Seeders\PerusahaanBuyerSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ManajemenPerusahaanTest extends TestCase
{
    use RefreshDatabase;

    private PerusahaanBuyer $tenant;

    private Vendor $vendor;

    private User $ownerUser;

    private User $vendorUser;

    private User $purchasingUser;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);

        // 1. Setup Tenant & Owner
        $this->tenant = PerusahaanBuyer::factory()->create([
            'company_name' => 'PT Pagora Sumber Makmur',
            'tax_number' => '012345678111000',
            'phone' => '+6281200001111',
            'address' => 'Jl. Sudirman No. 10 Jakarta Pusat',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $this->ownerUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Owner->value)->value('id'),
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        // 2. Setup Vendor & Vendor User
        $this->vendor = Vendor::create([
            'company_name' => 'CV Berkah Tani Nusantara',
            'slug' => 'cv-berkah-tani-nusantara-abc123',
            'business_entity' => 'cv',
            'tax_number' => '023456789222000',
            'is_pkp' => true,
            'contact_email' => 'kontak@berkahtani.test',
            'phone' => '+6281234567890',
            'address' => 'Jl. Malioboro No. 25 Yogyakarta',
            'kategori_komoditas' => 'Pangan Pokok',
            'verification_status' => VerificationStatus::Approved->value,
            'is_active' => true,
        ]);

        $this->vendorUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Vendor->value)->value('id'),
            'vendor_id' => $this->vendor->id,
            'is_active' => true,
        ]);

        // 3. Setup Staff User (Purchasing)
        $this->purchasingUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Purchasing->value)->value('id'),
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);
    }

    public function test_guest_cannot_access_manajemen_perusahaan(): void
    {
        $this->get('/manajemen/perusahaan')->assertRedirect('/login');
        $this->put('/manajemen/perusahaan', [
            'company_name' => 'PT Baru',
        ])->assertRedirect('/login');
    }

    public function test_staff_role_cannot_access_manajemen_perusahaan(): void
    {
        $this->actingAs($this->purchasingUser)
            ->get('/manajemen/perusahaan')
            ->assertForbidden();

        $this->actingAs($this->purchasingUser)
            ->put('/manajemen/perusahaan', [
                'company_name' => 'PT Modifikasi Ilegal',
                'phone' => '081234567890',
                'address' => 'Jl. Baru No. 1',
            ])
            ->assertForbidden();
    }

    public function test_owner_can_view_own_company_profile_with_pure_digit_npwp(): void
    {
        $superadmin = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Superadmin->value)->value('id'),
            'name' => 'Super Administrator',
            'is_active' => true,
        ]);

        // Even if legacy DB row contains formatted NPWP with dots/dashes, view returns pure digits.
        $this->tenant->update([
            'tax_number' => '01.234.567.8-111.000',
            'verified_by' => $superadmin->id,
            'verified_at' => now(),
        ]);

        $response = $this->actingAs($this->ownerUser)->get('/manajemen/perusahaan');

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Manajemen/Perusahaan/Index')
                ->where('perusahaan.tipe', 'tenant')
                ->where('perusahaan.uuid', $this->tenant->uuid)
                ->where('perusahaan.company_name', 'PT Pagora Sumber Makmur')
                ->where('perusahaan.tax_number', '012345678111000')
                ->where('perusahaan.phone', '+6281200001111')
                ->where('perusahaan.address', 'Jl. Sudirman No. 10 Jakarta Pusat')
                ->where('perusahaan.verified_by', 'Superadmin')
                ->where('perusahaan.verification_status', 'approved')
                ->has('province_options', 38)
                ->missing('perusahaan.id')
            );
    }

    public function test_owner_can_update_own_company_profile_and_npwp_stays_locked(): void
    {
        $response = $this->actingAs($this->ownerUser)->put('/manajemen/perusahaan', [
            'company_name' => 'PT Pagora Agro Mandiri',
            'tax_number' => '999999999999999', // attempted override must be ignored
            'phone' => '081299887766',
            'address' => 'Jl. Gatot Subroto Kav. 55',
            'city' => 'Jakarta Selatan',
            'province' => 'DKI Jakarta',
            'postal_code' => '12950',
        ]);

        $response->assertRedirect('/manajemen/perusahaan');
        $response->assertSessionHas('success', 'Data profil perusahaan berhasil diperbarui.');

        $this->assertDatabaseHas('tenants', [
            'id' => $this->tenant->id,
            'company_name' => 'PT Pagora Agro Mandiri',
            'tax_number' => '012345678111000',
            'phone' => '+6281299887766',
            'address' => 'Jl. Gatot Subroto Kav. 55',
            'city' => 'Jakarta Selatan',
            'province' => 'DKI Jakarta',
            'postal_code' => '12950',
        ]);
    }

    public function test_owner_validation_requires_valid_phone_and_address(): void
    {
        $response = $this->actingAs($this->ownerUser)->put('/manajemen/perusahaan', [
            'company_name' => 'PT',
            'phone' => '123',
            'address' => 'abc',
            'city' => '',
            'province' => 'Provinsi Tidak Resmi',
            'postal_code' => '123',
        ]);

        $response->assertSessionHasErrors(['company_name', 'phone', 'address', 'city', 'province', 'postal_code']);
    }

    public function test_vendor_can_view_own_company_profile(): void
    {
        $response = $this->actingAs($this->vendorUser)->get('/manajemen/perusahaan');

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Manajemen/Perusahaan/Index')
                ->where('perusahaan.tipe', 'vendor')
                ->where('perusahaan.uuid', $this->vendor->uuid)
                ->where('perusahaan.company_name', 'CV Berkah Tani Nusantara')
                ->where('perusahaan.business_entity', 'cv')
                ->where('perusahaan.is_pkp', true)
                ->where('perusahaan.tax_number', '023456789222000')
                ->where('perusahaan.contact_email', 'kontak@berkahtani.test')
                ->where('perusahaan.phone', '+6281234567890')
                ->where('perusahaan.address', 'Jl. Malioboro No. 25 Yogyakarta')
                ->where('perusahaan.verification_status', 'approved')
                ->missing('perusahaan.id')
            );
    }

    public function test_vendor_can_update_own_company_profile_and_legal_fields_stay_locked(): void
    {
        $oldSlug = $this->vendor->slug;

        $response = $this->actingAs($this->vendorUser)->put('/manajemen/perusahaan', [
            'company_name' => 'CV Berkah Tani Mandiri Sejahtera',
            'tax_number' => '999999999999999', // locked
            'business_entity' => 'pt', // locked
            'is_pkp' => false, // locked
            'contact_email' => 'admin@berkahtani.com',
            'phone' => '089876543210',
            'address' => 'Jl. Gejayan No. 10',
            'city' => 'Kabupaten Sleman',
            'province' => 'DI Yogyakarta',
            'postal_code' => '55281',
        ]);

        $response->assertRedirect('/manajemen/perusahaan');
        $response->assertSessionHas('success', 'Data profil perusahaan berhasil diperbarui.');

        $this->vendor->refresh();

        $this->assertSame('CV Berkah Tani Mandiri Sejahtera', $this->vendor->company_name);
        $this->assertSame('023456789222000', $this->vendor->tax_number);
        $this->assertSame('cv', $this->vendor->business_entity);
        $this->assertTrue($this->vendor->is_pkp);
        $this->assertSame('admin@berkahtani.com', $this->vendor->contact_email);
        $this->assertSame('+6289876543210', $this->vendor->phone);
        $this->assertSame('Jl. Gejayan No. 10', $this->vendor->address);
        $this->assertSame('Kabupaten Sleman', $this->vendor->city);
        $this->assertSame('DI Yogyakarta', $this->vendor->province);
        $this->assertSame('55281', $this->vendor->postal_code);
        $this->assertNotSame($oldSlug, $this->vendor->slug);
        $this->assertStringStartsWith('cv-berkah-tani-mandiri-sejahtera-', $this->vendor->slug);
    }

    public function test_vendor_cannot_use_email_already_registered_by_another_vendor(): void
    {
        Vendor::create([
            'company_name' => 'CV Rival',
            'slug' => 'cv-rival-'.Str::lower(Str::random(6)),
            'tax_number' => '031112223444000',
            'contact_email' => 'rival@vendor.test',
            'phone' => '+62811111111',
            'address' => 'Alamat Rival Lengkap',
            'verification_status' => 'approved',
            'is_active' => true,
        ]);

        $this->actingAs($this->vendorUser)->put('/manajemen/perusahaan', [
            'company_name' => 'CV Berkah Tani Nusantara',
            'contact_email' => 'rival@vendor.test',
            'phone' => '081234567890',
            'address' => 'Jl. Malioboro No. 25',
            'city' => 'Kota Yogyakarta',
            'province' => 'DI Yogyakarta',
            'postal_code' => '55213',
        ])->assertSessionHasErrors(['contact_email']);
    }

    public function test_api_json_response(): void
    {
        // 1. Get JSON
        $getResponse = $this->actingAs($this->ownerUser)
            ->getJson('/manajemen/perusahaan');

        $getResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.company_name', 'PT Pagora Sumber Makmur')
            ->assertJsonPath('data.tax_number', '012345678111000');

        // 2. Put JSON
        $putResponse = $this->actingAs($this->ownerUser)
            ->putJson('/manajemen/perusahaan', [
                'company_name' => 'PT Pagora Updated Via API',
                'phone' => '081234567890',
                'address' => 'Jl. Alamat Baru No. 123',
                'city' => 'Kota Surabaya',
                'province' => 'Jawa Timur',
                'postal_code' => '60293',
            ]);

        $putResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.company_name', 'PT Pagora Updated Via API')
            ->assertJsonPath('data.phone', '+6281234567890');
    }

    public function test_owner_can_view_and_download_own_tenant_legal_documents_only(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('perusahaan/legalitas/tenant-npwp.pdf', '%PDF-1.4 mock');
        Storage::disk('local')->put('perusahaan/legalitas/other-npwp.pdf', '%PDF-1.4 secret');

        $ownDoc = DokumenLegalitasTenant::create([
            'tenant_id' => $this->tenant->id,
            'document_type' => 'npwp',
            'document_number' => '012345678111000',
            'file_path' => 'perusahaan/legalitas/tenant-npwp.pdf',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $otherTenant = PerusahaanBuyer::factory()->create();
        $otherDoc = DokumenLegalitasTenant::create([
            'tenant_id' => $otherTenant->id,
            'document_type' => 'npwp',
            'document_number' => '099999999999000',
            'file_path' => 'perusahaan/legalitas/other-npwp.pdf',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $this->actingAs($this->ownerUser)
            ->get('/manajemen/perusahaan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('perusahaan.documents', 1)
                ->where('perusahaan.documents.0.uuid', $ownDoc->uuid)
                ->where('perusahaan.documents.0.file_url', route('manajemen.perusahaan.dokumen.download', $ownDoc->uuid))
            );

        $this->actingAs($this->ownerUser)
            ->get(route('manajemen.perusahaan.dokumen.download', $ownDoc->uuid))
            ->assertOk();

        $this->actingAs($this->ownerUser)
            ->getJson(route('manajemen.perusahaan.dokumen.download', $otherDoc->uuid))
            ->assertNotFound();
    }

    public function test_vendor_can_view_and_download_own_vendor_legal_documents_only(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('vendor/dokumen/own-npwp.pdf', '%PDF-1.4 own');
        Storage::disk('local')->put('vendor/dokumen/rival-npwp.pdf', '%PDF-1.4 rival');

        $ownDoc = DokumenLegalitasVendor::create([
            'vendor_id' => $this->vendor->id,
            'document_type' => 'npwp',
            'document_number' => '023456789222000',
            'file_path' => 'vendor/dokumen/own-npwp.pdf',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $rivalVendor = Vendor::factory()->create();
        $rivalDoc = DokumenLegalitasVendor::create([
            'vendor_id' => $rivalVendor->id,
            'document_type' => 'npwp',
            'document_number' => '031112223444000',
            'file_path' => 'vendor/dokumen/rival-npwp.pdf',
            'verification_status' => VerificationStatus::Approved,
        ]);

        $this->actingAs($this->vendorUser)
            ->get('/manajemen/perusahaan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('perusahaan.documents', 1)
                ->where('perusahaan.documents.0.uuid', $ownDoc->uuid)
                ->where('perusahaan.documents.0.file_url', route('manajemen.perusahaan.dokumen.download', $ownDoc->uuid))
            );

        $this->actingAs($this->vendorUser)
            ->get(route('manajemen.perusahaan.dokumen.download', $ownDoc->uuid))
            ->assertOk();

        $this->actingAs($this->vendorUser)
            ->getJson(route('manajemen.perusahaan.dokumen.download', $rivalDoc->uuid))
            ->assertNotFound();
    }

    public function test_dokumen_legalitas_tenant_seeder_populates_pagora_documents(): void
    {
        $this->seed(PerusahaanBuyerSeeder::class);
        $this->seed(DokumenLegalitasTenantSeeder::class);

        $pagora = PerusahaanBuyer::where('company_name', 'PT Pagora Nusantara')->firstOrFail();

        $this->assertSame('perusahaan/legalitas/pagora-npwp.pdf', $pagora->legal_document_path);
        $this->assertSame(3, $pagora->legalDocuments()->count());
        $this->assertDatabaseHas('tenant_legal_documents', [
            'tenant_id' => $pagora->id,
            'document_type' => 'npwp',
            'document_number' => '012345678012000',
        ]);
    }
}
