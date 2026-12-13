<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Purchase Order {{ $po->nomor_po }}</title>
    <style>
        @page { margin: 35px 40px; }
        body { font-family: DejaVu Sans, sans-serif; color: #263238; font-size: 10.5px; line-height: 1.5; }
        .section-title { font-size: 11.5px; font-weight: bold; color: #1e40af; margin: 16px 0 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }
        .grid-table { width: 100%; border-collapse: collapse; margin-top: 4px; }
        .grid-table td.col { width: 50%; vertical-align: top; padding-right: 10px; }
        .info-table { width: 100%; border-collapse: collapse; }
        .info-table td { padding: 3px 2px; vertical-align: top; }
        .label { color: #64748b; width: 115px; }
        .items-table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        .items-table th { background: #1e40af; color: #ffffff; padding: 8px 7px; text-align: left; font-size: 10px; }
        .items-table td { border-bottom: 1px solid #e2e8f0; padding: 8px 7px; }
        .text-right { text-align: right; }
        .total-box { margin-top: 14px; text-align: right; }
        .total-value { font-size: 17px; font-weight: bold; color: #1e40af; }
        .signature { margin-top: 38px; width: 100%; }
        .signature td { width: 50%; text-align: center; vertical-align: top; }
        .footer { margin-top: 35px; border-top: 1px solid #cbd5e1; padding-top: 10px; text-align: center; color: #64748b; font-size: 9px; }
    </style>
</head>
<body>
    @include('pdf._header', [
        'docTitle' => 'PURCHASE ORDER',
        'docNumber' => $po->nomor_po,
        'docDate' => $po->tanggal_po?->format('d/m/Y') ?? '-',
    ])

    <table class="grid-table">
        <tr>
            <td class="col">
                <div class="section-title">PIHAK PEMBELI (TENANT)</div>
                <table class="info-table">
                    <tr><td class="label">Perusahaan</td><td>: {{ $po->tenant->company_name ?? '-' }}</td></tr>
                    <tr><td class="label">Telepon</td><td>: {{ $po->tenant->phone ?? '-' }}</td></tr>
                    <tr><td class="label">Alamat</td><td>: {{ method_exists($po->tenant, 'fullAddress') ? $po->tenant->fullAddress() : ($po->tenant->address ?? '-') }}</td></tr>
                </table>
            </td>
            <td class="col" style="padding-right: 0; padding-left: 10px;">
                <div class="section-title">PIHAK PEMASOK (VENDOR)</div>
                <table class="info-table">
                    <tr><td class="label">Perusahaan</td><td>: {{ $po->vendor->company_name ?? '-' }}</td></tr>
                    <tr><td class="label">Email</td><td>: {{ $po->vendor->contact_email ?? '-' }}</td></tr>
                    <tr><td class="label">Telepon</td><td>: {{ $po->vendor->phone ?? '-' }}</td></tr>
                    <tr><td class="label">Alamat</td><td>: {{ method_exists($po->vendor, 'fullAddress') ? $po->vendor->fullAddress() : ($po->vendor->address ?? '-') }}</td></tr>
                </table>
            </td>
        </tr>
    </table>

    <div class="section-title">INFORMASI PESANAN</div>
    <table class="info-table">
        <tr><td class="label">Nomor PO</td><td>: {{ $po->nomor_po }}</td></tr>
        <tr><td class="label">Tanggal PO</td><td>: {{ $po->tanggal_po?->format('d/m/Y') ?? '-' }}</td></tr>
        <tr><td class="label">Status PO</td><td>: {{ $po->status?->label() ?? ucfirst((string) ($po->status->value ?? $po->status)) }}</td></tr>
        @if (!empty($po->catatan))
            <tr><td class="label">Catatan</td><td>: {{ $po->catatan }}</td></tr>
        @endif
    </table>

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
            @forelse ($po->poItems as $index => $item)
                @php
                    $qty = (float) $item->jumlah_pesanan;
                    $price = (float) ($item->harga_satuan_po ?? 0);
                    $sub = (float) ($item->subtotal ?? ($qty * $price));
                    $grandTotal += $sub;
                @endphp
                <tr>
                    <td>{{ $index + 1 }}</td>
                    <td>{{ $item->komoditas->name ?? '-' }} {{ !empty($item->komoditas?->unit) ? '('.$item->komoditas->unit.')' : '' }}</td>
                    <td class="text-right">{{ number_format($qty, 3, ',', '.') }}</td>
                    <td class="text-right">Rp {{ number_format($price, 2, ',', '.') }}</td>
                    <td class="text-right">Rp {{ number_format($sub, 2, ',', '.') }}</td>
                </tr>
            @empty
                <tr><td colspan="5" style="text-align: center;">Tidak ada item pesanan.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="total-box">
        <div style="color: #64748b; font-size: 10px;">TOTAL NILAI PURCHASE ORDER</div>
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