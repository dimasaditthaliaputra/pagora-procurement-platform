<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\RoleName;
use App\Enums\StatusItemPenerimaan;
use App\Enums\StatusKerjaSama;
use App\Enums\StatusPengiriman;
use App\Enums\StatusPurchaseOrder;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\KerjaSama;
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
use Database\Seeders\PermissionSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class VerifikasiTagihanPageTest extends TestCase
{
    use RefreshDatabase;

    private PerusahaanBuyer $tenantA;

    private PerusahaanBuyer $tenantB;

    private Vendor $vendorA;

    private Vendor $vendorB;

    private User $ownerA;

    private User $purchasingA;

    private User $manajemenA;

    private User $qcA;

    private User $superadmin;

    private User $vendorUserA;

    private User $purchasingB;

    private Komoditas $commodity;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, PermissionSeeder::class]);

        $this->tenantA = PerusahaanBuyer::factory()->create();
        $this->tenantB = PerusahaanBuyer::factory()->create();
        $this->vendorA = $this->makeVendor('CV Agro Pertama');
        $this->vendorB = $this->makeVendor('PT Mitra Kedua');

        KerjaSama::create([
            'tenant_id' => $this->tenantA->id,
            'vendor_id' => $this->vendorA->id,
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        KerjaSama::create([
            'tenant_id' => $this->tenantA->id,
            'vendor_id' => $this->vendorB->id,
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        $this->ownerA = $this->makeUser(RoleName::Owner, $this->tenantA->id, null);
        $this->purchasingA = $this->makeUser(RoleName::Purchasing, $this->tenantA->id, null);
        $this->manajemenA = $this->makeUser(RoleName::Manajemen, $this->tenantA->id, null);
        $this->qcA = $this->makeUser(RoleName::QcGudang, $this->tenantA->id, null);
        $this->superadmin = $this->makeUser(RoleName::Superadmin, null, null);
        $this->vendorUserA = $this->makeUser(RoleName::Vendor, null, $this->vendorA->id);
        $this->purchasingB = $this->makeUser(RoleName::Purchasing, $this->tenantB->id, null);

        $this->commodity = Komoditas::factory()->create(['unit' => 'kg']);
    }

    public function test_owner_and_purchasing_see_formatted_po_status_and_can_filter_by_vendor(): void
    {
        $pendingInvoice = $this->createInvoiceScenario(
            $this->vendorA,
            StatusPurchaseOrder::Ditagih,
            'pending',
            20000,
            now()->subMinute()
        );
        $matchedInvoice = $this->createInvoiceScenario(
            $this->vendorB,
            StatusPurchaseOrder::ReadyToPay,
            'matched',
            20000,
            now()
        );

        foreach ([$this->ownerA, $this->purchasingA] as $actor) {
            $this->actingAs($actor)
                ->get('/verifikasi-tagihan')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('VerifikasiTagihan/Index')
                    ->has('vendor_options', 2)
                    ->where('filters.vendor_uuid', 'all')
                    ->has('invoices.data', 2)
                    ->where('invoices.data.0.uuid', $matchedInvoice['invoice']->uuid)
                    ->where('invoices.data.0.purchase_order.status_label', 'Siap Dibayar')
                    ->where('invoices.data.0.can_verify', false)
                    ->where('invoices.data.1.uuid', $pendingInvoice['invoice']->uuid)
                    ->where('invoices.data.1.purchase_order.status_label', 'Ditagih')
                    ->where('invoices.data.1.can_verify', true)
                );
        }

        $this->actingAs($this->ownerA)
            ->get("/verifikasi-tagihan?vendor_uuid={$this->vendorA->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.vendor_uuid', $this->vendorA->uuid)
                ->has('invoices.data', 1)
                ->where('invoices.data.0.uuid', $pendingInvoice['invoice']->uuid)
            );
    }

    public function test_show_page_exposes_formatted_po_status_receipt_link_and_received_subtotal(): void
    {
        $pending = $this->createInvoiceScenario(
            $this->vendorA,
            StatusPurchaseOrder::Ditagih,
            'pending',
            20000
        );

        $this->actingAs($this->ownerA)
            ->get("/verifikasi-tagihan/{$pending['invoice']->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('VerifikasiTagihan/Show')
                ->where('can_verify', true)
                ->where('invoice.data.purchase_order.status', 'ditagih')
                ->where('invoice.data.purchase_order.status_label', 'Ditagih')
                ->where('invoice.data.purchase_order.latest_goods_receipt_uuid', $pending['receipt']->uuid)
                ->where('matching_evaluation.items.0.po_subtotal', 20000000)
                ->where('matching_evaluation.items.0.received_subtotal', 20000000)
                ->where('matching_evaluation.items.0.invoiced_subtotal', 20000000)
            );

        $matched = $this->createInvoiceScenario(
            $this->vendorB,
            StatusPurchaseOrder::ReadyToPay,
            'matched',
            20000
        );

        $this->actingAs($this->purchasingA)
            ->get("/verifikasi-tagihan/{$matched['invoice']->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('VerifikasiTagihan/Show')
                ->where('can_verify', false)
                ->where('invoice.data.purchase_order.status_label', 'Siap Dibayar')
            );
    }

    public function test_unauthorized_roles_and_other_tenants_cannot_access_verifikasi_tagihan(): void
    {
        $scenario = $this->createInvoiceScenario(
            $this->vendorA,
            StatusPurchaseOrder::Ditagih,
            'pending',
            20000
        );

        foreach ([$this->qcA, $this->manajemenA, $this->vendorUserA, $this->superadmin] as $user) {
            $this->actingAs($user)->get('/verifikasi-tagihan')->assertForbidden();
            $this->actingAs($user)->get("/verifikasi-tagihan/{$scenario['invoice']->uuid}")->assertForbidden();
        }

        $this->actingAs($this->purchasingB)
            ->getJson("/verifikasi-tagihan/{$scenario['invoice']->uuid}")
            ->assertNotFound();

        $this->actingAs($this->purchasingB)
            ->get("/verifikasi-tagihan/{$scenario['invoice']->uuid}")
            ->assertRedirect()
            ->assertSessionHas('error', 'Tagihan tidak ditemukan.');
    }

    /**
     * @return array{po: PurchaseOrder, receipt: PenerimaanBarang, invoice: Invoice}
     */
    private function createInvoiceScenario(
        Vendor $vendor,
        StatusPurchaseOrder $poStatus,
        string $matchingStatus,
        float $invoicedUnitPrice,
        ?Carbon $createdAt = null
    ): array {
        $po = PurchaseOrder::create([
            'uuid' => (string) Str::uuid(),
            'nomor_po' => 'PO-TEST-'.Str::upper(Str::random(6)),
            'perusahaan_buyer_id' => $this->tenantA->id,
            'vendor_id' => $vendor->id,
            'status' => $poStatus->value,
            'tanggal_po' => now()->toDateString(),
            'created_by' => $this->purchasingA->id,
            'locked_at' => now(),
        ]);

        $poItem = PoItem::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'komoditas_id' => $this->commodity->id,
            'jumlah_pesanan' => 1000,
            'estimated_unit_price' => 20000,
            'harga_satuan_po' => 20000,
            'subtotal' => 20000000,
            'status_item' => 'agreed',
        ]);

        $shipment = Pengiriman::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'route' => 'Darat',
            'carrier_name' => 'Ekspedisi Test',
            'vehicle_plate_number' => 'L 5678 CD',
            'estimated_arrival_date' => now()->toDateString(),
            'status' => StatusPengiriman::Arrived->value,
            'reported_by' => $this->vendorUserA->id,
        ]);

        $receipt = PenerimaanBarang::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'shipment_id' => $shipment->id,
            'inspected_by' => $this->qcA->id,
            'matched_plate_number' => 'L 5678 CD',
            'inspected_at' => now(),
        ]);

        PenerimaanBarangItem::create([
            'uuid' => (string) Str::uuid(),
            'goods_receipt_id' => $receipt->id,
            'purchase_order_item_id' => $poItem->id,
            'received_quantity' => 1000,
            'status' => StatusItemPenerimaan::Accepted->value,
        ]);

        $subtotal = 1000 * $invoicedUnitPrice;

        $invoice = Invoice::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'vendor_id' => $vendor->id,
            'nomor_invoice_vendor' => 'INV-'.Str::upper(Str::random(6)),
            'jumlah_tagihan' => $subtotal,
            'tanggal_invoice' => now()->toDateString(),
            'status_matching' => $matchingStatus,
        ]);

        if ($createdAt !== null) {
            $invoice->forceFill(['created_at' => $createdAt])->save();
        }

        InvoiceItem::create([
            'uuid' => (string) Str::uuid(),
            'invoice_id' => $invoice->id,
            'purchase_order_item_id' => $poItem->id,
            'quantity' => 1000,
            'unit_price' => $invoicedUnitPrice,
            'subtotal' => $subtotal,
        ]);

        return [
            'po' => $po,
            'receipt' => $receipt,
            'invoice' => $invoice,
        ];
    }

    private function makeVendor(string $name): Vendor
    {
        return Vendor::create([
            'company_name' => $name,
            'slug' => Str::slug($name).'-'.Str::lower(Str::random(6)),
            'contact_email' => Str::lower(Str::random(6)).'@mitra.test',
            'phone' => '0812'.random_int(10000000, 99999999),
            'address' => 'Jl. Raya No. 1',
            'verification_status' => 'approved',
            'is_active' => true,
        ]);
    }

    private function makeUser(RoleName $role, ?int $tenantId, ?int $vendorId): User
    {
        return User::factory()->create([
            'role_id' => Role::where('name', $role->value)->value('id'),
            'tenant_id' => $tenantId,
            'vendor_id' => $vendorId,
            'is_active' => true,
        ]);
    }
}
