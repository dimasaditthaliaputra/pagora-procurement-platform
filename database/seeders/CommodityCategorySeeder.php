<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\CommodityCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Reference seeder: harus jalan di semua environment termasuk production.
 * Idempotent: firstOrCreate dengan kunci 'name'. Nama kategori dipakai KomoditasService::CATEGORY_BY_BI_GROUP saat impor komoditas Bank Indonesia.
 */
class CommodityCategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            'Bumbu & Rempah',
            'Daging & Unggas',
            'Gula & Pemanis',
            'Ikan & Hasil Laut',
            'Kacang-kacangan & Biji-bijian',
            'Minyak & Lemak',
            'Pangan Pokok',
            'Sayuran & Buah',
            'Telur & Produk Susu',
            'Tepung & Olahan',
            'Lainnya',
        ];

        foreach ($categories as $name) {
            CommodityCategory::firstOrCreate(
                ['name' => $name],
                ['uuid' => (string) Str::uuid(), 'is_active' => true]
            );
        }
    }
}
