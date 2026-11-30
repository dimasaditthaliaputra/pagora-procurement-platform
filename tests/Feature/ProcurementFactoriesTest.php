<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\NegotiationStatus;
use App\Enums\StatusMatching;
use App\Enums\StatusPurchaseOrder;
use App\Models\Invoice;
use App\Models\Komoditas;
use App\Models\PerusahaanBuyer;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProcurementFactoriesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_purchase_order_po_item_and_invoice_factories_create_valid_records_and_relationships(): void
    {
        $po = PurchaseOrder::factory()->agreed()->create();

        $this->assertInstanceOf(PurchaseOrder::class, $po);
        $this->assertSame(StatusPurchaseOrder::Disepakati, $po->status);
        $this->assertInstanceOf(Vendor::class, $po->vendor);
        $this->assertInstanceOf(PerusahaanBuyer::class, $po->perusahaanBuyer);
        $this->assertInstanceOf(User::class, $po->pembuat);

        $item = PoItem::factory()->agreed(20000.0)->create([
            'purchase_order_id' => $po->id,
            'jumlah_pesanan' => 50.0,
            'subtotal' => 1000000.0,
        ]);

        $this->assertInstanceOf(PoItem::class, $item);
        $this->assertSame(NegotiationStatus::Agreed, $item->status_item);
        $this->assertEquals(1000000.0, (float) $item->subtotal);
        $this->assertSame($po->id, $item->purchaseOrder->id);
        $this->assertInstanceOf(Komoditas::class, $item->komoditas);
        $this->assertCount(1, $po->fresh()->poItems);

        $invoice = Invoice::factory()->matched()->create([
            'purchase_order_id' => $po->id,
            'jumlah_tagihan' => 1000000.0,
        ]);

        $this->assertInstanceOf(Invoice::class, $invoice);
        $this->assertSame(StatusMatching::Matched->value, $invoice->status_matching);
        $this->assertSame($po->id, $invoice->purchaseOrder->id);
        $this->assertSame($po->vendor_id, $invoice->vendor->id);
        $this->assertInstanceOf(User::class, $invoice->verifikator);
        $this->assertCount(1, $po->fresh()->invoices);
    }
}
