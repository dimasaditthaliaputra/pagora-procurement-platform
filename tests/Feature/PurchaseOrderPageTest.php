<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\NegotiationStatus;
use App\Enums\RoleName;
use App\Enums\StatusKerjaSama;
use App\Enums\StatusPurchaseOrder;
use App\Models\KerjaSama;
use App\Models\Komoditas;
use App\Models\PerusahaanBuyer;
use App\Models\PoItem;
use App\Models\PrediksiHarga;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\TenantCommodity;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PurchaseOrderPageTest extends TestCase
{
    use RefreshDatabase;

    private PerusahaanBuyer $tenantA;

    private PerusahaanBuyer $tenantB;

    private Vendor $vendor;

    private Komoditas $commodityBeras;

    private Komoditas $commodityJagung;

    private User $purchasingUser;

    private User $ownerUser;

    private User $vendorUser;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);

        // 1. Setup Tenant A & Users
        $this->tenantA = PerusahaanBuyer::factory()->create([
            'company_name' => 'PT Pangan Mandiri Nusantara',
        ]);

        $this->purchasingUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Purchasing->value)->value('id'),
            'tenant_id' => $this->tenantA->id,
            'is_active' => true,
        ]);

        $this->ownerUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Owner->value)->value('id'),
            'tenant_id' => $this->tenantA->id,
            'is_active' => true,
        ]);

        // 2. Setup Tenant B
        $this->tenantB = PerusahaanBuyer::factory()->create([
            'company_name' => 'PT Sumber Makmur Lain',
        ]);

        // 3. Setup Vendor & Vendor User
        $this->vendor = Vendor::create([
            'company_name' => 'CV Mitra Tani Berkah',
            'slug' => 'cv-mitra-tani-berkah-'.Str::lower(Str::random(6)),
            'tax_number' => '01.234.567.8-999.000',
            'contact_email' => 'kontak@mitratani.test',
            'phone' => '081234567890',
            'address' => 'Jl. Kebon Agung No. 12 Sleman',
            'verification_status' => 'approved',
            'is_active' => true,
        ]);

        $this->vendorUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Vendor->value)->value('id'),
            'vendor_id' => $this->vendor->id,
            'is_active' => true,
        ]);

        // 4. Setup Partnership (Tenant A <-> Vendor) with status 'agreed'
        KerjaSama::create([
            'uuid' => (string) Str::uuid(),
            'tenant_id' => $this->tenantA->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        // 5. Setup Commodities & Tenant Commodities
        $this->commodityBeras = Komoditas::create([
            'name' => 'Beras Pandan Wangi',
            'slug' => 'beras-pandan-wangi-'.Str::lower(Str::random(5)),
            'sku' => 'BRS-PW',
            'unit' => 'kg',
            'is_active' => true,
        ]);

        $this->commodityJagung = Komoditas::create([
            'name' => 'Jagung Pipil Kering',
            'slug' => 'jagung-pipil-kering-'.Str::lower(Str::random(5)),
            'sku' => 'JGG-PK',
            'unit' => 'kg',
            'is_active' => true,
        ]);

        TenantCommodity::create([
            'tenant_id' => $this->tenantA->id,
            'commodity_id' => $this->commodityBeras->id,
            'is_active' => true,
        ]);

        TenantCommodity::create([
            'tenant_id' => $this->tenantA->id,
            'commodity_id' => $this->commodityJagung->id,
            'is_active' => true,
        ]);
    }

    private function createPurchaseOrder(
        PerusahaanBuyer $tenant,
        Vendor $vendor,
        User $creator,
        StatusPurchaseOrder $status = StatusPurchaseOrder::Draft
    ): PurchaseOrder {
        $po = PurchaseOrder::create([
            'uuid' => (string) Str::uuid(),
            'nomor_po' => 'PO-2026-'.Str::padLeft((string) random_int(10000, 9999999), 7, '0'),
            'vendor_id' => $vendor->id,
            'created_by' => $creator->id,
            'perusahaan_buyer_id' => $tenant->id,
            'harga_pagu_acuan' => 3000000.00,
            'status' => $status->value,
            'tanggal_po' => now()->toDateString(),
            'catatan' => 'Catatan pesanan pengujian',
        ]);

        PoItem::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'komoditas_id' => $this->commodityBeras->id,
            'jumlah_pesanan' => 100,
            'estimated_unit_price' => 14000.00,
            'harga_satuan_po' => 14000.00,
            'subtotal' => 1400000.00,
            'status_item' => NegotiationStatus::Pending,
        ]);

        return $po;
    }

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/purchase-order')->assertRedirect('/login');
        $this->get('/purchase-order/create')->assertRedirect('/login');
        $this->post('/purchase-order', [])->assertRedirect('/login');
    }

    public function test_purchasing_user_can_view_index_and_create_pages(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser);

        $this->actingAs($this->purchasingUser)
            ->get('/purchase-order')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Index')
                ->has('purchase_orders.data', 1)
                ->where('can.create', true)
            );

        $this->actingAs($this->purchasingUser)
            ->get('/purchase-order/create')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Create')
                ->has('vendor_options', 1)
                ->has('komoditas_options', 2)
            );

        $this->actingAs($this->purchasingUser)
            ->get("/purchase-order/{$po->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Show')
                ->where('purchase_order.data.uuid', $po->uuid)
                ->where('purchase_order.data.status', 'draft')
            );
    }

    public function test_purchasing_user_can_create_draft_purchase_order_with_items(): void
    {
        $payload = [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => now()->addDays(2)->toDateString(),
            'catatan' => 'Pengiriman wajib menggunakan karung bersih.',
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 250,
                    'harga_satuan_po' => 13500,
                ],
                [
                    'komoditas_uuid' => $this->commodityJagung->uuid,
                    'jumlah_pesanan' => 100,
                    'harga_satuan_po' => 8000,
                ],
            ],
        ];

        $response = $this->actingAs($this->purchasingUser)->post('/purchase-order', $payload);

        $this->assertDatabaseHas('purchase_order', [
            'perusahaan_buyer_id' => $this->tenantA->id,
            'vendor_id' => $this->vendor->id,
            'status' => 'draft',
            'catatan' => 'Pengiriman wajib menggunakan karung bersih.',
        ]);

        $createdPo = PurchaseOrder::where('perusahaan_buyer_id', $this->tenantA->id)->latest('id')->first();
        $this->assertNotNull($createdPo);
        $this->assertCount(2, $createdPo->poItems);

        // The form price is the internal budget estimate; the negotiated price starts empty (BR-02, BR-05).
        $beras = $createdPo->poItems->firstWhere('komoditas_id', $this->commodityBeras->id);
        $this->assertEquals(13500, (float) $beras->estimated_unit_price);
        $this->assertNull($beras->harga_satuan_po);
        $this->assertSame(NegotiationStatus::Pending, $beras->status_item);

        $response->assertRedirect("/purchase-order/{$createdPo->uuid}");
        $response->assertSessionHas('success');
    }

    public function test_cannot_create_purchase_order_for_non_partner_vendor(): void
    {
        $strangerVendor = Vendor::create([
            'company_name' => 'CV Vendor Asing',
            'slug' => 'cv-vendor-asing-'.Str::lower(Str::random(6)),
            'tax_number' => '02.111.222.3-444.000',
            'contact_email' => 'asing@vendor.test',
            'verification_status' => 'approved',
            'is_active' => true,
        ]);

        $payload = [
            'vendor_uuid' => $strangerVendor->uuid,
            'tanggal_po' => now()->addDays(2)->toDateString(),
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 100,
                    'harga_satuan_po' => 13000,
                ],
            ],
        ];

        $response = $this->actingAs($this->purchasingUser)->post('/purchase-order', $payload);
        $response->assertSessionHasErrors(['vendor_uuid']);
    }

    public function test_purchasing_user_can_update_draft_purchase_order(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser);

        $newPoDate = now()->addDays(5)->toDateString();

        $updatePayload = [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => $newPoDate,
            'catatan' => 'Catatan revisi draf PO.',
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 500,
                    'harga_satuan_po' => 13200,
                ],
            ],
        ];

        $response = $this->actingAs($this->purchasingUser)->put("/purchase-order/{$po->uuid}", $updatePayload);

        $response->assertRedirect("/purchase-order/{$po->uuid}");
        $response->assertSessionHas('success');

        $po->refresh();
        $this->assertSame($newPoDate, $po->tanggal_po->format('Y-m-d'));
        $this->assertSame('Catatan revisi draf PO.', $po->catatan);

        $this->assertCount(1, $po->poItems);
        $this->assertEquals(500, (float) $po->poItems->first()->jumlah_pesanan);
    }

    public function test_purchasing_user_can_soft_delete_draft_purchase_order(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser);

        $response = $this->actingAs($this->purchasingUser)->delete("/purchase-order/{$po->uuid}");

        $response->assertRedirect('/purchase-order');
        $response->assertSessionHas('success');

        $this->assertSoftDeleted('purchase_order', [
            'id' => $po->id,
        ]);
    }

    public function test_purchasing_user_can_confirm_and_submit_draft_to_negotiation(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser);
        $this->assertSame('draft', $po->status->value);

        $response = $this->actingAs($this->purchasingUser)->post("/purchase-order/{$po->uuid}/konfirmasi");

        $response->assertRedirect("/purchase-order/{$po->uuid}");
        $response->assertSessionHas('success');

        $po->refresh();
        $this->assertSame('negosiasi', $po->status->value);
    }

    public function test_cannot_update_or_delete_non_draft_purchase_order(): void
    {
        $po = $this->createPurchaseOrder(
            $this->tenantA,
            $this->vendor,
            $this->purchasingUser,
            StatusPurchaseOrder::Negosiasi
        );

        // Update forbidden
        $this->actingAs($this->purchasingUser)
            ->put("/purchase-order/{$po->uuid}", [
                'vendor_uuid' => $this->vendor->uuid,
                'tanggal_po' => now()->addDays(5)->toDateString(),
                'items' => [
                    [
                        'komoditas_uuid' => $this->commodityBeras->uuid,
                        'jumlah_pesanan' => 10,
                        'harga_satuan_po' => 10000,
                    ],
                ],
            ])
            ->assertForbidden();

        // Delete forbidden
        $this->actingAs($this->purchasingUser)
            ->delete("/purchase-order/{$po->uuid}")
            ->assertForbidden();
    }

    public function test_tenant_isolation_cannot_view_or_mutate_other_tenant_po(): void
    {
        $otherTenantUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Purchasing->value)->value('id'),
            'tenant_id' => $this->tenantB->id,
            'is_active' => true,
        ]);

        $poA = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser);

        // Tenant B viewing Tenant A's PO returns 404
        $this->actingAs($otherTenantUser)
            ->get("/purchase-order/{$poA->uuid}")
            ->assertNotFound();

        // Tenant B updating Tenant A's PO returns 403 or 404
        $this->actingAs($otherTenantUser)
            ->put("/purchase-order/{$poA->uuid}", [
                'vendor_uuid' => $this->vendor->uuid,
                'tanggal_po' => now()->addDays(5)->toDateString(),
                'items' => [
                    [
                        'komoditas_uuid' => $this->commodityBeras->uuid,
                        'jumlah_pesanan' => 10,
                        'harga_satuan_po' => 10000,
                    ],
                ],
            ])
            ->assertForbidden();
    }

    public function test_vendor_can_view_submitted_po_but_cannot_view_draft_and_ceiling_price_is_hidden(): void
    {
        $draftPo = $this->createPurchaseOrder(
            $this->tenantA,
            $this->vendor,
            $this->purchasingUser,
            StatusPurchaseOrder::Draft
        );

        $submittedPo = $this->createPurchaseOrder(
            $this->tenantA,
            $this->vendor,
            $this->purchasingUser,
            StatusPurchaseOrder::Negosiasi
        );

        // 1. Vendor cannot view draft
        $this->actingAs($this->vendorUser)
            ->get("/purchase-order/{$draftPo->uuid}")
            ->assertForbidden();

        // 2. Vendor can view submitted PO
        $response = $this->actingAs($this->vendorUser)
            ->get("/purchase-order/{$submittedPo->uuid}");

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Show')
                ->where('purchase_order.data.uuid', $submittedPo->uuid)
                ->where('purchase_order.data.harga_pagu_acuan', null)
                ->where('purchase_order.data.total_pagu', null)
                ->where('purchase_order.data.items.0.harga_pagu', null)
            );
    }

    public function test_non_uuid_parameter_is_rejected(): void
    {
        $this->actingAs($this->purchasingUser)->get('/purchase-order/123')->assertNotFound();
    }

    public function test_purchase_order_statistics_accurately_reflect_all_four_metrics(): void
    {
        // 1. Draf PO
        $draftPo = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Draft);

        // 2. PO Negosiasi dengan tawaran harga dari vendor (Masuk PO Aktif & Menunggu Tindakan)
        $negosiasiPo = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Negosiasi);
        $negosiasiPo->poItems()->first()->update([
            'harga_tawar_vendor' => 15000.00,
        ]);

        // 3. PO Disepakati dengan nilai 2.000.000 (Masuk PO Aktif & Total Nilai Berjalan)
        $disepakatiPo = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Disepakati);
        $disepakatiPo->poItems()->first()->update([
            'jumlah_pesanan' => 100,
            'estimated_unit_price' => 20000.00,
            'harga_satuan_po' => 20000.00,
            'subtotal' => 2000000.00,
        ]);

        // 4. PO Sengketa (Masuk Perlu Perhatian / Sengketa)
        $sengketaPo = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Sengketa);

        // 5. PO Lunas (Tidak masuk PO Aktif, tidak masuk berjalan)
        $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Lunas);

        // Verifikasi pada respons Inertia
        $response = $this->actingAs($this->purchasingUser)->get('/purchase-order');

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Index')
                ->where('statistics.total_aktif.count', 2) // Negosiasi & Disepakati
                ->where('statistics.total_aktif.draft_count', 1) // 1 draf
                ->where('statistics.menunggu_tindakan.count', 1) // Negosiasi dengan tawaran vendor
                ->where('statistics.total_nilai_berjalan.amount', 2000000) // 2.000.000
                ->where('statistics.perlu_perhatian.count', 1) // 1 sengketa
            );
    }

    public function test_purchase_order_statistics_remain_unchanged_when_filtered_by_status(): void
    {
        // Setup data
        $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Draft);
        $negosiasiPo = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Negosiasi);
        $negosiasiPo->poItems()->first()->update(['harga_tawar_vendor' => 15000.00]);
        $disepakatiPo = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Disepakati);
        $disepakatiPo->poItems()->first()->update(['subtotal' => 3500000.00]);
        $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Sengketa);

        // Filter tabel hanya untuk draf
        $response = $this->actingAs($this->purchasingUser)->get('/purchase-order?status=draft');

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Index')
                // Isi tabel terfilter menjadi hanya 1 (draf)
                ->has('purchase_orders.data', 1)
                ->where('purchase_orders.data.0.status', 'draft')
                // Namun kartu statistik tetap utuh menghitung keseluruhan
                ->where('statistics.total_aktif.count', 2)
                ->where('statistics.total_aktif.draft_count', 1)
                ->where('statistics.menunggu_tindakan.count', 1)
                ->where('statistics.total_nilai_berjalan.amount', 3500000)
                ->where('statistics.perlu_perhatian.count', 1)
            );
    }

    public function test_preset_status_filters_properly_filter_results(): void
    {
        $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Draft);
        $negosiasiPo = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Negosiasi);
        $negosiasiPo->poItems()->first()->update(['harga_tawar_vendor' => 15000.00]);
        $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Disepakati);
        $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Sengketa);

        // 1. Filter aktif
        $this->actingAs($this->purchasingUser)
            ->get('/purchase-order?status=aktif')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('purchase_orders.data', 2));

        // 2. Filter menunggu_tindakan
        $this->actingAs($this->purchasingUser)
            ->get('/purchase-order?status=menunggu_tindakan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('purchase_orders.data', 1));

        // 3. Filter sengketa
        $this->actingAs($this->purchasingUser)
            ->get('/purchase-order?status=sengketa')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('purchase_orders.data', 1));
    }

    public function test_buyer_can_cancel_po_during_negotiation(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Negosiasi);

        $response = $this->actingAs($this->purchasingUser)->post("/purchase-order/{$po->uuid}/batalkan", [
            'alasan' => 'Kesepakatan harga tidak tercapai.',
        ]);

        $response->assertRedirect();
        $po->refresh();

        $this->assertEquals(StatusPurchaseOrder::Dibatalkan, $po->status);
        $this->assertEquals('Kesepakatan harga tidak tercapai.', $po->alasan_pembatalan);

        $this->assertDatabaseHas('negotiation_messages', [
            'purchase_order_id' => $po->id,
            'sender_id' => $this->purchasingUser->id,
            'type' => 'system',
            'message' => 'Purchase Order dibatalkan. Alasan: Kesepakatan harga tidak tercapai.',
        ]);
    }

    public function test_cancel_po_requires_valid_reason(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Negosiasi);

        // 1. Alasan kosong
        $this->actingAs($this->purchasingUser)
            ->post("/purchase-order/{$po->uuid}/batalkan", ['alasan' => ''])
            ->assertSessionHasErrors('alasan');

        // 2. Alasan terlalu pendek (< 5 karakter)
        $this->actingAs($this->purchasingUser)
            ->post("/purchase-order/{$po->uuid}/batalkan", ['alasan' => 'Btl'])
            ->assertSessionHasErrors('alasan');

        $po->refresh();
        $this->assertEquals(StatusPurchaseOrder::Negosiasi, $po->status);
    }

    public function test_vendor_cannot_cancel_po(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Negosiasi);

        $response = $this->actingAs($this->vendorUser)->post("/purchase-order/{$po->uuid}/batalkan", [
            'alasan' => 'Vendor mencoba membatalkan pesanan ini.',
        ]);

        $response->assertForbidden();
        $po->refresh();
        $this->assertEquals(StatusPurchaseOrder::Negosiasi, $po->status);
    }

    public function test_unauthorized_vendor_cannot_access_or_negotiate_other_vendor_po(): void
    {
        $otherVendor = Vendor::create([
            'company_name' => 'CV Pesaing Lain',
            'slug' => 'cv-pesaing-lain-'.Str::lower(Str::random(6)),
            'tax_number' => '02.234.567.8-888.000',
            'contact_email' => 'kontak@pesaing.test',
            'phone' => '081234567899',
            'address' => 'Jl. Kaliurang KM 9',
            'verification_status' => 'approved',
            'is_active' => true,
        ]);

        $otherVendorUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Vendor->value)->value('id'),
            'vendor_id' => $otherVendor->id,
            'is_active' => true,
        ]);

        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->purchasingUser, StatusPurchaseOrder::Negosiasi);

        // Akses negosiasi PO vendor lain harus 404 (atau 403)
        $this->actingAs($otherVendorUser)
            ->get("/purchase-order/{$po->uuid}/negosiasi")
            ->assertNotFound();

        // Tawar item PO vendor lain harus 404
        $item = $po->poItems()->first();
        $this->actingAs($otherVendorUser)
            ->postJson("/purchase-order/{$po->uuid}/negosiasi/item/{$item->uuid}/tawar", [
                'offer_amount' => 20000.00,
            ])
            ->assertNotFound();
    }

    public function test_owner_user_can_create_and_view_purchase_order_with_accurate_harga_pagu(): void
    {
        PrediksiHarga::create([
            'uuid' => (string) Str::uuid(),
            'commodity_id' => $this->commodityBeras->id,
            'prediction_date' => now()->addDay()->toDateString(),
            'predicted_price' => 14000.00,
            'recommended_ceiling_price' => 14700.00,
            'calculated_at' => now(),
        ]);

        $this->actingAs($this->ownerUser)
            ->get('/purchase-order/create')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Create')
                ->where('komoditas_options', fn ($options) => (float) collect($options)->firstWhere('value', $this->commodityBeras->uuid)['harga_pagu'] === 14700.0
                    && collect($options)->firstWhere('value', $this->commodityJagung->uuid)['harga_pagu'] === null)
            );

        $today = now()->toDateString();

        $response = $this->actingAs($this->ownerUser)->post('/purchase-order', [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => $today,
            'catatan' => 'Pengadaan langsung oleh Owner',
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 100,
                    'harga_satuan_po' => 14200,
                ],
                [
                    'komoditas_uuid' => $this->commodityJagung->uuid,
                    'jumlah_pesanan' => 50,
                    'harga_satuan_po' => 8500,
                ],
            ],
        ]);

        $createdPo = PurchaseOrder::where('perusahaan_buyer_id', $this->tenantA->id)->latest('id')->first();
        $this->assertNotNull($createdPo);
        $response->assertRedirect("/purchase-order/{$createdPo->uuid}");

        $this->actingAs($this->ownerUser)
            ->get("/purchase-order/{$createdPo->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Show')
                ->where('purchase_order.data.total_po', 1845000)
                ->where('purchase_order.data.total_pagu', 1470000)
                ->where('purchase_order.data.items', function ($items) {
                    $beras = collect($items)->firstWhere('komoditas_uuid', $this->commodityBeras->uuid);
                    $jagung = collect($items)->firstWhere('komoditas_uuid', $this->commodityJagung->uuid);

                    return (float) $beras['harga_pagu'] === 14700.0 && $jagung['harga_pagu'] === null;
                })
            );
    }

    public function test_cannot_create_purchase_order_with_past_date(): void
    {
        $response = $this->actingAs($this->ownerUser)->post('/purchase-order', [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => now()->subDay()->toDateString(),
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 100,
                    'harga_satuan_po' => 14000,
                ],
            ],
        ]);

        $response->assertSessionHasErrors(['tanggal_po']);
        $this->assertDatabaseCount('purchase_order', 0);
    }

    public function test_cannot_update_draft_purchase_order_with_past_date(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->ownerUser);

        $response = $this->actingAs($this->ownerUser)->put("/purchase-order/{$po->uuid}", [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => now()->subDays(2)->toDateString(),
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 120,
                    'harga_satuan_po' => 14000,
                ],
            ],
        ]);

        $response->assertSessionHasErrors(['tanggal_po']);
    }

    public function test_owner_form_data_includes_vendor_pic_summary_and_rounded_integer_harga_pagu(): void
    {
        $this->vendor->update([
            'city' => 'Kabupaten Sleman',
            'province' => 'DI Yogyakarta',
            'is_pkp' => true,
        ]);
        $this->vendorUser->update([
            'name' => 'Budi Santoso',
        ]);

        PrediksiHarga::create([
            'uuid' => (string) Str::uuid(),
            'commodity_id' => $this->commodityBeras->id,
            'prediction_date' => now()->addDay()->toDateString(),
            'predicted_price' => 13572.25,
            'recommended_ceiling_price' => 14250.86,
            'calculated_at' => now(),
        ]);

        $this->actingAs($this->ownerUser)
            ->get('/purchase-order/create')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Create')
                ->where('vendor_options.0.value', $this->vendor->uuid)
                ->where('vendor_options.0.pic_name', 'Budi Santoso')
                ->where('vendor_options.0.phone', '081234567890')
                ->where('vendor_options.0.contact_email', 'kontak@mitratani.test')
                ->where('vendor_options.0.location', 'Kabupaten Sleman, DI Yogyakarta')
                ->where('vendor_options.0.is_pkp', true)
                ->where('komoditas_options', fn ($options) => collect($options)->firstWhere('value', $this->commodityBeras->uuid)['harga_pagu'] === 14251)
            );
    }

    public function test_owner_can_create_and_submit_purchase_order_directly_with_ajukan(): void
    {
        PrediksiHarga::create([
            'uuid' => (string) Str::uuid(),
            'commodity_id' => $this->commodityBeras->id,
            'prediction_date' => now()->addDay()->toDateString(),
            'predicted_price' => 13572.25,
            'recommended_ceiling_price' => 14250.86,
            'calculated_at' => now(),
        ]);

        $response = $this->actingAs($this->ownerUser)->post('/purchase-order', [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => now()->toDateString(),
            'catatan' => 'Langsung ajukan dari form Buat PO',
            'ajukan' => true,
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 100,
                    'harga_satuan_po' => 14251,
                ],
            ],
        ]);

        $createdPo = PurchaseOrder::where('perusahaan_buyer_id', $this->tenantA->id)->latest('id')->first();
        $this->assertNotNull($createdPo);
        $this->assertSame(StatusPurchaseOrder::Negosiasi, $createdPo->status);
        $this->assertEquals(1425100.0, (float) $createdPo->harga_pagu_acuan);

        $response->assertRedirect("/purchase-order/{$createdPo->uuid}");
        $response->assertSessionHas('success');

        $this->assertDatabaseHas('negotiation_messages', [
            'purchase_order_id' => $createdPo->id,
            'type' => 'system',
        ]);

        $this->actingAs($this->ownerUser)
            ->get("/purchase-order/{$createdPo->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('purchase_order.data.total_po', 1425100)
                ->where('purchase_order.data.total_pagu', 1425100)
                ->where('purchase_order.data.items.0.harga_pagu', 14251)
            );
    }

    public function test_owner_can_update_draft_and_submit_directly_with_ajukan(): void
    {
        $po = $this->createPurchaseOrder($this->tenantA, $this->vendor, $this->ownerUser);

        $response = $this->actingAs($this->ownerUser)->put("/purchase-order/{$po->uuid}", [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => now()->addDay()->toDateString(),
            'catatan' => 'Revisi lalu langsung ajukan',
            'ajukan' => true,
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 200,
                    'harga_satuan_po' => 14000,
                ],
            ],
        ]);

        $response->assertRedirect("/purchase-order/{$po->uuid}");
        $response->assertSessionHas('success');

        $po->refresh();
        $this->assertSame(StatusPurchaseOrder::Negosiasi, $po->status);
    }

    public function test_cannot_submit_duplicate_commodity_in_multiple_rows(): void
    {
        $response = $this->actingAs($this->ownerUser)->post('/purchase-order', [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => now()->toDateString(),
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 10,
                    'harga_satuan_po' => 14000,
                ],
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 20,
                    'harga_satuan_po' => 14000,
                ],
            ],
        ]);

        $response->assertSessionHasErrors(['items.0.komoditas_uuid', 'items.1.komoditas_uuid']);
    }

    public function test_owner_can_filter_purchase_orders_by_vendor_period_and_budget_status(): void
    {
        $secondVendor = Vendor::create([
            'company_name' => 'CV Agro Sejahtera Dua',
            'slug' => 'cv-agro-sejahtera-dua-'.Str::lower(Str::random(6)),
            'tax_number' => '03.111.222.3-444.000',
            'contact_email' => 'dua@vendor.test',
            'phone' => '081299998888',
            'address' => 'Jl. Magelang KM 7',
            'verification_status' => 'approved',
            'is_active' => true,
        ]);

        KerjaSama::create([
            'uuid' => (string) Str::uuid(),
            'tenant_id' => $this->tenantA->id,
            'vendor_id' => $secondVendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        // PO 1: Vendor 1, bulan ini / hari ini, sesuai pagu (1.400.000 <= 1.500.000)
        $poWithinBudget = PurchaseOrder::create([
            'uuid' => (string) Str::uuid(),
            'nomor_po' => 'PO-2026-800001',
            'vendor_id' => $this->vendor->id,
            'created_by' => $this->ownerUser->id,
            'perusahaan_buyer_id' => $this->tenantA->id,
            'harga_pagu_acuan' => 1500000.00,
            'status' => StatusPurchaseOrder::Draft->value,
            'tanggal_po' => now()->toDateString(),
        ]);
        PoItem::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $poWithinBudget->id,
            'komoditas_id' => $this->commodityBeras->id,
            'jumlah_pesanan' => 100,
            'estimated_unit_price' => 14000.00,
            'harga_satuan_po' => null,
            'status_item' => NegotiationStatus::Pending,
        ]);

        // PO 2: Vendor 2, 45 hari lalu (di luar bulan ini & 30 hari terakhir), melebihi pagu (1.800.000 > 1.500.000)
        $poOverBudgetOld = PurchaseOrder::create([
            'uuid' => (string) Str::uuid(),
            'nomor_po' => 'PO-2026-800002',
            'vendor_id' => $secondVendor->id,
            'created_by' => $this->ownerUser->id,
            'perusahaan_buyer_id' => $this->tenantA->id,
            'harga_pagu_acuan' => 1500000.00,
            'status' => StatusPurchaseOrder::Negosiasi->value,
            'tanggal_po' => now()->subDays(45)->toDateString(),
        ]);
        PoItem::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $poOverBudgetOld->id,
            'komoditas_id' => $this->commodityBeras->id,
            'jumlah_pesanan' => 100,
            'estimated_unit_price' => 18000.00,
            'harga_satuan_po' => 18000.00,
            'subtotal' => 1800000.00,
            'status_item' => NegotiationStatus::Pending,
        ]);

        // 1. Default index props for Owner include vendor_options and filter_tenant = true
        $this->actingAs($this->ownerUser)
            ->get('/purchase-order')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Index')
                ->has('purchase_orders.data', 2)
                ->has('vendor_options', 2)
                ->where('can.filter_tenant', true)
            );

        // 2. Filter by Vendor Mitra
        $this->actingAs($this->ownerUser)
            ->get("/purchase-order?vendor_uuid={$secondVendor->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('purchase_orders.data', 1)
                ->where('purchase_orders.data.0.uuid', $poOverBudgetOld->uuid)
            );

        // 3. Filter by Periode Tanggal PO (Bulan Ini & 30 Hari Terakhir)
        $this->actingAs($this->ownerUser)
            ->get('/purchase-order?periode=this_month')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('purchase_orders.data', 1)
                ->where('purchase_orders.data.0.uuid', $poWithinBudget->uuid)
            );

        $this->actingAs($this->ownerUser)
            ->get('/purchase-order?periode=last_30_days')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('purchase_orders.data', 1)
                ->where('purchase_orders.data.0.uuid', $poWithinBudget->uuid)
            );

        // 4. Filter by Status Anggaran (Sesuai Pagu & Melebihi Pagu)
        $this->actingAs($this->ownerUser)
            ->get('/purchase-order?anggaran=sesuai_pagu')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('purchase_orders.data', 1)
                ->where('purchase_orders.data.0.uuid', $poWithinBudget->uuid)
            );

        $this->actingAs($this->ownerUser)
            ->get('/purchase-order?anggaran=melebihi_pagu')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('purchase_orders.data', 1)
                ->where('purchase_orders.data.0.uuid', $poOverBudgetOld->uuid)
            );

        // 5. Vendor user does not see tenant filters (BR-02)
        $this->actingAs($this->vendorUser)
            ->get('/purchase-order')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('vendor_options', 0)
                ->where('can.filter_tenant', false)
            );
    }

    public function test_draft_and_ajukan_po_redirect_to_complete_show_page_without_pagu_reference(): void
    {
        $draftResponse = $this->actingAs($this->purchasingUser)->post('/purchase-order', [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => now()->toDateString(),
            'catatan' => 'PO draf tanpa prediksi harga pagu',
            'ajukan' => false,
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 50,
                    'harga_satuan_po' => 14000,
                ],
            ],
        ]);

        $draftPo = PurchaseOrder::where('perusahaan_buyer_id', $this->tenantA->id)->latest('id')->first();
        $this->assertNotNull($draftPo);
        $draftResponse->assertRedirect("/purchase-order/{$draftPo->uuid}");

        $this->actingAs($this->purchasingUser)
            ->get("/purchase-order/{$draftPo->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Show')
                ->where('purchase_order.data.uuid', $draftPo->uuid)
                ->where('purchase_order.data.nomor_po', $draftPo->nomor_po)
                ->where('purchase_order.data.status', StatusPurchaseOrder::Draft->value)
                ->where('purchase_order.data.vendor.uuid', $this->vendor->uuid)
                ->where('purchase_order.data.items.0.harga_pagu', null)
                ->where('purchase_order.data.shipments', [])
            );

        $submitResponse = $this->actingAs($this->purchasingUser)->post('/purchase-order', [
            'vendor_uuid' => $this->vendor->uuid,
            'tanggal_po' => now()->toDateString(),
            'catatan' => 'PO ajukan tanpa prediksi harga pagu',
            'ajukan' => true,
            'items' => [
                [
                    'komoditas_uuid' => $this->commodityBeras->uuid,
                    'jumlah_pesanan' => 75,
                    'harga_satuan_po' => 15000,
                ],
            ],
        ]);

        $submittedPo = PurchaseOrder::where('perusahaan_buyer_id', $this->tenantA->id)->latest('id')->first();
        $this->assertNotNull($submittedPo);
        $this->assertSame(StatusPurchaseOrder::Negosiasi, $submittedPo->status);
        $submitResponse->assertRedirect("/purchase-order/{$submittedPo->uuid}");

        $this->actingAs($this->purchasingUser)
            ->get("/purchase-order/{$submittedPo->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Show')
                ->where('purchase_order.data.uuid', $submittedPo->uuid)
                ->where('purchase_order.data.nomor_po', $submittedPo->nomor_po)
                ->where('purchase_order.data.status', StatusPurchaseOrder::Negosiasi->value)
                ->where('purchase_order.data.items.0.harga_pagu', null)
                ->where('purchase_order.data.shipments', [])
            );

        $this->actingAs($this->purchasingUser)
            ->get("/purchase-order/{$submittedPo->uuid}/download")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
    }
}
