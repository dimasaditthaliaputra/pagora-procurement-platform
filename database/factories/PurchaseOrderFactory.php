<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\StatusPurchaseOrder;
use App\Models\PerusahaanBuyer;
use App\Models\PurchaseOrder;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<PurchaseOrder>
 */
class PurchaseOrderFactory extends Factory
{
    protected $model = PurchaseOrder::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'uuid' => (string) Str::uuid(),
            'nomor_po' => 'PO-'.now()->format('Ymd').'-'.fake()->unique()->numerify('######'),
            'vendor_id' => Vendor::factory(),
            'created_by' => User::factory(),
            'prediksi_harga_id' => null,
            'perusahaan_buyer_id' => PerusahaanBuyer::factory(),
            'harga_pagu_acuan' => null,
            'status' => StatusPurchaseOrder::Draft,
            'tanggal_po' => now()->toDateString(),
            'catatan' => fake()->optional()->sentence(),
            'alasan_pembatalan' => null,
            'locked_at' => null,
        ];
    }

    /**
     * Indicate that the purchase order is in price negotiation.
     */
    public function negotiating(): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::Negosiasi,
        ]);
    }

    /**
     * Indicate that the purchase order prices are agreed.
     */
    public function agreed(): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::Disepakati,
        ]);
    }

    /**
     * Indicate that the purchase order shipment is in transit (quantities locked).
     */
    public function inTransit(): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::DalamPengiriman,
            'locked_at' => now(),
        ]);
    }

    /**
     * Indicate that the purchase order has been received at the warehouse.
     */
    public function received(): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::DiterimaGudang,
            'locked_at' => now(),
        ]);
    }

    /**
     * Indicate that the purchase order has been invoiced by the vendor.
     */
    public function invoiced(): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::Ditagih,
            'locked_at' => now(),
        ]);
    }

    /**
     * Indicate that the purchase order is ready to pay after 3-way matching.
     */
    public function readyToPay(): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::ReadyToPay,
            'locked_at' => now(),
        ]);
    }

    /**
     * Indicate that the purchase order is fully paid.
     */
    public function paid(): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::Lunas,
            'locked_at' => now(),
        ]);
    }

    /**
     * Indicate that the purchase order is currently frozen due to a dispute.
     */
    public function disputed(): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::Sengketa,
            'locked_at' => now(),
        ]);
    }

    /**
     * Indicate that the purchase order was cancelled.
     */
    public function cancelled(string $reason = 'Dibatalkan oleh tim pengadaan.'): static
    {
        return $this->state(fn (): array => [
            'status' => StatusPurchaseOrder::Dibatalkan,
            'alasan_pembatalan' => $reason,
        ]);
    }
}
