<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Notification;
use App\Models\PurchaseOrder;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class NotificationSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $buyer = User::where('email', 'buyer@pagora.test')->first();
        $owner = User::where('email', 'owner@pagora.test')->first();
        $qc = User::where('email', 'qc@pagora.test')->first();
        $vendor1 = User::where('email', 'vendor1@pagora.test')->first();

        $samplePo = PurchaseOrder::first();
        $poUrl = $samplePo ? "/purchase-order/{$samplePo->uuid}/negosiasi" : '/purchase-order';
        $poNomor = $samplePo ? $samplePo->nomor_po : 'PO-202611-0001';

        // 1. Staff Purchasing: Fokus pada aktivitas PO, Negosiasi Harga, dan Pengingat Sistem
        if ($buyer) {
            Notification::firstOrCreate(
                ['user_id' => $buyer->id, 'title' => "Ajuan PO Dibalas Vendor: {$poNomor}"],
                [
                    'type' => 'negotiation',
                    'message' => "Ajuan PO {$poNomor} Anda sudah dibalas Mitra Agro dengan penawaran harga terbaru. Yuk cek detailnya!",
                    'action_url' => $poUrl,
                    'read_at' => null,
                    'created_at' => Carbon::now()->subMinutes(15),
                ]
            );

            Notification::firstOrCreate(
                ['user_id' => $buyer->id, 'title' => "Draf PO {$poNomor} Tersimpan"],
                [
                    'type' => 'purchase_order',
                    'message' => "Draf Purchase Order {$poNomor} sudah tersimpan dan siap Anda ajukan ke vendor kapan saja.",
                    'action_url' => $samplePo ? "/purchase-order/{$samplePo->uuid}" : '/purchase-order',
                    'read_at' => Carbon::now()->subHours(2),
                    'created_at' => Carbon::now()->subHours(2),
                ]
            );

            Notification::firstOrCreate(
                ['user_id' => $buyer->id, 'title' => 'Pengingat Batas Toleransi Negosiasi'],
                [
                    'type' => 'system',
                    'message' => 'Jangan lupa pastikan harga kesepakatan tetap selaras dengan Harga Pagu acuan BI ya.',
                    'action_url' => null, // Reminder only: matikan redirect
                    'read_at' => null,
                    'created_at' => Carbon::now()->subHours(4),
                ]
            );
        }

        // 2. Owner Tenant: Memantau ajuan tim Purchasing, Kemitraan, Staf Internal, dan respons Vendor
        if ($owner) {
            Notification::firstOrCreate(
                ['user_id' => $owner->id, 'title' => 'Undangan Kerja Sama Diterima'],
                [
                    'type' => 'partnership',
                    'message' => 'Kabar baik! Berkah Tani menyetujui ajakan kerja sama baru dan kini siap menerima pengajuan PO.',
                    'action_url' => '/master/vendor',
                    'read_at' => null,
                    'created_at' => Carbon::now()->subMinutes(25),
                ]
            );

            Notification::firstOrCreate(
                ['user_id' => $owner->id, 'title' => "Pengajuan PO {$poNomor} Dikirim"],
                [
                    'type' => 'purchase_order',
                    'message' => "Tim Purchasing baru saja mengajukan PO {$poNomor} ke vendor dan saat ini sedang menunggu respons negosiasi.",
                    'action_url' => $poUrl,
                    'read_at' => null,
                    'created_at' => Carbon::now()->subHours(1),
                ]
            );

            Notification::firstOrCreate(
                ['user_id' => $owner->id, 'title' => 'Staf Internal Baru Ditambahkan'],
                [
                    'type' => 'employee',
                    'message' => 'Akun staf Purchasing baru Anda sudah berhasil dibuat dan aktif digunakan.',
                    'action_url' => '/manajemen/pengguna',
                    'read_at' => Carbon::now()->subHours(5),
                    'created_at' => Carbon::now()->subHours(5),
                ]
            );
        }

        // 3. QC Gudang: Validasi pengecekan kiriman PO masuk
        if ($qc) {
            Notification::firstOrCreate(
                ['user_id' => $qc->id, 'title' => "Perlu Validasi Pengecekan QC: {$poNomor}"],
                [
                    'type' => 'shipment',
                    'message' => "Halo tim QC! Pengiriman PO {$poNomor} sedang menuju gudang Anda dan butuh validasi pengecekan barang saat tiba.",
                    'action_url' => $samplePo ? "/inspeksi-qc/create?po={$samplePo->uuid}" : '/inspeksi-qc/pesanan-in-transit',
                    'read_at' => null,
                    'created_at' => Carbon::now()->subMinutes(18),
                ]
            );
        }

        // 4. Vendor: Fokus pada PO Masuk, Negosiasi, Kemitraan, dan Dokumen Legalitas
        if ($vendor1) {
            Notification::firstOrCreate(
                ['user_id' => $vendor1->id, 'title' => "Pengajuan PO Baru: {$poNomor}"],
                [
                    'type' => 'purchase_order',
                    'message' => "Halo! PT Pagora Nusantara baru saja membuat pengajuan PO {$poNomor} untuk Anda. Yuk ditinjau dan mulai negosiasi ya!",
                    'action_url' => $poUrl,
                    'read_at' => null,
                    'created_at' => Carbon::now()->subMinutes(10),
                ]
            );

            Notification::firstOrCreate(
                ['user_id' => $vendor1->id, 'title' => 'PT Pagora Nusantara Ingin Bekerja Sama'],
                [
                    'type' => 'partnership',
                    'message' => 'PT Pagora Nusantara ingin menjalin kerja sama pengadaan komoditas dengan perusahaan Anda. Silakan tinjau profilnya!',
                    'action_url' => '/kerja-sama/calon-mitra',
                    'read_at' => null,
                    'created_at' => Carbon::now()->subHours(3),
                ]
            );

            Notification::firstOrCreate(
                ['user_id' => $vendor1->id, 'title' => 'Dokumen Legalitas Terverifikasi'],
                [
                    'type' => 'verification',
                    'message' => 'Selamat! Seluruh dokumen legalitas perusahaan Anda telah disetujui dan akun siap bertransaksi.',
                    'action_url' => null, // Reminder only
                    'read_at' => Carbon::now()->subDays(2),
                    'created_at' => Carbon::now()->subDays(2),
                ]
            );
        }
    }
}
