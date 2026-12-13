@php
    $logoDataUri = $logoDataUri ?? \App\Helpers\PdfLogoHelper::getLogoDataUri();
@endphp
<table style="width: 100%; border-collapse: collapse; border-bottom: 3px solid #1e40af; padding-bottom: 12px; margin-bottom: 20px;">
    <tr>
        <td style="width: 65%; vertical-align: middle; padding-bottom: 12px;">
            <table style="border-collapse: collapse;">
                <tr>
                    @if ($logoDataUri)
                        <td style="width: 48px; vertical-align: middle; padding-right: 12px;">
                            <img src="{{ $logoDataUri }}" alt="Logo PAGORA" style="width: 44px; height: 44px; object-fit: contain;">
                        </td>
                    @endif
                    <td style="vertical-align: middle;">
                        <div style="font-size: 16px; font-weight: bold; color: #0f172a; letter-spacing: 0.5px;">PAGORA</div>
                        <div style="font-size: 9.5px; color: #64748b;">Platform E-Procurement &amp; Manajemen Rantai Pasok</div>
                    </td>
                </tr>
            </table>
        </td>
        <td style="width: 35%; text-align: right; vertical-align: middle; padding-bottom: 12px;">
            <div style="font-size: 18px; font-weight: bold; color: #1e40af; margin: 0;">{{ $docTitle }}</div>
            <div style="font-size: 11px; font-weight: bold; color: #1e293b; margin-top: 3px;">{{ $docNumber }}</div>
            @if (!empty($docDate))
                <div style="font-size: 9.5px; color: #64748b; margin-top: 2px;">Tanggal: {{ $docDate }}</div>
            @endif
        </td>
    </tr>
</table>