<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\VerificationStatus;
use App\Models\PerusahaanBuyer;
use Illuminate\Database\Seeder;

/**
 * Demo seeder: hanya local/testing.
 */
class PerusahaanBuyerSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        PerusahaanBuyer::updateOrCreate(
            ['company_name' => 'PT Pagora Nusantara'],
            [
                'tax_number' => '012345678012000',
                'phone' => '+6281234567890',
                'legal_document_path' => null,
                'address' => 'Jl. Industri Raya No. 1',
                'city' => 'Kota Surabaya',
                'province' => 'Jawa Timur',
                'postal_code' => '60293',
                'verification_status' => VerificationStatus::Approved,
                'is_active' => true,
            ]
        );
    }
}
