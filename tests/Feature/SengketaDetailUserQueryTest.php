<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\PemicuSengketa;
use App\Enums\RoleName;
use App\Enums\StatusItemPenerimaan;
use App\Enums\StatusPengiriman;
use App\Enums\StatusSengketa;
use App\Models\ChatNegosiasi;
use App\Models\Invoice;
use App\Models\Komoditas;
use App\Models\LogSengketa;
use App\Models\PenerimaanBarang;
use App\Models\PenerimaanBarangItem;
use App\Models\Pengiriman;
use App\Models\PerusahaanBuyer;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\Sengketa;
use App\Models\User;
use App\Models\Vendor;
use App\Repositories\Contracts\SengketaRepositoryInterface;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class SengketaDetailUserQueryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, PermissionSeeder::class]);
    }

    public function test_find_by_uuid_for_actor_batches_all_user_relations_into_single_users_query(): void
    {
        $tenant = PerusahaanBuyer::factory()->create();
        $vendor = Vendor::factory()->create();

        $purchasing = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Purchasing->value)->value('id'),
            'tenant_id' => $tenant->id,
            'is_active' => true,
        ]);
        $qc = User::factory()->create([
            'role_id' => Role::where('name', RoleName::QcGudang->value)->value('id'),
            'tenant_id' => $tenant->id,
            'is_active' => true,
        ]);
        $manajemen = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Manajemen->value)->value('id'),
            'tenant_id' => $tenant->id,
            'is_active' => true,
        ]);
        $vendorUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Vendor->value)->value('id'),
            'vendor_id' => $vendor->id,
            'is_active' => true,
        ]);

        $po = PurchaseOrder::factory()->disputed()->create([
            'perusahaan_buyer_id' => $tenant->id,
            'vendor_id' => $vendor->id,
            'created_by' => $purchasing->id,
        ]);

        $commodity = Komoditas::factory()->create();
        $poItem = PoItem::factory()->agreed(15000.0)->create([
            'purchase_order_id' => $po->id,
            'komoditas_id' => $commodity->id,
            'jumlah_pesanan' => 100.0,
            'subtotal' => 1500000.0,
        ]);

        $shipment = Pengiriman::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'reported_by' => $vendorUser->id,
            'carrier_name' => 'Ekspedisi Nusantara',
            'vehicle_plate_number' => 'L 1234 AB',
            'route' => 'Malang - Surabaya',
            'estimated_arrival_date' => now()->addDay()->toDateString(),
            'status' => StatusPengiriman::Arrived->value,
        ]);

        $receipt = PenerimaanBarang::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'shipment_id' => $shipment->id,
            'inspected_by' => $qc->id,
            'inspected_at' => now(),
            'matched_plate_number' => 'L 1234 AB',
        ]);

        PenerimaanBarangItem::create([
            'uuid' => (string) Str::uuid(),
            'goods_receipt_id' => $receipt->id,
            'purchase_order_item_id' => $poItem->id,
            'received_quantity' => 80.0,
            'status' => StatusItemPenerimaan::Rejected->value,
        ]);

        ChatNegosiasi::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'sender_id' => $vendorUser->id,
            'message' => 'Tawaran harga sesuai kontrak.',
        ]);

        $invoice = Invoice::factory()->mismatched()->create([
            'purchase_order_id' => $po->id,
            'vendor_id' => $vendor->id,
            'diverifikasi_oleh' => $manajemen->id,
        ]);

        $sengketa = Sengketa::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'purchase_order_item_id' => $poItem->id,
            'invoice_id' => $invoice->id,
            'opened_by' => $qc->id,
            'vendor_confirmed_by' => $vendorUser->id,
            'resolved_by' => $manajemen->id,
            'trigger_type' => PemicuSengketa::QcRejected->value,
            'status' => StatusSengketa::InMediation->value,
            'reason' => 'Susut melebihi batas toleransi.',
            'opened_at' => now(),
        ]);

        LogSengketa::create([
            'uuid' => (string) Str::uuid(),
            'dispute_id' => $sengketa->id,
            'user_id' => $manajemen->id,
            'type' => 'note',
            'message' => 'Sedang ditinjau oleh manajemen.',
        ]);

        /** @var SengketaRepositoryInterface $repo */
        $repo = app(SengketaRepositoryInterface::class);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $loaded = $repo->findByUuidForActor($manajemen, $sengketa->uuid);
        $queries = DB::getQueryLog();
        DB::disableQueryLog();

        $this->assertNotNull($loaded);

        $userQueries = array_values(array_filter(
            $queries,
            static fn (array $q): bool => preg_match('/from\s+["`]?users["`]?/i', $q['query']) === 1
        ));
        $roleQueries = array_values(array_filter(
            $queries,
            static fn (array $q): bool => preg_match('/from\s+["`]?roles["`]?/i', $q['query']) === 1
        ));

        $this->assertCount(1, $userQueries, 'Expected exactly 1 batched SELECT from users, got '.count($userQueries));
        $this->assertCount(1, $roleQueries, 'Expected exactly 1 batched SELECT from roles, got '.count($roleQueries));

        // Verify all User relations are hydrated identically to Eloquent eager loading.
        $this->assertTrue($loaded->relationLoaded('pembuka'));
        $this->assertSame($qc->id, $loaded->pembuka?->id);
        $this->assertTrue($loaded->pembuka?->relationLoaded('role') ?? false);

        $this->assertTrue($loaded->relationLoaded('vendorConfirmer'));
        $this->assertSame($vendorUser->id, $loaded->vendorConfirmer?->id);

        $this->assertTrue($loaded->relationLoaded('penyelesai'));
        $this->assertSame($manajemen->id, $loaded->penyelesai?->id);

        $this->assertSame($purchasing->id, $loaded->purchaseOrder?->pembuat?->id);
        $this->assertSame($vendorUser->id, $loaded->purchaseOrder?->pengiriman->first()?->pelapor?->id);
        $this->assertSame($qc->id, $loaded->purchaseOrder?->penerimaanBarang->first()?->inspector?->id);
        $this->assertSame($vendorUser->id, $loaded->purchaseOrder?->chatNegosiasi->first()?->pengirim?->id);
        $this->assertSame($qc->id, $loaded->poItem?->penerimaanBarangItems->first()?->goodsReceipt?->inspector?->id);
        $this->assertSame($manajemen->id, $loaded->invoice?->verifikator?->id);
        $this->assertSame($manajemen->id, $loaded->logs->first()?->penulis?->id);
        $this->assertTrue($loaded->logs->first()?->penulis?->relationLoaded('role') ?? false);
    }
}
