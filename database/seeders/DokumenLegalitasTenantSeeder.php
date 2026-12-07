<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\VerificationStatus;
use App\Models\DokumenLegalitasTenant;
use App\Models\PerusahaanBuyer;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Demo seeder: hanya local/testing.
 */
class DokumenLegalitasTenantSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $tenant = PerusahaanBuyer::query()
            ->where('company_name', 'PT Pagora Nusantara')
            ->first();

        if (! $tenant) {
            return;
        }

        $superadmin = User::query()
            ->where('email', 'superadmin@pagora.test')
            ->first();

        $verifiedAt = $tenant->verified_at ?? now()->subDays(30);

        $tenant->update([
            'legal_document_path' => $tenant->legal_document_path ?: 'perusahaan/legalitas/pagora-npwp.pdf',
            'verified_by' => $tenant->verified_by ?? $superadmin?->id,
            'verified_at' => $verifiedAt,
        ]);

        $dokumen = [
            [
                'jenis' => 'npwp',
                'nomor' => '012345678012000',
                'file' => 'perusahaan/legalitas/pagora-npwp.pdf',
            ],
            [
                'jenis' => 'nib',
                'nomor' => '1234567890123',
                'file' => 'perusahaan/legalitas/pagora-nib.pdf',
            ],
            [
                'jenis' => 'ktp',
                'nomor' => '3578010101900001',
                'file' => 'perusahaan/legalitas/pagora-ktp.pdf',
            ],
        ];

        foreach ($dokumen as $doc) {
            DokumenLegalitasTenant::updateOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'document_type' => $doc['jenis'],
                ],
                [
                    'document_number' => $doc['nomor'],
                    'file_path' => $doc['file'],
                    'verification_status' => VerificationStatus::Approved,
                    'verified_by' => $superadmin?->id,
                    'verified_at' => $verifiedAt,
                ]
            );
        }
    }
}
