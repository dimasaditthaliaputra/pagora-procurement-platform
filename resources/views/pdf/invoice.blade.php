<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Invoice {{ $invoice->nomor_invoice_vendor }}</title>
    <style>
        @page {
            margin: 35px 40px;
        }

        body {
            font-family: DejaVu Sans, sans-serif;
            color: #263238;
            font-size: 11px;
            line-height: 1.6;
        }

        .header {
            border-bottom: 3px solid #1e3a5f;
            padding-bottom: 15px;
            margin-bottom: 25px;
        }

        .title {
            font-size: 25px;
            font-weight: bold;
            color: #1e3a5f;
            margin: 0;
        }

        .subtitle {
            color: #64748b;
            font-size: 10px;
        }

        .invoice-number {
            font-size: 13px;
            font-weight: bold;
            margin-top: 8px;
        }

        .section-title {
            font-size: 11px;
            font-weight: bold;
            color: #1e3a5f;
            margin: 18px 0 7px;
            border-bottom: 1px solid #cbd5e1;
            padding-bottom: 3px;
        }

        .info-card {
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            padding: 8px 10px;
            margin-top: 4px;
        }

        .info-table {
            width: 100%;
            border-collapse: collapse;
        }

        .info-table td {
            padding: 4px 3px;
            vertical-align: top;
        }

        .label {
            color: #475569;
            width: 125px;
        }

        .items-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            border: 1px solid #cbd5e1;
        }

        .items-table th {
            background: #1e3a5f;
            color: white;
            padding: 9px 7px;
            text-align: left;
            font-size: 10px;
        }

        .items-table td {
            border-bottom: 1px solid #cbd5e1;
            padding: 9px 7px;
        }

        .items-table tr.alt td {
            background: #f8fafc;
        }

        .text-right {
            text-align: right;
        }

        .total-section {
            margin-top: 18px;
            text-align: right;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            padding: 10px 14px;
        }

        .total-label {
            color: #475569;
            font-size: 10px;
            font-weight: bold;
            letter-spacing: 0.3px;
        }

        .total-value {
            font-size: 18px;
            font-weight: bold;
            color: #1e3a5f;
            margin-top: 2px;
        }

        .footer {
            margin-top: 45px;
            border-top: 1px solid #cbd5e1;
            padding-top: 12px;
            text-align: center;
            color: #64748b;
            font-size: 9px;
        }

        .signature {
            margin-top: 40px;
            width: 100%;
        }

        .signature td {
            width: 50%;
            text-align: center;
            vertical-align: top;
        }
    </style>
</head>
<body>

    @php
        $vendor = $invoice->vendor ?? $invoice->purchaseOrder?->vendor;
        $tenant = $invoice->purchaseOrder?->tenant;
        $vendorAddress = $vendor && method_exists($vendor, 'fullAddress')
            ? ($vendor->fullAddress() ?: $vendor->address)
            : ($vendor?->address ?? null);
        $tenantAddress = $tenant && method_exists($tenant, 'fullAddress')
            ? ($tenant->fullAddress() ?: $tenant->address)
            : ($tenant?->address ?? null);
        $matchingLabel = $invoice->statusMatchingEnum()?->label() ?? ucfirst((string) ($invoice->status_matching ?? 'pending'));
        $activeInvoiceItems = ($invoice->items ?? collect())
            ->filter(fn ($item): bool => ! (
                $item->purchaseOrderItem?->isRemoved()
                && (float) $item->subtotal === 0.0
            ))
            ->values();
    @endphp

    @include('pdf._header', [
        'docTitle' => 'INVOICE',
        'docNumber' => $invoice->nomor_invoice_vendor,
        'docDate' => $invoice->tanggal_invoice?->format('d/m/Y') ?? '-',
        'issuerName' => $vendor?->company_name ?? '-',
        'issuerAddress' => $vendorAddress ?? '-',
        'issuerNpwp' => $vendor?->tax_number ?? '-',
        'issuerLogoPath' => $vendor?->logo_path ?? null,
    ])

    <table style="width: 100%; border-collapse: collapse;">
        <tr>
            <td style="width: 50%; vertical-align: top; padding-right: 10px;">
                <div class="section-title">INFORMASI PENERBIT (VENDOR)</div>
                <table class="info-table">
                    <tr>
                        <td class="label">Nama Perusahaan</td>
                        <td>: {{ $vendor?->company_name ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">NPWP</td>
                        <td>: {{ $vendor?->tax_number ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Email</td>
                        <td>: {{ $vendor?->contact_email ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Telepon</td>
                        <td>: {{ $vendor?->phone ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Alamat</td>
                        <td>: {{ $vendorAddress ?? '-' }}</td>
                    </tr>
                </table>
            </td>
            <td style="width: 50%; vertical-align: top; padding-left: 10px;">
                <div class="section-title">KEPADA (PEMBELI / TENANT)</div>
                <table class="info-table">
                    <tr>
                        <td class="label">Nama Perusahaan</td>
                        <td>: {{ $tenant?->company_name ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">NPWP</td>
                        <td>: {{ $tenant?->tax_number ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Telepon</td>
                        <td>: {{ $tenant?->phone ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td class="label">Alamat</td>
                        <td>: {{ $tenantAddress ?? '-' }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <div class="section-title">INFORMASI TAGIHAN</div>

    <div class="info-card">
        <table class="info-table">
            <tr>
                <td class="label">Nomor Invoice</td>
                <td>: {{ $invoice->nomor_invoice_vendor }}</td>
            </tr>
            <tr>
                <td class="label">Tanggal Invoice</td>
                <td>: {{ $invoice->tanggal_invoice?->format('d/m/Y') ?? '-' }}</td>
            </tr>
            <tr>
                <td class="label">Nomor Purchase Order</td>
                <td>: {{ $invoice->purchaseOrder->nomor_po ?? '-' }}</td>
            </tr>
            <tr>
                <td class="label">Status Matching</td>
                <td>: {{ $matchingLabel }}</td>
            </tr>
        </table>
    </div>

    <div class="section-title">RINCIAN BARANG</div>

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
            @forelse ($activeInvoiceItems as $index => $item)
                <tr class="{{ $index % 2 === 1 ? 'alt' : '' }}">
                    <td>{{ $index + 1 }}</td>
                    <td>
                        {{ $item->purchaseOrderItem->komoditas->name ?? '-' }}
                    </td>
                    <td class="text-right">
                        {{ number_format((float) $item->quantity, 3, ',', '.') }}
                    </td>
                    <td class="text-right">
                        Rp {{ number_format((float) $item->unit_price, 2, ',', '.') }}
                    </td>
                    <td class="text-right">
                        Rp {{ number_format((float) $item->subtotal, 2, ',', '.') }}
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="5" style="text-align: center;">
                        Tidak ada rincian barang.
                    </td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="total-section">
        <div class="total-label">TOTAL TAGIHAN</div>
        <div class="total-value">
            Rp {{ number_format((float) $invoice->jumlah_tagihan, 2, ',', '.') }}
        </div>
    </div>

    <table class="signature">
        <tr>
            <td>
                Vendor,
                <br><br><br><br>
                <strong>{{ $invoice->vendor->company_name ?? '-' }}</strong>
            </td>
            <td>
                Tanggal Penerbitan,
                <br><br><br><br>
                <strong>{{ $invoice->tanggal_invoice?->format('d/m/Y') ?? '-' }}</strong>
            </td>
        </tr>
    </table>

    <div class="footer">
        Dokumen ini diterbitkan secara digital melalui sistem PAGORA.
        <br>
        Invoice: {{ $invoice->nomor_invoice_vendor }}
    </div>

</body>
</html>
