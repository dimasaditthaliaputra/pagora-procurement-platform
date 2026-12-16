<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\NegotiationStatus;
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
use App\Repositories\Contracts\DashboardRepositoryInterface;
use App\Services\InvoiceService;
use App\Services\PenerimaanBarangService;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProcurementRemovedItemFlowTest extends TestCase
{
    use RefreshDatabase;

    private PerusahaanBuyer $tenant;

    private Vendor $vendor;

    private Komoditas $agreedCommodity;

    private Komoditas $removedCommodity;

    private User $owner;

    private User $purchasing;

    private User $qc;

    private User $vendorUser;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Storage::fake(PenerimaanBarangService::STORAGE_DISK);

        $this->tenant = PerusahaanBuyer::factory()->create([
            'company_name' => 'PT Pagora Nusantara',
            'address' => 'Jl. Merdeka Selatan No. 10, Jakarta',
            'tax_number' => '01.234.567.8-001.000',
        ]);

        $this->vendor = Vendor::create([
            'company_name' => 'CV Mitra Agro Sejahtera',
            'slug' => 'cv-mitra-agro-'.Str::lower(Str::random(6)),
            'contact_email' => 'mitra@vendor-uji.test',
            'phone' => '081234567890',
            'address' => 'Jl. Ahmad Yani No. 20, Surabaya',
            'tax_number' => '02.345.678.9-002.000',
            'verification_status' => 'approved',
            'is_active' => true,
        ]);

        KerjaSama::create([
            'uuid' => (string) Str::uuid(),
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        $this->agreedCommodity = Komoditas::create([
            'name' => 'Minyak Goreng Kemasan',
            'slug' => 'minyak-goreng-'.Str::lower(Str::random(5)),
            'sku' => 'MYK-KMS-01',
            'unit' => 'liter',
            'is_active' => true,
        ]);

        $this->removedCommodity = Komoditas::create([
            'name' => 'Beras Kualitas Super I',
            'slug' => 'beras-super-'.Str::lower(Str::random(5)),
            'sku' => 'BRS-SUP-02',
            'unit' => 'kg',
            'is_active' => true,
        ]);

        $this->owner = $this->makeUser(RoleName::Owner, $this->tenant->id, null);
        $this->purchasing = $this->makeUser(RoleName::Purchasing, $this->tenant->id, null);
        $this->qc = $this->makeUser(RoleName::QcGudang, $this->tenant->id, null);
        $this->vendorUser = $this->makeUser(RoleName::Vendor, null, $this->vendor->id);
    }

    public function test_removed_po_items_are_excluded_from_po_shipment_qc_invoice_and_pdf_templates(): void
    {
        $po = PurchaseOrder::create([
            'uuid' => (string) Str::uuid(),
            'nomor_po' => 'PO-2026-0001',
            'vendor_id' => $this->vendor->id,
            'created_by' => $this->purchasing->id,
            'perusahaan_buyer_id' => $this->tenant->id,
            'harga_pagu_acuan' => 1000000.00,
            'status' => StatusPurchaseOrder::DalamPengiriman->value,
            'tanggal_po' => now()->toDateString(),
            'catatan' => 'Pengadaan tanpa item yang dikeluarkan',
            'locked_at' => now(),
        ]);

        $agreedItem = PoItem::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'komoditas_id' => $this->agreedCommodity->id,
            'jumlah_pesanan' => 50.000,
            'estimated_unit_price' => 19000.00,
            'harga_satuan_po' => 18000.00,
            'subtotal' => 900000.00,
            'status_item' => NegotiationStatus::Agreed,
        ]);

        $removedItem = PoItem::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'komoditas_id' => $this->removedCommodity->id,
            'jumlah_pesanan' => 100.000,
            'estimated_unit_price' => 15000.00,
            'harga_satuan_po' => null,
            'subtotal' => null,
            'status_item' => NegotiationStatus::Removed,
        ]);

        $shipment = Pengiriman::create([
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => $po->id,
            'route' => 'Darat',
            'carrier_name' => 'Wahana Express',
            'vehicle_plate_number' => 'L 5678 CD',
            'estimated_arrival_date' => now()->addDay()->toDateString(),
            'status' => StatusPengiriman::Arrived->value,
            'reported_by' => $this->vendorUser->id,
        ]);

        // 1. Purchase Order Index & Show exclude the removed item
        $this->actingAs($this->owner)
            ->get("/purchase-order/{$po->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PurchaseOrder/Show')
                ->has('purchase_order.data.items', 1)
                ->where('purchase_order.data.items.0.nama_komoditas', 'Minyak Goreng Kemasan')
                ->where('purchase_order.data.total_po', 900000)
            );

        // 2. Pengiriman Show excludes the removed item
        $this->actingAs($this->owner)
            ->get("/pengiriman/{$shipment->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Pengiriman/Show')
                ->has('shipment.data.purchase_order.items', 1)
                ->where('shipment.data.purchase_order.items.0.commodity_name', 'Minyak Goreng Kemasan')
                ->where('shipment.data.purchase_order.total_amount', 900000)
            );

        // 3. Pengiriman Create option excludes the removed item when Disepakati
        $po->update(['status' => StatusPurchaseOrder::Disepakati->value]);
        $this->actingAs($this->vendorUser)
            ->get("/pengiriman/create?po={$po->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Pengiriman/Create')
                ->where('purchase_order_options.0.items_count', 1)
                ->where('purchase_order_options.0.items.0.commodity_name', 'Minyak Goreng Kemasan')
                ->where('purchase_order_options.0.total_amount', 900000)
            );
        $po->update(['status' => StatusPurchaseOrder::DalamPengiriman->value]);

        // 4. QC Create page only lists active item (not the removed item)
        $this->actingAs($this->qc)
            ->get("/inspeksi-qc/create?po={$po->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('InspeksiQc/Create')
                ->where('purchase_order_options.0.items_count', 1)
                ->has('purchase_order_options.0.items', 1)
                ->where('purchase_order_options.0.items.0.commodity_name', 'Minyak Goreng Kemasan')
            );

        // 5. Attempting to submit a removed PO item into QC inspection must fail backend validation
        $this->actingAs($this->qc)
            ->post('/inspeksi-qc', [
                'purchase_order_uuid' => $po->uuid,
                'matched_plate_number' => 'L 5678 CD',
                'items' => [
                    [
                        'po_item_uuid' => $agreedItem->uuid,
                        'status' => StatusItemPenerimaan::Accepted->value,
                        'received_quantity' => 50,
                    ],
                    [
                        'po_item_uuid' => $removedItem->uuid,
                        'status' => StatusItemPenerimaan::Accepted->value,
                        'received_quantity' => 100,
                    ],
                ],
            ])
            ->assertSessionHasErrors('items.1.po_item_uuid');

        // 6. Submitting only the active agreed item succeeds cleanly
        $this->actingAs($this->qc)
            ->post('/inspeksi-qc', [
                'purchase_order_uuid' => $po->uuid,
                'matched_plate_number' => 'L 5678 CD',
                'items' => [
                    [
                        'po_item_uuid' => $agreedItem->uuid,
                        'status' => StatusItemPenerimaan::Accepted->value,
                        'received_quantity' => 50,
                    ],
                ],
            ])
            ->assertRedirect();

        /** @var PenerimaanBarang $receipt */
        $receipt = PenerimaanBarang::where('purchase_order_id', $po->id)->firstOrFail();

        // Even if an old/corrupted receipt item points to the removed PO item, QC Show & PDF exclude it
        PenerimaanBarangItem::create([
            'uuid' => (string) Str::uuid(),
            'goods_receipt_id' => $receipt->id,
            'purchase_order_item_id' => $removedItem->id,
            'received_quantity' => 100.000,
            'status' => StatusItemPenerimaan::Accepted,
            'notes' => 'Legacy leak row',
        ]);

        $this->actingAs($this->owner)
            ->get("/inspeksi-qc/{$receipt->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('InspeksiQc/Show')
                ->where('receipt.data.items_count', 1)
                ->has('receipt.data.items', 1)
                ->where('receipt.data.items.0.commodity_name', 'Minyak Goreng Kemasan')
            );

        // 7. Vendor Invoice preview & creation must exclude the removed item even if a legacy QC receipt row exists on it
        $this->actingAs($this->vendorUser)
            ->getJson("/invoice/preview/{$po->uuid}")
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.uuid', $agreedItem->uuid);

        $this->actingAs($this->vendorUser)
            ->post('/invoice', [
                'purchase_order_uuid' => $po->uuid,
                'nomor_invoice_vendor' => 'INV-2026-0001',
                'tanggal_invoice' => now()->toDateString(),
            ])
            ->assertRedirect();

        /** @var Invoice $invoice */
        $invoice = Invoice::where('purchase_order_id', $po->id)->firstOrFail();
        $this->assertSame(1, $invoice->items()->count());
        $this->assertEquals(900000.00, (float) $invoice->jumlah_tagihan);

        // Even if a legacy Rp 0 InvoiceItem points to the removed PO item, Verifikasi Tagihan & 3-Way Matching exclude it
        InvoiceItem::create([
            'uuid' => (string) Str::uuid(),
            'invoice_id' => $invoice->id,
            'purchase_order_item_id' => $removedItem->id,
            'quantity' => 100.000,
            'unit_price' => 0.00,
            'subtotal' => 0.00,
        ]);

        $matching = app(InvoiceService::class)->calculateThreeWayMatching($invoice->fresh());
        $this->assertTrue($matching['is_matched']);
        $this->assertCount(1, $matching['items']);
        $this->assertSame('Minyak Goreng Kemasan', $matching['items'][0]['commodity_name']);

        $this->actingAs($this->owner)
            ->get("/verifikasi-tagihan/{$invoice->uuid}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('VerifikasiTagihan/Show')
                ->has('invoice.data.items', 1)
                ->where('invoice.data.items.0.purchase_order_item.komoditas.name', 'Minyak Goreng Kemasan')
            );

        // 8. All 4 PDF templates exclude the removed commodity and use the deeper navy + soft neutral palette
        $poHtml = view('pdf.purchase-order', [
            'po' => $po->fresh(['tenant', 'vendor', 'poItems.komoditas']),
        ])->render();
        $sjHtml = view('pdf.surat-jalan', [
            'shipment' => $shipment->fresh(['purchaseOrder.tenant', 'purchaseOrder.vendor', 'purchaseOrder.poItems.komoditas', 'reporter']),
        ])->render();
        $baHtml = view('pdf.berita-acara-qc', [
            'receipt' => $receipt->fresh(['purchaseOrder.tenant', 'purchaseOrder.vendor', 'shipment', 'inspector', 'items.poItem.komoditas']),
        ])->render();
        $invHtml = view('pdf.invoice', [
            'invoice' => $invoice->fresh(['vendor', 'purchaseOrder.tenant', 'purchaseOrder.vendor', 'items.purchaseOrderItem.komoditas']),
        ])->render();

        foreach ([$poHtml, $sjHtml, $baHtml, $invHtml] as $html) {
            $this->assertStringNotContainsString('Beras Kualitas Super I', $html);
            $this->assertStringContainsString('Minyak Goreng Kemasan', $html);
            $this->assertStringContainsString('#1e3a5f', $html);
            $this->assertStringContainsString('#f8fafc', $html);
            $this->assertStringContainsString('#cbd5e1', $html);
            $this->assertStringNotContainsString('#1e40af', $html);
            $this->assertStringNotContainsString('#2563eb', $html);
        }

        // 9. Dashboard repository metrics & recent orders exclude removed PO items
        /** @var DashboardRepositoryInterface $dashboardRepo */
        $dashboardRepo = app(DashboardRepositoryInterface::class);

        $ownerSummary = $dashboardRepo->getOwnerSummaryMetrics($this->tenant->id);
        $this->assertEquals(900000.0, (float) ($ownerSummary['procurement']['total_agreed_value'] ?? 0));

        $ownerRecentPos = $dashboardRepo->getOwnerRecentPurchaseOrders($this->tenant->id);
        $this->assertCount(1, $ownerRecentPos);
        $this->assertSame(1, $ownerRecentPos[0]['items_count']);
        $this->assertEquals(900000.0, (float) $ownerRecentPos[0]['total_amount']);

        $vendorRecentOrders = $dashboardRepo->getVendorRecentOrders($this->vendor->id);
        $this->assertCount(1, $vendorRecentOrders);
        $this->assertSame(1, $vendorRecentOrders[0]['items_count']);
        $this->assertEquals(900000.0, (float) $vendorRecentOrders[0]['total_amount']);

        $qcMetrics = $dashboardRepo->getQcSummaryMetrics($this->tenant->id);
        $this->assertSame(1, $qcMetrics['inspections']['accepted_items']);
        $this->assertSame(0, $qcMetrics['inspections']['rejected_items']);

        $vendorSummary = $dashboardRepo->getVendorSummaryMetrics($this->vendor->id);
        $this->assertSame(1, $vendorSummary['shipments']['total']);
        $this->assertSame(1, $vendorSummary['shipments']['arrived']);

        $vendorShipments = $dashboardRepo->getVendorRecentShipments($this->vendor->id);
        $this->assertCount(1, $vendorShipments);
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
