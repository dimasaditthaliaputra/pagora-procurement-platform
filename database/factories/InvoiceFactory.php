<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\StatusMatching;
use App\Models\Invoice;
use App\Models\PurchaseOrder;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Invoice>
 */
class InvoiceFactory extends Factory
{
    protected $model = Invoice::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'uuid' => (string) Str::uuid(),
            'purchase_order_id' => PurchaseOrder::factory(),
            'vendor_id' => static function (array $attributes): mixed {
                if (! empty($attributes['purchase_order_id'])) {
                    $vendorId = PurchaseOrder::query()
                        ->whereKey($attributes['purchase_order_id'])
                        ->value('vendor_id');

                    if ($vendorId !== null) {
                        return $vendorId;
                    }
                }

                return Vendor::factory();
            },
            'nomor_invoice_vendor' => 'INV-'.now()->format('Ymd').'-'.fake()->unique()->numerify('######'),
            'jumlah_tagihan' => 1500000.00,
            'file_invoice' => null,
            'tanggal_invoice' => now()->toDateString(),
            'status_matching' => StatusMatching::Pending->value,
            'matching_result' => null,
            'diverifikasi_oleh' => null,
            'diverifikasi_pada' => null,
        ];
    }

    /**
     * Indicate that the invoice passed 3-way matching verification.
     */
    public function matched(): static
    {
        return $this->state(fn (): array => [
            'status_matching' => StatusMatching::Matched->value,
            'diverifikasi_oleh' => User::factory(),
            'diverifikasi_pada' => now(),
        ]);
    }

    /**
     * Indicate that the invoice failed 3-way matching verification.
     */
    public function mismatched(): static
    {
        return $this->state(fn (): array => [
            'status_matching' => StatusMatching::Mismatched->value,
            'diverifikasi_oleh' => User::factory(),
            'diverifikasi_pada' => now(),
        ]);
    }
}
