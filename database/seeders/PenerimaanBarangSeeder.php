<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\StatusItemPenerimaan;
use App\Enums\StatusPengiriman;
use App\Enums\StatusPurchaseOrder;
use App\Models\PenerimaanBarang;
use App\Models\PenerimaanBarangItem;
use App\Models\Pengiriman;
use App\Models\PurchaseOrder;
use App\Models\User;
use App\Services\PenerimaanBarangService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

/**
 * Demo seeder: hanya local/testing.
 */
class PenerimaanBarangSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $qc = User::where('email', 'qc@pagora.test')->firstOrFail();

        $poList = PurchaseOrder::whereIn('status', [
            StatusPurchaseOrder::PartiallyReceived->value,
            StatusPurchaseOrder::DiterimaGudang->value,
            StatusPurchaseOrder::Ditagih->value,
            StatusPurchaseOrder::Lunas->value,
            StatusPurchaseOrder::Sengketa->value,
        ])->with(['pengiriman', 'poItems'])->get();

        foreach ($poList as $po) {
            if ($po->penerimaanBarang()->exists()) {
                continue;
            }

            $shipment = $po->pengiriman->first();
            if ($shipment === null) {
                $shipment = Pengiriman::create([
                    'purchase_order_id' => $po->id,
                    'route' => 'Darat',
                    'carrier_name' => 'Armada Vendor',
                    'vehicle_plate_number' => 'N 8001 PG',
                    'estimated_arrival_date' => now()->subDay()->toDateString(),
                    'status' => StatusPengiriman::Arrived->value,
                    'reported_by' => $qc->id,
                ]);
            }

            $isSengketa = in_array($po->status, [
                StatusPurchaseOrder::Sengketa,
                StatusPurchaseOrder::PartiallyReceived,
            ], true);

            $penerimaan = PenerimaanBarang::create([
                'purchase_order_id' => $po->id,
                'shipment_id' => $shipment->id,
                'inspected_by' => $qc->id,
                'matched_plate_number' => $shipment->vehicle_plate_number,
                'inspected_at' => now()->subDay(),
                'notes' => $isSengketa ? 'Sebagian barang kondisi rusak pada saat pemeriksaan di dermaga gudang.' : null,
            ]);

            $demoPhotoPath = 'goods-receipts/rejections/sengketa-foto-1.jpg';
            if ($isSengketa) {
                $this->ensureDemoRejectionPhoto($demoPhotoPath);
            }

            foreach ($po->poItems as $poItem) {
                PenerimaanBarangItem::create([
                    'goods_receipt_id' => $penerimaan->id,
                    'purchase_order_item_id' => $poItem->id,
                    'received_quantity' => $isSengketa ? $poItem->jumlah_pesanan * 0.8 : $poItem->jumlah_pesanan,
                    'status' => $isSengketa ? StatusItemPenerimaan::Rejected->value : StatusItemPenerimaan::Accepted->value,
                    'notes' => $isSengketa ? 'Kondisi barang tidak sesuai spesifikasi — kemasan rusak.' : null,
                    'rejection_photos' => $isSengketa ? [$demoPhotoPath] : null,
                ]);
            }
        }
    }

    /**
     * Create a lightweight placeholder JPEG on private storage so seeded QC disputes render a valid image.
     */
    private function ensureDemoRejectionPhoto(string $path): void
    {
        $disk = Storage::disk(PenerimaanBarangService::STORAGE_DISK);
        if ($disk->exists($path)) {
            return;
        }

        if (function_exists('imagecreatetruecolor')) {
            $img = imagecreatetruecolor(640, 480);
            if ($img !== false) {
                $bg = imagecolorallocate($img, 244, 244, 245);
                $border = imagecolorallocate($img, 220, 38, 38);
                $text = imagecolorallocate($img, 39, 39, 42);
                $muted = imagecolorallocate($img, 113, 113, 122);

                imagefilledrectangle($img, 0, 0, 639, 479, $bg);
                imagerectangle($img, 16, 16, 623, 463, $border);
                imagerectangle($img, 18, 18, 621, 461, $border);
                imagestring($img, 5, 195, 210, 'DOKUMENTASI BUKTI QC GUDANG', $text);
                imagestring($img, 3, 185, 240, 'Sampel Bukti Pemeriksaan Fisik (Demo)', $muted);

                ob_start();
                imagejpeg($img, null, 85);
                $bytes = ob_get_clean();
                imagedestroy($img);

                if (is_string($bytes) && $bytes !== '') {
                    $disk->put($path, $bytes);

                    return;
                }
            }
        }

        // Minimal valid 1x1 JPEG fallback if GD extension is unavailable
        $minimalJpeg = base64_decode(
            '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
        );
        if (is_string($minimalJpeg) && $minimalJpeg !== '') {
            $disk->put($path, $minimalJpeg);
        }
    }
}
