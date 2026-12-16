<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Berita Acara Inspeksi QC {{ $receipt->purchaseOrder->nomor_po ?? '' }}</title>
    <style>
        @page { margin: 35px 40px; }
        body { font-family: DejaVu Sans, sans-serif; color: #263238; font-size: 10.5px; line-height: 1.5; }
        .section-title { font-size: 11px; font-weight: bold; color: #1e3a5f; margin: 16px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
        .info-card { background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 10px; margin-top: 4px; }
        .info-table { width: 100%; border-collapse: collapse; }
        .info-table td { padding: 3px 2px; vertical-align: top; }
        .label { color: #475569; width: 155px; }
        .items-table { width: 100%; border-collapse: collapse; margin-top: 8px; border: 1px solid #cbd5e1; }
        .items-table th { background: #1e3a5f; color: #ffffff; padding: 8px 7px; text-align: left; font-size: 10px; }
        .items-table td { border-bottom: 1px solid #cbd5e1; padding: 8px 7px; vertical-align: top; }
        .items-table tr.alt td { background: #f8fafc; }
        .text-right { text-align: right; }
        .badge-ok { color: #047857; font-weight: bold; }
        .badge-no { color: #b91c1c; font-weight: bold; }
        .signature { margin-top: 40px; width: 100%; }
        .signature td { width: 50%; text-align: center; vertical-align: top; }
        .footer { margin-top: 35px; border-top: 1px solid #cbd5e1; padding-top: 10px; text-align: center; color: #64748b; font-size: 9px; }
    </style>
</head>
<body>
    @php
        $po = $receipt->purchaseOrder;
        $shipment = $receipt->shipment;
        $nomorBa = 'BA-QC-'.($po->nomor_po ?? strtoupper(substr($receipt->uuid, 0, 8)));
        $tenantAddress = $po?->tenant && method_exists($po->tenant, 'fullAddress')
            ? ($po->tenant->fullAddress() ?: $po->tenant->address)
            : ($po?->tenant?->address ?? null);
        $activeReceiptItems = ($receipt->items ?? collect())
            ->filter(fn ($item): bool => ! ($item->poItem?->isRemoved() ?? false))
            ->values();
    @endphp

    @include('pdf._header', [
        'docTitle' => 'BERITA ACARA INSPEKSI QC',
        'docNumber' => $nomorBa,
        'docDate' => $receipt->inspected_at?->format('d/m/Y H:i') ?? '-',
        'issuerName' => $po?->tenant?->company_name ?? '-',
        'issuerAddress' => $tenantAddress ?? '-',
        'issuerNpwp' => $po?->tenant?->tax_number ?? '-',
        'issuerLogoPath' => $po?->tenant?->logo_path ?? null,
    ])

    <div class="section-title">INFORMASI PEMERIKSAAN BARANG</div>
    <div class="info-card">
        <table class="info-table">
            <tr><td class="label">Nomor Purchase Order</td><td>: {{ $po->nomor_po ?? '-' }}</td></tr>
            <tr><td class="label">Perusahaan Pembeli</td><td>: {{ $po?->tenant?->company_name ?? '-' }}</td></tr>
            <tr><td class="label">Perusahaan Vendor</td><td>: {{ $po?->vendor?->company_name ?? '-' }}</td></tr>
            <tr><td class="label">Nomor Polisi Armada</td><td>: {{ $receipt->matched_plate_number ?? ($shipment->vehicle_plate_number ?? '-') }}</td></tr>
            <tr><td class="label">Petugas Pemeriksa (QC)</td><td>: {{ $receipt->inspector->name ?? '-' }}</td></tr>
            <tr><td class="label">Waktu Inspeksi</td><td>: {{ $receipt->inspected_at?->format('d/m/Y H:i') ?? '-' }}</td></tr>
            @if (!empty($receipt->notes))
                <tr><td class="label">Catatan Umum QC</td><td>: {{ $receipt->notes }}</td></tr>
            @endif
        </table>
    </div>

    <div class="section-title">HASIL INSPEKSI PER KOMODITAS</div>
    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 5%;">No.</th>
                <th style="width: 28%;">Nama Komoditas</th>
                <th class="text-right" style="width: 15%;">Dipesan</th>
                <th class="text-right" style="width: 15%;">Diterima</th>
                <th style="width: 15%;">Hasil QC</th>
                <th style="width: 22%;">Catatan Pemeriksaan</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($activeReceiptItems as $index => $item)
                @php
                    $statusVal = (string) ($item->status->value ?? $item->status);
                    $isAccepted = in_array(strtolower($statusVal), ['diterima', 'sesuai', 'accepted'], true);
                @endphp
                <tr class="{{ $index % 2 === 1 ? 'alt' : '' }}">
                    <td>{{ $index + 1 }}</td>
                    <td>{{ $item->poItem->komoditas->name ?? '-' }}</td>
                    <td class="text-right">{{ number_format((float) ($item->poItem->jumlah_pesanan ?? 0), 3, ',', '.') }}</td>
                    <td class="text-right">{{ number_format((float) $item->received_quantity, 3, ',', '.') }}</td>
                    <td>
                        <span class="{{ $isAccepted ? 'badge-ok' : 'badge-no' }}">
                            {{ $item->status?->label() ?? ucfirst($statusVal) }}
                        </span>
                    </td>
                    <td>{{ $item->notes ?? '-' }}</td>
                </tr>
            @empty
                <tr><td colspan="6" style="text-align: center;">Tidak ada rincian pemeriksaan item.</td></tr>
            @endforelse
        </tbody>
    </table>

    <table class="signature">
        <tr>
            <td>Pemeriksa / QC Gudang,<br><br><br><br><strong>{{ $receipt->inspector->name ?? '-' }}</strong></td>
            <td>Perwakilan Pengirim / Vendor,<br><br><br><br><strong>{{ $po?->vendor?->company_name ?? '-' }}</strong></td>
        </tr>
    </table>

    <div class="footer">
        Berita Acara Inspeksi QC ini tercatat permanen dalam sistem PAGORA · Ref PO: {{ $po->nomor_po ?? '-' }}
    </div>
</body>
</html>