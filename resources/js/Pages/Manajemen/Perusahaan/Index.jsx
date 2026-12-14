import { Head, useForm } from '@inertiajs/react';
import {
    Building2,
    ShieldCheck,
    FileText,
    Mail,
    Phone,
    Download,
    AlertCircle,
    Save,
    ExternalLink,
    Tag,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { uploadingLabel } from '@/lib/file';
import { useUploadFeedback } from '@/hooks/use-upload-feedback';
import { isEmail, isPhoneNumber, isPostalCode, limitNpwpInput, limitPhoneInput, limitPostalCodeInput } from '@/lib/validators';
import DashboardLayout from '@/Layouts/DashboardLayout';
import { Combobox } from '@/Components/combobox';
import { FileDropzone } from '@/Components/file-dropzone';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Badge } from '@/Components/ui/badge';
import { Textarea } from '@/Components/ui/textarea';
import { LoadingButton } from '@/Components/loading-button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';

const BUSINESS_ENTITY_LABELS = {
    pt: 'Perseroan Terbatas (PT)',
    cv: 'Commanditaire Vennootschap (CV)',
    firma: 'Firma',
    koperasi: 'Koperasi',
    perorangan: 'Perorangan',
    ud: 'Usaha Dagang (UD)',
};

const DOC_TYPE_LABELS = {
    npwp: 'NPWP Perusahaan',
    nib: 'NIB Perusahaan',
    ktp: 'KTP Penanggung Jawab',
    ktp_penanggung_jawab: 'KTP Penanggung Jawab',
    sppkp: 'SPPKP Perusahaan',
    akta: 'Akta Pendirian',
    akta_pendirian: 'Akta Pendirian',
    sk_kemenkumham: 'SK Kemenkumham',
    siup: 'SIUP',
};

function formatDate(isoString) {
    if (!isoString) return '-';
    try {
        return new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }).format(new Date(isoString));
    } catch {
        return isoString;
    }
}

function Field({ id, label, required = false, error, hint, className, children }) {
    return (
        <div className={cn('space-y-1.5 min-w-0', className)}>
            <Label
                htmlFor={id}
                className={cn('text-sm font-medium', error && 'text-destructive')}
            >
                {label} {required && <span className="text-destructive">*</span>}
            </Label>
            {children}
            {error ? (
                <p className="text-xs font-medium text-destructive flex items-center gap-1.5">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{error}</span>
                </p>
            ) : (
                hint && (
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                        {hint}
                    </p>
                )
            )}
        </div>
    );
}

export default function PerusahaanIndex({ perusahaan, province_options = [] }) {
    const isVendor = perusahaan?.tipe === 'vendor';
    const businessEntityLabel =
        BUSINESS_ENTITY_LABELS[String(perusahaan?.business_entity ?? '').toLowerCase()] ||
        (perusahaan?.business_entity ? String(perusahaan.business_entity).toUpperCase() : '-');
    const pkpLabel = perusahaan?.is_pkp
        ? 'PKP — Pengusaha Kena Pajak (PPN)'
        : 'Non-PKP — Bukan Pengusaha Kena Pajak (Non PPN)';

    const form = useForm({
        _method: 'put',
        company_name: perusahaan?.company_name ?? '',
        contact_email: perusahaan?.contact_email ?? '',
        phone: perusahaan?.phone ?? '',
        address: perusahaan?.address ?? '',
        city: perusahaan?.city ?? '',
        province: perusahaan?.province ?? '',
        postal_code: perusahaan?.postal_code ?? '',
        logo: null,
        hapus_logo: false,
    });
    const { data, setData, post, processing, errors, setError, clearErrors } = form;
    const logoFeedback = useUploadFeedback(form, 'logo');
    const logoPreview = data.logo ?? (data.hapus_logo ? null : (perusahaan?.logo_url ?? null));

    const handleSubmit = (e) => {
        e.preventDefault();
        clearErrors();

        const failed = [];
        const trimmedName = data.company_name.trim();
        if (!trimmedName) {
            setError('company_name', 'Nama perusahaan wajib diisi.');
            failed.push('company_name');
        } else if (trimmedName.length < 3) {
            setError('company_name', 'Nama perusahaan minimal 3 karakter.');
            failed.push('company_name');
        } else if (trimmedName.length > 200) {
            setError('company_name', 'Nama perusahaan tidak boleh lebih dari 200 karakter.');
            failed.push('company_name');
        }

        const trimmedPhone = (data.phone ?? '').trim();
        if (!trimmedPhone) {
            setError('phone', 'Nomor telepon perusahaan wajib diisi.');
            failed.push('phone');
        } else if (trimmedPhone.length > 20) {
            setError('phone', 'Nomor telepon perusahaan tidak boleh lebih dari 20 karakter.');
            failed.push('phone');
        } else if (!isPhoneNumber(trimmedPhone)) {
            setError(
                'phone',
                'Format nomor telepon perusahaan tidak valid. Gunakan 8–15 digit angka, contoh: 081234567890.'
            );
            failed.push('phone');
        }

        if (isVendor) {
            const trimmedEmail = (data.contact_email ?? '').trim();
            if (!trimmedEmail) {
                setError('contact_email', 'Email bisnis perusahaan wajib diisi.');
                failed.push('contact_email');
            } else if (trimmedEmail.length > 150) {
                setError('contact_email', 'Email bisnis maksimal 150 karakter.');
                failed.push('contact_email');
            } else if (!isEmail(trimmedEmail)) {
                setError('contact_email', 'Format email bisnis perusahaan tidak valid.');
                failed.push('contact_email');
            }
        }

        const trimmedAddress = data.address.trim();
        if (!trimmedAddress) {
            setError('address', 'Alamat jalan perusahaan wajib diisi.');
            failed.push('address');
        } else if (trimmedAddress.length < 5) {
            setError('address', 'Alamat jalan perusahaan minimal 5 karakter.');
            failed.push('address');
        } else if (trimmedAddress.length > 1000) {
            setError('address', 'Alamat jalan perusahaan tidak boleh lebih dari 1000 karakter.');
            failed.push('address');
        }

        const trimmedCity = (data.city ?? '').trim();
        if (!trimmedCity) {
            setError('city', 'Kota atau kabupaten wajib diisi.');
            failed.push('city');
        } else if (trimmedCity.length < 2) {
            setError('city', 'Kota atau kabupaten minimal 2 karakter.');
            failed.push('city');
        } else if (trimmedCity.length > 100) {
            setError('city', 'Kota atau kabupaten tidak boleh lebih dari 100 karakter.');
            failed.push('city');
        }

        const trimmedProvince = (data.province ?? '').trim();
        if (!trimmedProvince) {
            setError('province', 'Provinsi wajib dipilih.');
            failed.push('province');
        }

        const trimmedPostalCode = (data.postal_code ?? '').trim();
        if (!trimmedPostalCode) {
            setError('postal_code', 'Kode pos wajib diisi.');
            failed.push('postal_code');
        } else if (!isPostalCode(trimmedPostalCode)) {
            setError('postal_code', 'Kode pos harus terdiri dari 5 digit angka.');
            failed.push('postal_code');
        }

        if (data.logo instanceof File) {
            const validExt = /\.(png|jpe?g|webp)$/i.test(data.logo.name);
            const validMime = ['image/png', 'image/jpeg', 'image/webp'].includes(data.logo.type);
            if (!validExt && !validMime) {
                setError('logo', 'Format logo perusahaan harus berupa PNG, JPG, JPEG, atau WEBP.');
                failed.push('logo');
            } else if (data.logo.size > 2 * 1024 * 1024) {
                setError('logo', 'Ukuran logo perusahaan maksimal 2 MB.');
                failed.push('logo');
            }
        }

        if (failed.length > 0) {
            document.getElementById(failed[0])?.focus();
            notify.validationFailed();
            return;
        }

        post('/manajemen/perusahaan', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setData((prev) => ({ ...prev, logo: null, hapus_logo: false })),
            onError: () => notify.validationFailed(),
        });
    };

    const categories = Array.isArray(perusahaan?.commodity_categories) && perusahaan.commodity_categories.length > 0
        ? perusahaan.commodity_categories
        : perusahaan?.kategori_komoditas
          ? String(perusahaan.kategori_komoditas)
                .split(',')
                .map((item) => item.trim())
                .filter(Boolean)
          : [];

    return (
        <DashboardLayout
            breadcrumbs={[
                { label: 'Profil Perusahaan' },
            ]}
        >
            <Head title="Profil Perusahaan" />

            <div className="flex flex-col gap-5 w-full min-w-0">
                {/* Header */}
                <div className="border-b border-border/70 pb-3.5">
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
                        <Building2 className="size-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        Profil Perusahaan
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Kelola data profil dan informasi kontak resmi perusahaan Anda di platform PAGORA.
                    </p>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start min-w-0">
                    {/* Main Form (Col Span 8) */}
                    <div className="lg:col-span-8 min-w-0">
                        <form noValidate onSubmit={handleSubmit}>
                            <Card className="shadow-xs border border-border/80 gap-0 py-0">
                                <CardHeader className="py-3.5 px-5 border-b border-border/60">
                                    <CardTitle className="text-base font-semibold text-foreground">
                                        Data Resmi Perusahaan
                                    </CardTitle>
                                    <CardDescription className="text-xs text-muted-foreground">
                                        Data kontak dan alamat digunakan pada dokumen pengadaan serta korespondensi resmi.
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="p-5">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                                        {/* Nama Perusahaan */}
                                        <Field
                                            id="company_name"
                                            label="Nama Perusahaan"
                                            required
                                            error={errors.company_name}
                                            hint="Nama resmi badan usaha sesuai akta pendirian atau NIB."
                                        >
                                            <Input
                                                id="company_name"
                                                maxLength={200}
                                                value={data.company_name}
                                                onChange={(e) => {
                                                    setData('company_name', e.target.value.slice(0, 200));
                                                    if (errors.company_name) clearErrors('company_name');
                                                }}
                                                aria-invalid={!!errors.company_name}
                                                disabled={processing}
                                                placeholder="Contoh: PT Pagora Nusantara"
                                                className={cn(
                                                    'h-9',
                                                    errors.company_name && 'border-destructive focus-visible:ring-destructive'
                                                )}
                                            />
                                        </Field>

                                        {/* Nomor Telepon Perusahaan */}
                                        <Field
                                            id="phone"
                                            label="Nomor Telepon Perusahaan"
                                            required
                                            error={errors.phone}
                                            hint="Format 8–15 digit angka, contoh: 081234567890."
                                        >
                                            <div className="relative">
                                                <Phone className="absolute left-3 top-2.5 size-4 text-muted-foreground pointer-events-none" />
                                                <Input
                                                    id="phone"
                                                    type="tel"
                                                    inputMode="numeric"
                                                    maxLength={20}
                                                    value={data.phone}
                                                    onPaste={(e) => {
                                                        e.preventDefault();
                                                        const val = limitPhoneInput(e.clipboardData.getData('text'));
                                                        setData('phone', val);
                                                        if (errors.phone) clearErrors('phone');
                                                    }}
                                                    onChange={(e) => {
                                                        const val = limitPhoneInput(e.target.value);
                                                        setData('phone', val);
                                                        if (errors.phone) clearErrors('phone');
                                                    }}
                                                    aria-invalid={!!errors.phone}
                                                    disabled={processing}
                                                    placeholder="081234567890"
                                                    className={cn(
                                                        'pl-9 h-9',
                                                        errors.phone && 'border-destructive focus-visible:ring-destructive'
                                                    )}
                                                />
                                            </div>
                                        </Field>

                                        {/* Email Bisnis Vendor atau Entitas Tenant */}
                                        {isVendor ? (
                                            <Field
                                                id="contact_email"
                                                label="Email Bisnis Perusahaan"
                                                required
                                                error={errors.contact_email}
                                                hint="Digunakan untuk notifikasi pengadaan & tagihan."
                                            >
                                                <div className="relative">
                                                    <Mail className="absolute left-3 top-2.5 size-4 text-muted-foreground pointer-events-none" />
                                                    <Input
                                                        id="contact_email"
                                                        type="email"
                                                        maxLength={150}
                                                        value={data.contact_email}
                                                        onChange={(e) => {
                                                            setData('contact_email', e.target.value.slice(0, 150));
                                                            if (errors.contact_email) clearErrors('contact_email');
                                                        }}
                                                        aria-invalid={!!errors.contact_email}
                                                        disabled={processing}
                                                        placeholder="kontak@perusahaan.com"
                                                        className={cn(
                                                            'pl-9 h-9',
                                                            errors.contact_email && 'border-destructive focus-visible:ring-destructive'
                                                        )}
                                                    />
                                                </div>
                                            </Field>
                                        ) : (
                                            <Field
                                                id="entity_type"
                                                label="Peran Entitas"
                                                hint="Kategori kepesertaan perusahaan di platform."
                                            >
                                                <Input
                                                    id="entity_type"
                                                    value="Tenant (Perusahaan Pembeli)"
                                                    readOnly
                                                    disabled
                                                    className="h-9 bg-muted/50 text-foreground/80"
                                                />
                                            </Field>
                                        )}

                                        {/* Bentuk Badan Usaha & Status PKP (Khusus Vendor - Read Only) */}
                                        {isVendor && (
                                            <>
                                                <Field
                                                    id="business_entity"
                                                    label="Bentuk Badan Usaha"
                                                    hint="Mengikuti dokumen legalitas terverifikasi."
                                                >
                                                    <Input
                                                        id="business_entity"
                                                        value={businessEntityLabel}
                                                        readOnly
                                                        disabled
                                                        className="h-9 bg-muted/50 text-foreground/80"
                                                    />
                                                </Field>

                                                <Field
                                                    id="is_pkp"
                                                    label="Status PKP Perusahaan"
                                                    hint="Mengikuti verifikasi dokumen perpajakan (SPPKP)."
                                                >
                                                    <Input
                                                        id="is_pkp"
                                                        value={pkpLabel}
                                                        readOnly
                                                        disabled
                                                        className="h-9 bg-muted/50 text-foreground/80"
                                                    />
                                                </Field>
                                            </>
                                        )}

                                        {/* Alamat Jalan (Full Width) */}
                                        <Field
                                            id="address"
                                            label="Alamat Jalan"
                                            required
                                            error={errors.address}
                                            hint="Sertakan nama jalan, nomor bangunan, kawasan, atau kecamatan."
                                            className="sm:col-span-2"
                                        >
                                            <Textarea
                                                id="address"
                                                rows={2}
                                                maxLength={600}
                                                value={data.address}
                                                onChange={(e) => {
                                                    setData('address', e.target.value.slice(0, 600));
                                                    if (errors.address) clearErrors('address');
                                                }}
                                                aria-invalid={!!errors.address}
                                                disabled={processing}
                                                placeholder="Contoh: Jl. Industri Raya No. 45, Cikarang Barat"
                                                className={cn(
                                                    'resize-none min-h-[64px]',
                                                    errors.address && 'border-destructive focus-visible:ring-destructive'
                                                )}
                                            />
                                        </Field>

                                        {/* Kota/Kabupaten, Provinsi, & Kode Pos */}
                                        <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                                            <Field
                                                id="city"
                                                label="Kota atau Kabupaten"
                                                required
                                                error={errors.city}
                                                className="sm:col-span-5"
                                            >
                                                <Input
                                                    id="city"
                                                    value={data.city}
                                                    onChange={(e) => {
                                                        setData('city', e.target.value.slice(0, 100));
                                                        if (errors.city) clearErrors('city');
                                                    }}
                                                    aria-invalid={!!errors.city}
                                                    disabled={processing}
                                                    placeholder="Contoh: Kabupaten Bekasi"
                                                    className={cn(
                                                        'h-9',
                                                        errors.city && 'border-destructive focus-visible:ring-destructive'
                                                    )}
                                                />
                                            </Field>

                                            <Field
                                                id="province"
                                                label="Provinsi"
                                                required
                                                error={errors.province}
                                                className="sm:col-span-4"
                                            >
                                                <Combobox
                                                    id="province"
                                                    options={province_options}
                                                    value={data.province}
                                                    onChange={(val) => {
                                                        setData('province', val);
                                                        if (errors.province) clearErrors('province');
                                                    }}
                                                    placeholder="Pilih provinsi"
                                                    searchPlaceholder="Cari nama provinsi..."
                                                    emptyMessage="Provinsi tidak ditemukan."
                                                    error={errors.province}
                                                    disabled={processing}
                                                />
                                            </Field>

                                            <Field
                                                id="postal_code"
                                                label="Kode Pos"
                                                required
                                                error={errors.postal_code}
                                                className="sm:col-span-3"
                                            >
                                                <Input
                                                    id="postal_code"
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={data.postal_code}
                                                    onPaste={(e) => {
                                                        e.preventDefault();
                                                        const val = limitPostalCodeInput(e.clipboardData.getData('text'));
                                                        setData('postal_code', val);
                                                        if (errors.postal_code) clearErrors('postal_code');
                                                    }}
                                                    onChange={(e) => {
                                                        setData('postal_code', limitPostalCodeInput(e.target.value));
                                                        if (errors.postal_code) clearErrors('postal_code');
                                                    }}
                                                    aria-invalid={!!errors.postal_code}
                                                    disabled={processing}
                                                    placeholder="17530"
                                                    className={cn(
                                                        'h-9',
                                                        errors.postal_code && 'border-destructive focus-visible:ring-destructive'
                                                    )}
                                                />
                                            </Field>
                                        </div>

                                        {/* Logo Perusahaan (Opsional) */}
                                        <div id="logo" tabIndex={-1} className="sm:col-span-2 space-y-1.5">
                                            <Label className={cn('text-sm font-medium', errors.logo && 'text-destructive')}>
                                                Logo Perusahaan <span className="text-muted-foreground font-normal">(Opsional)</span>
                                            </Label>
                                            <FileDropzone
                                                value={logoPreview}
                                                onChange={(file) => {
                                                    setData((prev) => ({
                                                        ...prev,
                                                        logo: file,
                                                        hapus_logo: file === null && Boolean(perusahaan?.logo_url),
                                                    }));
                                                    clearErrors('logo');
                                                }}
                                                onError={(message) => {
                                                    setError('logo', message);
                                                    notify.validationFailed();
                                                }}
                                                error={errors.logo}
                                                accept={{
                                                    'image/png': ['.png'],
                                                    'image/jpeg': ['.jpg', '.jpeg'],
                                                    'image/webp': ['.webp'],
                                                }}
                                                maxSize={2 * 1024 * 1024}
                                                disabled={processing}
                                                label="Unggah Logo Perusahaan"
                                                description={
                                                    isVendor
                                                        ? 'Format PNG, JPG, atau WEBP (Maksimal 2 MB). Ditampilkan pada kop surat Surat Jalan dan Invoice.'
                                                        : 'Format PNG, JPG, atau WEBP (Maksimal 2 MB). Ditampilkan pada kop surat Purchase Order dan Berita Acara QC.'
                                                }
                                                {...logoFeedback}
                                            />
                                        </div>
                                    </div>
                                </CardContent>

                                <CardFooter className="py-3 px-5 border-t border-border/60 bg-muted/20 flex items-center justify-end">
                                    <LoadingButton
                                        type="submit"
                                        loading={processing}
                                        loadingText={uploadingLabel(logoFeedback.progress, 'Menyimpan Perubahan...')}
                                        className="gap-2 h-9 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white"
                                    >
                                        <Save className="size-4" />
                                        Simpan Perubahan
                                    </LoadingButton>
                                </CardFooter>
                            </Card>
                        </form>
                    </div>

                    {/* Legal Documents & Metadata (Col Span 4) */}
                    <div className="lg:col-span-4 min-w-0">
                        <Card className="shadow-xs border border-border/80 gap-0 py-0">
                            <CardHeader className="py-3.5 px-4 border-b border-border/60">
                                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                                    <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    Dokumen Legalitas
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-4 space-y-3">
                                {perusahaan?.verification_note && (
                                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                                        <div className="font-semibold flex items-center gap-1.5">
                                            <AlertCircle className="size-3.5 shrink-0" />
                                            Catatan Tim Verifikasi
                                        </div>
                                        <p className="leading-relaxed">{perusahaan.verification_note}</p>
                                    </div>
                                )}

                                {perusahaan?.documents && perusahaan.documents.length > 0 ? (
                                    <div className="space-y-2">
                                        {perusahaan.documents.map((doc) => {
                                            const docLabel =
                                                DOC_TYPE_LABELS[doc.document_type] ||
                                                (doc.document_type ? doc.document_type.toUpperCase() : 'Dokumen');
                                            const docNumber =
                                                doc.document_type === 'npwp' && doc.document_number
                                                    ? limitNpwpInput(doc.document_number)
                                                    : doc.document_number;

                                            return (
                                                <div
                                                    key={doc.uuid}
                                                    className="p-2.5 rounded-lg border border-border/70 bg-muted/30 flex items-center justify-between gap-2"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-medium text-foreground truncate">
                                                            {docLabel}
                                                        </p>
                                                        {docNumber && (
                                                            <p className="text-[11px] text-muted-foreground font-mono truncate">
                                                                No: {docNumber}
                                                            </p>
                                                        )}
                                                    </div>
                                                    {doc.file_url && (
                                                        <a
                                                            href={doc.file_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted shrink-0"
                                                            title="Unduh Berkas"
                                                        >
                                                            <Download className="size-4" />
                                                        </a>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : !isVendor && perusahaan?.has_legal_document && perusahaan?.legal_document_url ? (
                                    <div>
                                        <a
                                            href={perusahaan.legal_document_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                                        >
                                            <FileText className="size-4" />
                                            Unduh Dokumen Legalitas
                                            <ExternalLink className="size-3" />
                                        </a>
                                    </div>
                                ) : (
                                    <p className="text-xs text-muted-foreground">
                                        Belum ada berkas legalitas tersimpan.
                                    </p>
                                )}

                                {isVendor && categories.length > 0 && (
                                    <div className="pt-2.5 border-t border-border/60 space-y-1.5 text-xs">
                                        <span className="text-muted-foreground">Kategori Komoditas:</span>
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            {categories.map((cat) => (
                                                <Badge key={cat} variant="secondary" className="text-[11px] font-medium gap-1 px-2 py-0.5">
                                                    <Tag className="size-3 shrink-0" />
                                                    {cat}
                                                </Badge>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Combined Metadata Footer */}
                                {(perusahaan?.created_at || perusahaan?.verified_at) && (
                                    <div className="pt-2.5 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                        {perusahaan?.created_at && (
                                            <div className="space-y-0.5 min-w-0">
                                                <span className="text-muted-foreground">Terdaftar Sejak:</span>
                                                <p className="font-medium text-foreground">{formatDate(perusahaan.created_at)}</p>
                                            </div>
                                        )}
                                        {perusahaan?.verified_at && (
                                            <div className="space-y-0.5 min-w-0">
                                                <span className="text-muted-foreground">Diverifikasi Pada:</span>
                                                <p className="font-medium text-foreground">{formatDate(perusahaan.verified_at)}</p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
