<?php

declare(strict_types=1);

/**
 * Arrange helper for the Playwright suite. Usage: php fixture.php <scenario> '<json options>'
 * Prints one JSON object. It boots the real application with the factories, so fixtures follow the
 * same rules as the PHPUnit feature tests. It refuses to run against anything but the E2E SQLite file.
 */

use App\Enums\NegotiationStatus;
use App\Enums\StatusPengiriman;
use App\Enums\StatusPurchaseOrder;
use App\Models\CommodityCategory;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\KerjaSama;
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
use App\Models\TenantCommodity;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

require __DIR__.'/../../../vendor/autoload.php';

$app = require __DIR__.'/../../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$database = (string) config('database.connections.sqlite.database');
if (config('database.default') !== 'sqlite' || ! str_contains($database, 'tests/e2e/.runtime/') || ! str_contains(storage_path(), 'tests/e2e/.runtime/')) {
    fwrite(STDERR, "Refusing to run: not the E2E database/storage ({$database}, ".storage_path().").\n");
    exit(1);
}

$scenario = $argv[1] ?? '';
$options = json_decode($argv[2] ?? '{}', true) ?: [];

$tenant = PerusahaanBuyer::where('company_name', 'PT Pagora Nusantara')->firstOrFail();

/** Active commodity for the demo tenant, created once by name. */
$commodity = function (string $name, string $unit = 'kg') use ($tenant): Komoditas {
    $category = CommodityCategory::query()->orderBy('id')->firstOrFail();
    $komoditas = Komoditas::firstOrCreate(
        ['name' => $name],
        Komoditas::factory()->make([
            'name' => $name,
            'slug' => Str::slug($name),
            'unit' => $unit,
            'commodity_category_id' => $category->id,
            'default_shrinkage_tolerance' => 2,
        ])->getAttributes()
    );
    TenantCommodity::firstOrCreate(
        ['tenant_id' => $tenant->id, 'commodity_id' => $komoditas->id],
        ['is_active' => true]
    );

    return $komoditas;
};

$result = match ($scenario) {
    // Two active commodities (the demo seeders skip PO data until commodities exist; they come from the BI import in production).
    'baseline' => (function () use ($commodity): array {
        return ['commodities' => [$commodity('Beras Premium')->name, $commodity('Bawang Merah')->name]];
    })(),

    // A throwaway account in the demo tenant (or a vendor). Options: email, role, active, verified, password.
    'user' => (function () use ($tenant, $options): array {
        $role = Role::where('name', $options['role'] ?? 'purchasing')->firstOrFail();
        $vendor = $role->name === 'vendor' ? Vendor::where('contact_email', 'kontak@mitra-agro.test')->firstOrFail() : null;
        $verified = $options['verified'] ?? true;

        $user = User::factory()->create([
            'name' => $options['name'] ?? 'Akun Uji E2E',
            'email' => $options['email'],
            'password' => Hash::make($options['password'] ?? 'password'),
            'role_id' => $role->id,
            'tenant_id' => $vendor ? null : $tenant->id,
            'vendor_id' => $vendor?->id,
            'is_active' => $options['active'] ?? true,
            'email_verified_at' => $verified ? now() : null,
        ]);

        return ['uuid' => $user->uuid, 'email' => $user->email];
    })(),

    // uuid of an existing account, to build URLs for authorization checks.
    'user-uuid' => ['uuid' => User::where('email', $options['email'])->firstOrFail()->uuid],

    // A purchase order owned by the demo tenant and vendor1 with N pending items, in the requested status.
    'po' => (function () use ($commodity, $tenant, $options): array {
        $status = match ($options['status'] ?? 'draft') {
            'draft' => StatusPurchaseOrder::Draft,
            'negotiation' => StatusPurchaseOrder::Negosiasi,
            'agreed' => StatusPurchaseOrder::Disepakati,
            'in_transit' => StatusPurchaseOrder::DalamPengiriman,
            'received' => StatusPurchaseOrder::DiterimaGudang,
            'invoiced' => StatusPurchaseOrder::Ditagih,
        };
        $vendor = Vendor::where('contact_email', $options['vendor'] ?? 'kontak@mitra-agro.test')->firstOrFail();
        $buyer = User::where('email', 'buyer@pagora.test')->firstOrFail();

        $po = PurchaseOrder::factory()->create([
            'perusahaan_buyer_id' => $tenant->id,
            'vendor_id' => $vendor->id,
            'created_by' => $buyer->id,
            'status' => $status,
            'catatan' => $options['note'] ?? 'Fixture E2E',
            'harga_pagu_acuan' => 7654321, // distinctive value: the BR-02 test greps vendor responses for it
            'locked_at' => in_array($status, [StatusPurchaseOrder::Draft, StatusPurchaseOrder::Negosiasi], true) ? null : now(),
        ]);

        $itemStatus = in_array($status, [StatusPurchaseOrder::Draft, StatusPurchaseOrder::Negosiasi], true)
            ? NegotiationStatus::Pending
            : NegotiationStatus::Agreed;

        $items = [];
        foreach ([['Beras Premium', 500, 12500], ['Bawang Merah', 200, 29000]] as [$name, $qty, $price]) {
            $item = PoItem::factory()->create([
                'purchase_order_id' => $po->id,
                'komoditas_id' => $commodity($name)->id,
                'jumlah_pesanan' => $qty,
                'estimated_unit_price' => $price,
                'harga_satuan_po' => $price,
                'subtotal' => $qty * $price,
                'status_item' => $itemStatus,
            ]);
            $items[] = ['uuid' => $item->uuid, 'commodity' => $name, 'qty' => $qty, 'price' => $price];
        }

        if (in_array($status, [StatusPurchaseOrder::DalamPengiriman, StatusPurchaseOrder::DiterimaGudang, StatusPurchaseOrder::Ditagih], true)) {
            Pengiriman::factory()->create([
                'purchase_order_id' => $po->id,
                'vehicle_plate_number' => 'B 4321 QC',
                'status' => $options['shipment_status'] ?? StatusPengiriman::Arrived->value,
                'reported_by' => User::where('email', 'vendor1@pagora.test')->value('id'),
            ]);
        }

        return ['uuid' => $po->uuid, 'number' => $po->nomor_po, 'plate' => 'B 4321 QC', 'items' => $items];
    })(),

    // A fresh approved vendor with its own login. Option `partnership`: pending-tenant (invitation), pending-vendor (vendor's request) or agreed.
    'vendor-partner' => (function () use ($tenant, $options): array {
        $vendorFactory = ($options['unverified'] ?? false) ? Vendor::factory()->pending() : Vendor::factory();
        $vendor = $vendorFactory->create(['company_name' => $options['name']]);
        $role = Role::where('name', 'vendor')->firstOrFail();

        $user = User::factory()->create([
            'name' => 'Pengguna '.$vendor->company_name,
            'email' => $options['email'],
            'password' => Hash::make('password'),
            'role_id' => $role->id,
            'tenant_id' => null,
            'vendor_id' => $vendor->id,
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        $partnership = $options['partnership'] ?? (($options['invited'] ?? false) ? 'pending-tenant' : null);
        if ($partnership !== null) {
            KerjaSama::create([
                'tenant_id' => $tenant->id,
                'vendor_id' => $vendor->id,
                'requested_by' => $partnership === 'pending-vendor' ? 'vendor' : 'tenant',
                'status' => $partnership === 'agreed' ? 'agreed' : 'pending',
            ]);
        }

        return ['company' => $vendor->company_name, 'email' => $user->email, 'vendor_uuid' => $vendor->uuid];
    })(),

    // A dispute in mediation on an invoiced PO of the demo tenant and vendor1 (amount mismatch).
    'dispute' => (function () use ($tenant): array {
        $vendor = Vendor::where('contact_email', 'kontak@mitra-agro.test')->firstOrFail();
        $buyer = User::where('email', 'buyer@pagora.test')->firstOrFail();

        $po = PurchaseOrder::factory()->create([
            'perusahaan_buyer_id' => $tenant->id,
            'vendor_id' => $vendor->id,
            'created_by' => $buyer->id,
            'status' => StatusPurchaseOrder::Ditagih,
            'locked_at' => now(),
        ]);
        $invoice = Invoice::factory()->create(['purchase_order_id' => $po->id, 'vendor_id' => $vendor->id]);

        $sengketa = Sengketa::factory()->inMediation()->create([
            'purchase_order_id' => $po->id,
            'invoice_id' => $invoice->id,
            'trigger_type' => 'amount_mismatch',
            'reason' => 'Nominal invoice tidak sesuai dengan barang yang diterima (fixture E2E).',
            'opened_by' => $buyer->id,
        ]);
        LogSengketa::create([
            'dispute_id' => $sengketa->id,
            'user_id' => $buyer->id,
            'type' => 'status_change',
            'message' => 'Buyer membuka sengketa (fixture E2E).',
            'attachment_path' => null,
        ]);

        return ['uuid' => $sengketa->uuid, 'number' => $po->nomor_po];
    })(),

    // An invoiced PO whose invoice price (12000) is above the agreed PO price (10000): 3-way matching must flag a mismatch.
    'mismatch-invoice' => (function () use ($commodity, $tenant): array {
        $vendor = Vendor::where('contact_email', 'kontak@mitra-agro.test')->firstOrFail();
        $buyer = User::where('email', 'buyer@pagora.test')->firstOrFail();
        $qc = User::where('email', 'qc@pagora.test')->firstOrFail();

        $po = PurchaseOrder::factory()->create([
            'perusahaan_buyer_id' => $tenant->id,
            'vendor_id' => $vendor->id,
            'created_by' => $buyer->id,
            'status' => StatusPurchaseOrder::Ditagih,
            'locked_at' => now(),
        ]);
        $poItem = PoItem::factory()->create([
            'purchase_order_id' => $po->id,
            'komoditas_id' => $commodity('Beras Premium')->id,
            'jumlah_pesanan' => 100,
            'estimated_unit_price' => 10000,
            'harga_satuan_po' => 10000,
            'subtotal' => 1000000,
            'status_item' => NegotiationStatus::Agreed,
        ]);

        $shipment = Pengiriman::factory()->create(['purchase_order_id' => $po->id, 'reported_by' => User::where('email', 'vendor1@pagora.test')->value('id')]);
        $receipt = PenerimaanBarang::factory()->create(['purchase_order_id' => $po->id, 'shipment_id' => $shipment->id, 'inspected_by' => $qc->id]);
        PenerimaanBarangItem::factory()->create(['goods_receipt_id' => $receipt->id, 'purchase_order_item_id' => $poItem->id, 'received_quantity' => 100]);

        $invoice = Invoice::factory()->create(['purchase_order_id' => $po->id, 'vendor_id' => $vendor->id, 'jumlah_tagihan' => 1200000]);
        InvoiceItem::create([
            'uuid' => (string) Str::uuid(),
            'invoice_id' => $invoice->id,
            'purchase_order_item_id' => $poItem->id,
            'quantity' => 100,
            'unit_price' => 12000,
            'subtotal' => 1200000,
        ]);

        return ['uuid' => $invoice->uuid, 'po_number' => $po->nomor_po, 'number' => $invoice->nomor_invoice_vendor];
    })(),

    default => (function () use ($scenario): never {
        fwrite(STDERR, "Unknown scenario: {$scenario}\n");
        exit(1);
    })(),
};

echo json_encode($result, JSON_UNESCAPED_SLASHES), PHP_EOL;
