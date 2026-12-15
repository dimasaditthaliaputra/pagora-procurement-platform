@php
    $platformLogoDataUri = $platformLogoDataUri ?? \App\Helpers\PdfLogoHelper::getLogoDataUri();
    $companyLogoDataUri = $companyLogoDataUri ?? \App\Helpers\PdfLogoHelper::getCompanyLogoDataUri($issuerLogoPath ?? null);
    $formattedNpwp = filled($issuerNpwp ?? null) ? $issuerNpwp : '-';
@endphp

<table style="width: 100%; border-collapse: collapse; border-bottom: 1px solid #cbd5e1; margin-bottom: 10px;">
    <tr>
        <td style="vertical-align: middle; padding-bottom: 6px;">
            <table style="border-collapse: collapse;">
                <tr>
                    @if ($platformLogoDataUri)
                        <td style="width: 26px; vertical-align: middle; padding-right: 8px;">
                            <img src="{{ $platformLogoDataUri }}" alt="Logo PAGORA" style="width: 22px; height: 22px;">
                        </td>
                    @endif
                    <td style="vertical-align: middle;">
                        <span style="font-size: 11px; font-weight: bold; color: #1e3a5f; letter-spacing: 0.6px;">PAGORA</span>
                        <span style="font-size: 8.5px; color: #64748b; margin-left: 6px;">Platform E-Procurement &amp; Manajemen Rantai Pasok</span>
                    </td>
                </tr>
            </table>
        </td>
        <td style="text-align: right; vertical-align: middle; padding-bottom: 6px; font-size: 8.5px; color: #64748b;">
            Dokumen Resmi Sistem PAGORA
        </td>
    </tr>
</table>

<table style="width: 100%; border-collapse: collapse; border-bottom: 3px solid #1e3a5f; margin-bottom: 18px;">
    <tr>
        <td style="width: 62%; vertical-align: middle; padding-bottom: 12px; padding-right: 12px;">
            <table style="border-collapse: collapse; width: 100%;">
                <tr>
                    @if ($companyLogoDataUri)
                        <td style="width: 60px; vertical-align: middle; padding-right: 12px;">
                            <img src="{{ $companyLogoDataUri }}" alt="Logo {{ $issuerName ?? 'Perusahaan' }}" style="max-width: 54px; max-height: 54px; width: auto; height: auto;">
                        </td>
                    @endif
                    <td style="vertical-align: middle;">
                        <div style="font-size: 13.5px; font-weight: bold; color: #0f172a; line-height: 1.25;">{{ $issuerName ?? '-' }}</div>
                        @if (!empty($issuerAddress))
                            <div style="font-size: 9px; color: #475569; margin-top: 2px; line-height: 1.35;">{{ $issuerAddress }}</div>
                        @endif
                        <div style="font-size: 9px; color: #475569; margin-top: 2px;">NPWP: {{ $formattedNpwp }}</div>
                    </td>
                </tr>
            </table>
        </td>
        <td style="width: 38%; text-align: right; vertical-align: middle; padding-bottom: 12px;">
            <div style="font-size: 16px; font-weight: bold; color: #1e3a5f; margin: 0; line-height: 1.2;">{{ $docTitle }}</div>
            <div style="font-size: 11px; font-weight: bold; color: #1e293b; margin-top: 4px;">{{ $docNumber }}</div>
            @if (!empty($docDate))
                <div style="font-size: 9px; color: #64748b; margin-top: 2px;">Tanggal: {{ $docDate }}</div>
            @endif
        </td>
    </tr>
</table>