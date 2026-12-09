<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Vendor;
use Illuminate\Database\Seeder;

/**
 * Demo seeder: hanya local/testing.
 * Idempotent: updateOrCreate dengan kunci 'contact_email'.
 */
class VendorSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $vendors = [
            [
                'slug' => 'cv-mitra-agro-sejahtera',
                'company_name' => 'CV Mitra Agro Sejahtera',
                'business_entity' => 'cv',
                'tax_number' => '021112223456000',
                'is_pkp' => false,
                'contact_email' => 'kontak@mitra-agro.test',
                'phone' => '+62341111222',
                'address' => 'Jl. Pahlawan No. 10',
                'city' => 'Kota Malang',
                'province' => 'Jawa Timur',
                'postal_code' => '65111',
                'kategori_komoditas' => 'Pangan Pokok',
                'verification_status' => 'approved',
            ],
            [
                'slug' => 'pt-sumber-pangan-utama',
                'company_name' => 'PT Sumber Pangan Utama',
                'business_entity' => 'pt',
                'tax_number' => '033334445789000',
                'is_pkp' => true,
                'contact_email' => 'info@sumber-pangan.test',
                'phone' => '+6224333444',
                'address' => 'Jl. Diponegoro No. 25',
                'city' => 'Kota Semarang',
                'province' => 'Jawa Tengah',
                'postal_code' => '50241',
                'kategori_komoditas' => 'Bumbu & Rempah',
                'verification_status' => 'approved',
            ],
            [
                'slug' => 'ud-berkah-tani-mandiri',
                'company_name' => 'UD Berkah Tani Mandiri',
                'business_entity' => 'perorangan',
                'tax_number' => '045556667012000',
                'is_pkp' => false,
                'contact_email' => 'berkah@tani.test',
                'phone' => '+62354555666',
                'address' => 'Jl. Merdeka No. 5',
                'city' => 'Kota Kediri',
                'province' => 'Jawa Timur',
                'postal_code' => '64125',
                'kategori_komoditas' => 'Bumbu & Rempah',
                'verification_status' => 'pending',
            ],
        ];

        foreach ($vendors as $data) {
            Vendor::updateOrCreate(
                ['contact_email' => $data['contact_email']],
                $data + ['is_active' => true]
            );
        }
    }
}
