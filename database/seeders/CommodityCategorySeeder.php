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
        // Selaraskan nama kategori lama ke penamaan terbaru tanpa memutus relasi komoditas/vendor yang ada.
        $oldFlour = CommodityCategory::query()->where('name', 'Tepung & Olahan')->first();
        $newFlour = CommodityCategory::query()->where('name', 'Tepung & Bahan Kue')->first();
        if ($oldFlour !== null && $newFlour === null) {
            $oldFlour->update(['name' => 'Tepung & Bahan Kue', 'is_active' => true]);
        }

        $categories = [
            'Bahan Minuman',
            'Bumbu & Rempah',
            'Daging & Unggas',
            'Gula & Pemanis',
            'Ikan & Hasil Laut',
            'Kacang-kacangan & Biji-bijian',
            'Minyak & Lemak',
            'Pangan Pokok',
            'Produk Olahan & Beku',
            'Saus & Kondimen',
            'Sayuran & Buah',
            'Telur & Produk Susu',
            'Tepung & Bahan Kue',
        ];

        foreach ($categories as $name) {
            $category = CommodityCategory::firstOrCreate(
                ['name' => $name],
                ['uuid' => (string) Str::uuid(), 'is_active' => true]
            );

            if (! $category->is_active) {
                $category->update(['is_active' => true]);
            }
        }

        // Nonaktifkan opsi generik "Lainnya" agar tidak tampil sebagai pilihan yang ambigu.
        CommodityCategory::query()
            ->whereIn('name', ['Lainnya', 'Lain-lain', 'Other', 'Tepung & Olahan'])
            ->update(['is_active' => false]);
    }
}
