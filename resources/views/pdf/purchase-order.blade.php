<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Purchase Order {{ $po->nomor_po }}</title>
    <style>
        @page { margin: 35px 40px; }
        body { font-family: DejaVu Sans, sans-serif; color: #263238; font-size: 10.5px; line-height: 1.5; }
        .section-title { font-size: 11px; font-weight: bold; color: #1e3a5f; margin: 16px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
        .grid-table { width: 100%; border-collapse: collapse; margin-top: 4px; }
        .grid-table td.col { width: 50%; vertical-align: top; padding-right: 10px; }
        .info-card { background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 10px; margin-top: 4px; }
        .info-table { width: 100%; border-collapse: collapse; }
        .info-table td { padding: 3px 2px; vertical-align: top; }
        .label { color: #475569; width: 115px; }
        .items-table { width: 100%; border-collapse: collapse; margin-top: 8px; border: 1px solid #cbd5e1; }
        .items-table th { background: #1e3a5f; color: #ffffff; padding: 8px 7px; text-align: left; font-size: 10px; }
        .items-table td { border-bottom: 1px solid #cbd5e1; padding: 8px 7px; }
        .items-table tr.alt td { background: #f8fafc; }
        .text-right { text-align: right; }
        .total-box { margin-top: 14px; text-align: right; background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px 14px; }
        .total-value { font-size: 17px; font-weight: bold; color: #1e3a5f; margin-top: 2px; }
        .signature { margin-top: 38px; width: 100%; }
        .signature td { width: 50%; text-align: center; vertical-align: top; }
        .footer { margin-top: 35px; border-top: 1px solid #cbd5e1; padding-top: 10px; text-align: center; color: #64748b; font-size: 9px; }
    </style>
</head>
<body>
    @php
        $isVendorView = $isVendorView ?? false;
        $tenantAddress = $po->tenant && method_exists($po->tenant, 'fullAddress')
            ? ($po->tenant->fullAddress() ?: $po->tenant->address)
            : ($po->tenant->address ?? null);
        $vendorAddress = $po->vendor && method_exists($po->vendor, 'fullAddress')
            ? ($po->vendor->fullAddress() ?: $po->vendor->address)
            : ($po->vendor->address ?? null);
        $activeItems = ($po->poItems ?? collect())
            ->filter(fn ($item): bool => $item->status_item !== \App\Enums\NegotiationStatus::Removed)
            ->values();
    @endphp

    @include('pdf._header', [
        'docTitle' => 'PURCHASE ORDER',
        'docNumber' => $po->nomor_po,
        'docDate' => $po->tanggal_po?->format('d/m/Y') ?? '-',
        'issuerName' => $po->tenant->company_name ?? '-',
        'issuerAddress' => $tenantAddress ?? '-',
        'issuerNpwp' => $po->tenant->tax_number ?? '-',
        'issuerLogoPath' => $po->tenant->logo_path ?? null,
    ])

    <table class="grid-table">
        <tr>
            <td class="col">
                <div class="section-title">PIHAK PEMBELI (TENANT)</div>
                <table class="info-table">
                    <tr><td class="label">Perusahaan</td><td>: {{ $po->tenant->company_name ?? '-' }}</td></tr>
                    <tr><td class="label">NPWP</td><td>: {{ $po->tenant->tax_number ?? '-' }}</td></tr>
                    <tr><td class="label">Telepon</td><td>: {{ $po->tenant->phone ?? '-' }}</td></tr>
                    <tr><td class="label">Alamat</td><td>: {{ $tenantAddress ?? '-' }}</td></tr>
                </table>
            </td>
            <td class="col" style="padding-right: 0; padding-left: 10px;">
                <div class="section-title">PIHAK PEMASOK (VENDOR)</div>
                <table class="info-table">
                    <tr><td class="label">Perusahaan</td><td>: {{ $po->vendor->company_name ?? '-' }}</td></tr>
                    <tr><td class="label">NPWP</td><td>: {{ $po->vendor->tax_number ?? '-' }}</td></tr>
                    <tr><td class="label">Email</td><td>: {{ $po->vendor->contact_email ?? '-' }}</td></tr>
                    <tr><td class="label">Telepon</td><td>: {{ $po->vendor->phone ?? '-' }}</td></tr>
                    <tr><td class="label">Alamat</td><td>: {{ $vendorAddress ?? '-' }}</td></tr>
                </table>
            </td>
        </tr>
    </table>

    <div class="section-title">INFORMASI PESANAN</div>
    <div class="info-card">
        <table class="info-table">
            <tr><td class="label">Nomor PO</td><td>: {{ $po->nomor_po }}</td></tr>
            <tr><td class="label">Tanggal PO</td><td>: {{ $po->tanggal_po?->format('d/m/Y') ?? '-' }}</td></tr>
            <tr><td class="label">Status PO</td><td>: {{ $po->status?->label() ?? ucfirst((string) ($po->status->value ?? $po->status)) }}</td></tr>
            @if (!empty($po->catatan))
                <tr><td class="label">Catatan</td><td>: {{ $po->catatan }}</td></tr>
            @endif
        </table>
    </div>

    <div class="section-title">RINCIAN KOMODITAS PESANAN</div>
    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 5%;">No.</th>
                <th style="width: 35%;">Nama Komoditas</th>
                <th class="text-right" style="width: 15%;">Jumlah</th>
                <th class="text-right" style="width: 20%;">Harga Satuan</th>
                <th class="text-right" style="width: 25%;">Subtotal</th>
            </tr>
        </thead>
        <tbody>
            @php $grandTotal = 0; @endphp
            @forelse ($activeItems as $index => $item)
                @php
                    $qty = (float) $item->jumlah_pesanan;
                    $unitPrice = $item->harga_satuan_po !== null
                        ? (float) $item->harga_satuan_po
                        : ($isVendorView ? null : ($item->estimated_unit_price !== null ? (float) $item->estimated_unit_price : null));
                    $sub = $item->subtotal !== null
                        ? (float) $item->subtotal
                        : ($unitPrice !== null ? round($qty * $unitPrice, 2) : 0.0);
                    $grandTotal += $sub;
                @endphp
                <tr class="{{ $index % 2 === 1 ? 'alt' : '' }}">
                    <td>{{ $index + 1 }}</td>
                    <td>{{ $item->komoditas->name ?? '-' }} {{ !empty($item->komoditas?->unit) ? '('.$item->komoditas->unit.')' : '' }}</td>
                    <td class="text-right">{{ number_format($qty, 3, ',', '.') }}</td>
                    <td class="text-right">{{ $unitPrice !== null ? 'Rp '.number_format($unitPrice, 2, ',', '.') : '-' }}</td>
                    <td class="text-right">{{ $unitPrice !== null ? 'Rp '.number_format($sub, 2, ',', '.') : '-' }}</td>
                </tr>
            @empty
                <tr><td colspan="5" style="text-align: center;">Tidak ada item pesanan.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="total-box">
        <div style="color: #475569; font-size: 9.5px; font-weight: bold; letter-spacing: 0.3px;">TOTAL NILAI PURCHASE ORDER</div>
        <div class="total-value">Rp {{ number_format($grandTotal, 2, ',', '.') }}</div>
    </div>

    <table class="signature">
        <tr>
            <td>Pembeli / Tenant,<br><br><br><br><strong>{{ $po->tenant->company_name ?? '-' }}</strong></td>
            <td>Pemasok / Vendor,<br><br><br><br><strong>{{ $po->vendor->company_name ?? '-' }}</strong></td>
        </tr>
    </table>

    <div class="footer">
        Dokumen Purchase Order ini diterbitkan secara resmi melalui sistem PAGORA ({{ $po->nomor_po }}).
    </div>
</body>
</html>