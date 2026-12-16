<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Surat Jalan Pengiriman {{ $shipment->purchaseOrder->nomor_po ?? '' }}</title>
    <style>
        @page { margin: 35px 40px; }
        body { font-family: DejaVu Sans, sans-serif; color: #263238; font-size: 10.5px; line-height: 1.5; }
        .section-title { font-size: 11px; font-weight: bold; color: #1e3a5f; margin: 16px 0 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
        .grid-table { width: 100%; border-collapse: collapse; }
        .grid-table td.col { width: 50%; vertical-align: top; padding-right: 10px; }
        .info-card { background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 10px; margin-top: 4px; }
        .info-table { width: 100%; border-collapse: collapse; }
        .info-table td { padding: 3px 2px; vertical-align: top; }
        .label { color: #475569; width: 130px; }
        .items-table { width: 100%; border-collapse: collapse; margin-top: 8px; border: 1px solid #cbd5e1; }
        .items-table th { background: #1e3a5f; color: #ffffff; padding: 8px 7px; text-align: left; font-size: 10px; }
        .items-table td { border-bottom: 1px solid #cbd5e1; padding: 8px 7px; }
        .items-table tr.alt td { background: #f8fafc; }
        .text-right { text-align: right; }
        .signature { margin-top: 40px; width: 100%; }
        .signature td { width: 33.33%; text-align: center; vertical-align: top; }
        .footer { margin-top: 35px; border-top: 1px solid #cbd5e1; padding-top: 10px; text-align: center; color: #64748b; font-size: 9px; }
    </style>
</head>
<body>
    @php
        $po = $shipment->purchaseOrder;
        $nomorSj = 'SJ-'.($po->nomor_po ?? strtoupper(substr($shipment->uuid, 0, 8)));
        $vendorAddress = $po?->vendor && method_exists($po->vendor, 'fullAddress')
            ? ($po->vendor->fullAddress() ?: $po->vendor->address)
            : ($po?->vendor?->address ?? null);
        $tenantAddress = $po?->tenant && method_exists($po->tenant, 'fullAddress')
            ? ($po->tenant->fullAddress() ?: $po->tenant->address)
            : ($po?->tenant?->address ?? null);
        $activeItems = ($po?->poItems ?? collect())
            ->filter(fn ($item): bool => $item->status_item !== \App\Enums\NegotiationStatus::Removed)
            ->values();
    @endphp

    @include('pdf._header', [
        'docTitle' => 'SURAT JALAN PENGIRIMAN',
        'docNumber' => $nomorSj,
        'docDate' => $shipment->created_at?->format('d/m/Y') ?? '-',
        'issuerName' => $po?->vendor?->company_name ?? '-',
        'issuerAddress' => $vendorAddress ?? '-',
        'issuerNpwp' => $po?->vendor?->tax_number ?? '-',
        'issuerLogoPath' => $po?->vendor?->logo_path ?? null,
    ])

    <table class="grid-table">
        <tr>
            <td class="col">
                <div class="section-title">PENGIRIM (VENDOR)</div>
                <table class="info-table">
                    <tr><td class="label">Nama Vendor</td><td>: {{ $po?->vendor?->company_name ?? '-' }}</td></tr>
                    <tr><td class="label">NPWP</td><td>: {{ $po?->vendor?->tax_number ?? '-' }}</td></tr>
                    <tr><td class="label">Telepon</td><td>: {{ $po?->vendor?->phone ?? '-' }}</td></tr>
                    <tr><td class="label">Alamat Asal</td><td>: {{ $vendorAddress ?? '-' }}</td></tr>
                </table>
            </td>
            <td class="col" style="padding-right: 0; padding-left: 10px;">
                <div class="section-title">PENERIMA (TENANT)</div>
                <table class="info-table">
                    <tr><td class="label">Nama Tenant</td><td>: {{ $po?->tenant?->company_name ?? '-' }}</td></tr>
                    <tr><td class="label">NPWP</td><td>: {{ $po?->tenant?->tax_number ?? '-' }}</td></tr>
                    <tr><td class="label">Telepon</td><td>: {{ $po?->tenant?->phone ?? '-' }}</td></tr>
                    <tr><td class="label">Alamat Tujuan</td><td>: {{ $tenantAddress ?? '-' }}</td></tr>
                </table>
            </td>
        </tr>
    </table>

    <div class="section-title">INFORMASI ARMADA &amp; LOGISTIK</div>
    <div class="info-card">
        <table class="info-table">
            <tr><td class="label">Referensi Purchase Order</td><td>: {{ $po->nomor_po ?? '-' }}</td></tr>
            <tr><td class="label">Ekspedisi / Kurir</td><td>: {{ $shipment->carrier_name ?? '-' }}</td></tr>
            <tr><td class="label">Nomor Polisi Armada</td><td>: <strong>{{ $shipment->vehicle_plate_number ?? '-' }}</strong></td></tr>
            <tr><td class="label">Rute Pengiriman</td><td>: {{ $shipment->route ?? '-' }}</td></tr>
            <tr><td class="label">Estimasi Tiba</td><td>: {{ $shipment->estimated_arrival_date?->format('d/m/Y') ?? '-' }}</td></tr>
            <tr><td class="label">Status Pengiriman</td><td>: {{ $shipment->status?->label() ?? ucfirst((string) ($shipment->status->value ?? $shipment->status)) }}</td></tr>
        </table>
    </div>

    <div class="section-title">DAFTAR MUATAN BARANG</div>
    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 6%;">No.</th>
                <th style="width: 44%;">Nama Komoditas</th>
                <th style="width: 20%;">Satuan</th>
                <th class="text-right" style="width: 30%;">Jumlah Dikirim</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($activeItems as $index => $item)
                <tr class="{{ $index % 2 === 1 ? 'alt' : '' }}">
                    <td>{{ $index + 1 }}</td>
                    <td>{{ $item->komoditas->name ?? '-' }}</td>
                    <td>{{ $item->komoditas->unit ?? '-' }}</td>
                    <td class="text-right">{{ number_format((float) $item->jumlah_pesanan, 3, ',', '.') }}</td>
                </tr>
            @empty
                <tr><td colspan="4" style="text-align: center;">Tidak ada rincian muatan.</td></tr>
            @endforelse
        </tbody>
    </table>

    <table class="signature">
        <tr>
            <td>Pengirim (Vendor),<br><br><br><br><strong>{{ $shipment->reporter->name ?? ($po?->vendor?->company_name ?? '-') }}</strong></td>
            <td>Pengemudi / Kurir,<br><br><br><br><strong>( .............................. )</strong></td>
            <td>Penerima (Gudang Tenant),<br><br><br><br><strong>{{ $po?->tenant?->company_name ?? '-' }}</strong></td>
        </tr>
    </table>

    <div class="footer">
        Surat Jalan Pengiriman digital diterbitkan melalui sistem PAGORA · Ref PO: {{ $po->nomor_po ?? '-' }}
    </div>
</body>
</html>