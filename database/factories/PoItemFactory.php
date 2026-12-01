<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\NegotiationStatus;
use App\Models\Komoditas;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<PoItem>
 */
class PoItemFactory extends Factory
{
    protected $model = PoItem::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $qty = 100.000;
        $estimatedPrice = 15000.00;

        return [
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => PurchaseOrder::factory(),
            'komoditas_id' => Komoditas::factory(),
            'jumlah_pesanan' => $qty,
            'estimated_unit_price' => $estimatedPrice,
            'harga_satuan_po' => $estimatedPrice,
            'subtotal' => round($qty * $estimatedPrice, 2),
            'harga_tawar_vendor' => null,
            'status_item' => NegotiationStatus::Pending,
        ];
    }

    /**
     * Indicate that the vendor countered with a new unit price.
     */
    public function countered(?float $vendorOfferPrice = null): static
    {
        return $this->state(function (array $attributes) use ($vendorOfferPrice): array {
            $basePrice = (float) ($attributes['harga_satuan_po'] ?? $attributes['estimated_unit_price'] ?? 15000);

            return [
                'harga_tawar_vendor' => $vendorOfferPrice ?? round($basePrice * 1.05, 2),
                'status_item' => NegotiationStatus::Countered,
            ];
        });
    }

    /**
     * Indicate that the item price has been agreed by both parties.
     */
    public function agreed(?float $finalUnitPrice = null): static
    {
        return $this->state(function (array $attributes) use ($finalUnitPrice): array {
            $qty = (float) ($attributes['jumlah_pesanan'] ?? 100);
            $price = $finalUnitPrice ?? (float) ($attributes['harga_satuan_po'] ?? $attributes['estimated_unit_price'] ?? 15000);

            return [
                'harga_satuan_po' => $price,
                'subtotal' => round($qty * $price, 2),
                'status_item' => NegotiationStatus::Agreed,
            ];
        });
    }

    /**
     * Indicate that the item was removed from the PO during negotiation.
     */
    public function removed(): static
    {
        return $this->state(fn (): array => [
            'status_item' => NegotiationStatus::Removed,
        ]);
    }
}
