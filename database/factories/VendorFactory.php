<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\VerificationStatus;
use App\Helpers\LocationHelper;
use App\Models\Vendor;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Vendor>
 */
class VendorFactory extends Factory
{
    protected $model = Vendor::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $companyName = 'PT '.fake()->unique()->company();

        return [
            'uuid' => (string) Str::uuid(),
            'slug' => Str::slug($companyName).'-'.Str::lower(Str::random(5)),
            'company_name' => $companyName,
            'business_entity' => 'pt',
            'tax_number' => fake()->numerify('###############'),
            'is_pkp' => false,
            'contact_email' => fake()->unique()->companyEmail(),
            'phone' => '+628'.fake()->numerify('##########'),
            'address' => fake()->streetAddress(),
            'city' => 'Kota Surabaya',
            'province' => fake()->randomElement(LocationHelper::OFFICIAL_PROVINCES),
            'postal_code' => fake()->numerify('#####'),
            'verification_status' => VerificationStatus::Approved,
            'is_active' => true,
        ];
    }

    /**
     * Indicate that the vendor is awaiting verification.
     */
    public function pending(): static
    {
        return $this->state(fn (): array => [
            'verification_status' => VerificationStatus::Pending,
        ]);
    }

    /**
     * Indicate that the vendor is registered as PKP.
     */
    public function pkp(): static
    {
        return $this->state(fn (): array => [
            'is_pkp' => true,
        ]);
    }

    /**
     * Indicate that the vendor is globally blocked.
     */
    public function blocked(string $reason = 'Diblokir karena pelanggaran kepatuhan.'): static
    {
        return $this->state(fn (): array => [
            'is_active' => false,
            'block_reason' => $reason,
            'blocked_at' => now(),
        ]);
    }
}
