<?php

declare(strict_types=1);

/**
 * Arrange helper for the Playwright suite. Usage: php fixture.php <scenario> '<json options>'
 * Prints one JSON object. It boots the real application with the factories, so fixtures follow the
 * same rules as the PHPUnit feature tests. It refuses to run against anything but the E2E SQLite file.
 */

use App\Enums\NegotiationStatus;
use App\Enums\StatusPurchaseOrder;
use App\Models\CommodityCategory;
use App\Models\Komoditas;
use App\Models\Pengiriman;
use App\Models\PerusahaanBuyer;
use App\Models\PoItem;
use App\Models\Role;
use App\Models\PurchaseOrder;
use App\Models\TenantCommodity;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Contracts\Console\Kernel;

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
            'slug' => Illuminate\Support\Str::slug($name),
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
            'password' => Illuminate\Support\Facades\Hash::make($options['password'] ?? 'password'),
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
                'reported_by' => User::where('email', 'vendor1@pagora.test')->value('id'),
            ]);
        }

        return ['uuid' => $po->uuid, 'number' => $po->nomor_po, 'plate' => 'B 4321 QC', 'items' => $items];
    })(),

    default => (function () use ($scenario): never {
        fwrite(STDERR, "Unknown scenario: {$scenario}\n");
        exit(1);
    })(),
};

echo json_encode($result, JSON_UNESCAPED_SLASHES), PHP_EOL;
