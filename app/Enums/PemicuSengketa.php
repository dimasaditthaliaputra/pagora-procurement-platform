<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Dispute trigger types (`disputes.trigger_type` — PRD §9.3, design-db.md §4.24 & §6).
 */
enum PemicuSengketa: string
{
    case GoodsMismatch = 'goods_mismatch';
    case QcRejected = 'qc_rejected';
    case QuantityMismatch = 'quantity_mismatch';
    case AmountMismatch = 'amount_mismatch';
    case SettlementDisagreement = 'settlement_disagreement';

    public function label(): string
    {
        return match ($this) {
            self::GoodsMismatch => 'Kerusakan Fisik',
            self::QcRejected => 'Mutu Ditolak',
            self::QuantityMismatch => 'Jumlah Barang Tidak Sesuai Invoice',
            self::AmountMismatch => 'Nilai Tagihan Tidak Sesuai Kesepakatan',
            self::SettlementDisagreement => 'Ketidaksepakatan Penyelesaian Transaksi',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::GoodsMismatch => 'Kemasan pecah atau basah, kondisi fisik barang rusak atau cacat, jenis barang keliru, atau bobot fisik menyusut melebihi batas toleransi.',
            self::QcRejected => 'Spesifikasi mutu atau kualitas bahan baku seperti kadar air, ukuran, kesegaran, dan mutu tidak memenuhi standar penerimaan QC Gudang.',
            self::QuantityMismatch => 'Kuantitas pada tagihan melebihi kuantitas barang yang diterima di gudang pada pencocokan tiga dokumen.',
            self::AmountMismatch => 'Harga satuan atau nilai total pada tagihan tidak sesuai dengan harga kesepakatan Purchase Order.',
            self::SettlementDisagreement => 'Vendor dan perusahaan pembeli belum menyepakati penyelesaian atas kendala transaksi pengadaan.',
        };
    }

    /**
     * Triggers applicable during QC Gudang inspection & damage reporting (`UC-15 «extend»`).
     *
     * @return list<self>
     */
    public static function qcInspectionCases(): array
    {
        return [
            self::GoodsMismatch,
            self::QcRejected,
        ];
    }

    /**
     * String values allowed for QC Gudang inspection damage/rejection reporting.
     *
     * @return list<string>
     */
    public static function qcInspectionValues(): array
    {
        return array_map(
            static fn (self $case): string => $case->value,
            self::qcInspectionCases()
        );
    }

    /**
     * All enum values as strings for validation rules.
     *
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(
            static fn (self $case): string => $case->value,
            self::cases()
        );
    }

    /**
     * All dispute trigger options formatted for frontend Select / filter controls.
     *
     * @return list<array{value: string, label: string, description: string}>
     */
    public static function allOptions(): array
    {
        return array_map(
            static fn (self $case): array => [
                'value' => $case->value,
                'label' => $case->label(),
                'description' => $case->description(),
            ],
            self::cases()
        );
    }

    /**
     * Formatted options for frontend Select / radio controls.
     *
     * @return list<array{value: string, label: string, description: string}>
     */
    public static function qcInspectionOptions(): array
    {
        return array_map(
            static fn (self $case): array => [
                'value' => $case->value,
                'label' => $case->label(),
                'description' => $case->description(),
            ],
            self::qcInspectionCases()
        );
    }
}
