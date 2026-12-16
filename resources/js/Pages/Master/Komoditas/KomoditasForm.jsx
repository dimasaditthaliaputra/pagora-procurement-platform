import { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Save, Sparkles } from 'lucide-react';
import { cn, sortCategoriesWithLainnyaLast } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { Switch } from '@/Components/ui/switch';
import { Combobox } from '@/Components/combobox';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';
import { LoadingButton } from '@/Components/loading-button';
import { isShrinkageTolerance } from '@/lib/validators';

function buildInitials(text, fallback) {
    if (!text || !text.trim()) return fallback;
    const words = text
        .trim()
        .toUpperCase()
        .split(/[^A-Z0-9]+/)
        .filter(Boolean);

    if (words.length >= 2) {
        return words
            .map((w) => w[0])
            .join('')
            .slice(0, 3);
    }
    if (words.length === 1) {
        return words[0].slice(0, 3);
    }
    return fallback;
}

function generateAutoSku(name, categoryName, uniqueSeq = '01') {
    const nameCode = buildInitials(name, 'KMD');
    const catCode = buildInitials(categoryName, 'GEN');
    return `${nameCode}-${catCode}-${uniqueSeq}`;
}

export function KomoditasForm({
    initialData = null,
    isEdit = false,
    satuan_options = [],
    category_options = [],
    bi_commodities = { available: false, options: [] },
}) {
    const { data, setData, post, put, processing, errors, setError, clearErrors } = useForm({
        name: initialData?.name ?? '',
        unit: initialData?.unit ?? '',
        default_shrinkage_tolerance: initialData?.default_shrinkage_tolerance ?? '',
        api_reference_code: initialData?.api_reference_code ?? '',
        sku: initialData?.sku ?? '',
        commodity_category_uuid: initialData?.commodity_category_uuid ?? '',
        specification: initialData?.specification ?? '',
        is_active: initialData?.is_active ?? true,
    });

    // Jika mode edit dan sudah punya SKU, anggap manual agar tidak berubah otomatis saat edit nama/kategori
    const [isSkuManual, setIsSkuManual] = useState(Boolean(isEdit && initialData?.sku));
    // Suffix unik 2 digit/karakter per sesi form agar tidak bentrok
    const [sessionSeq] = useState(() =>
        String(Math.floor(1 + Math.random() * 89)).padStart(2, '0')
    );

    const getCategoryNameByUuid = (uuid) =>
        category_options.find((c) => c.uuid === uuid)?.name ?? '';

    const syncAutoSku = (nextName, nextCategoryUuid, force = false) => {
        if (isSkuManual && !force) return;
        if (!nextName.trim() && !nextCategoryUuid) {
            setData('sku', '');
            return;
        }
        const catName = getCategoryNameByUuid(nextCategoryUuid);
        const generated = generateAutoSku(nextName, catName, sessionSeq);
        setData('sku', generated);
        if (errors.sku) clearErrors('sku');
    };

    const handleRegenerateSku = () => {
        const randomSeq = String(Math.floor(1 + Math.random() * 98)).padStart(2, '0');
        const catName = getCategoryNameByUuid(data.commodity_category_uuid);
        const generated = generateAutoSku(data.name, catName, randomSeq);
        setIsSkuManual(false);
        setData('sku', generated);
        if (errors.sku) clearErrors('sku');
    };

    // Keep a stored code selectable even if Bank Indonesia no longer lists it.
    const biOptions = bi_commodities.options.some((option) => option.value === data.api_reference_code) || !data.api_reference_code
        ? bi_commodities.options
        : [{ value: data.api_reference_code, label: data.api_reference_code }, ...bi_commodities.options];

    const handleSubmit = (e) => {
        e.preventDefault();

        // Frontend validation
        let hasError = false;
        if (!data.name.trim()) {
            setError('name', 'Nama komoditas wajib diisi.');
            hasError = true;
        } else if (data.name.trim().length > 150) {
            setError('name', 'Nama komoditas tidak boleh lebih dari 150 karakter.');
            hasError = true;
        }

        if (!data.sku || !data.sku.trim()) {
            setError('sku', 'SKU / Kode Material wajib diisi.');
            hasError = true;
        } else if (data.sku.trim().length > 50) {
            setError('sku', 'SKU tidak boleh lebih dari 50 karakter.');
            hasError = true;
        }

        if (!data.unit) {
            setError('unit', 'Satuan komoditas wajib dipilih.');
            hasError = true;
        }

        if (!data.commodity_category_uuid) {
            setError('commodity_category_uuid', 'Kategori bahan wajib dipilih.');
            hasError = true;
        }

        if (data.specification && data.specification.length > 2000) {
            setError('specification', 'Spesifikasi tidak boleh lebih dari 2000 karakter.');
            hasError = true;
        }

        if (data.api_reference_code && data.api_reference_code.trim().length > 50) {
            setError('api_reference_code', 'Kode referensi API maksimal 50 karakter.');
            hasError = true;
        }

        if (data.default_shrinkage_tolerance !== '' && data.default_shrinkage_tolerance !== null && data.default_shrinkage_tolerance !== undefined) {
            const batasSusutStr = String(data.default_shrinkage_tolerance).trim();
            if (batasSusutStr.includes(',')) {
                setError('default_shrinkage_tolerance', 'Batas susut hanya menerima format angka desimal dengan titik (contoh: 2.5).');
                hasError = true;
            } else if (!isShrinkageTolerance(batasSusutStr)) {
                setError('default_shrinkage_tolerance', 'Batas susut harus berupa angka antara 0 hingga 100 dengan format titik (contoh: 2.5).');
                hasError = true;
            }
        }

        if (hasError) {
            notify.validationFailed();
            return;
        }

        if (isEdit) {
            put(`/master/komoditas/${initialData.uuid}`, {
                onError: () => notify.validationFailed(),
            });
        } else {
            post('/master/komoditas', {
                onError: () => notify.validationFailed(),
            });
        }
    };

    const formattedSatuanOptions = satuan_options.map((s) => ({
        value: s,
        label: s.toUpperCase(),
    }));

    const formattedKategoriOptions = sortCategoriesWithLainnyaLast(category_options).map((category) => ({
        value: category.uuid,
        label: category.name,
    }));

    return (
        <form noValidate onSubmit={handleSubmit} className="w-full">
            <Card className="w-full shadow-sm flex flex-col gap-0 py-0">
                <CardHeader className="py-3.5 px-5 sm:px-6 border-b">
                    <CardTitle className="text-base font-semibold">Informasi Utama Komoditas</CardTitle>
                    <CardDescription className="text-xs">
                        Lengkapi detail bahan baku pengadaan yang akan terhubung ke sistem penawaran dan PO.
                    </CardDescription>
                </CardHeader>

                {/* Card Content: 3 Structured Sections */}
                <CardContent className="px-5 pt-4 pb-5 space-y-5">
                    {/* Bagian 1: Identitas & Klasifikasi Komoditas */}
                    <section className="space-y-4">
                        <div className="space-y-0.5">
                            <h3 className="text-sm font-semibold text-foreground">
                                Identitas &amp; Klasifikasi Komoditas
                            </h3>
                            <p className="text-xs text-muted-foreground">
                                Informasi dasar nama, kode material, satuan pengadaan, dan kategori bahan.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="grid gap-1.5">
                                <Label htmlFor="name" className={cn('text-sm', errors.name && 'text-destructive')}>
                                    Nama Komoditas <span className="text-rose-500">*</span>
                                </Label>
                                <Input
                                    id="name"
                                    required
                                    maxLength={150}
                                    placeholder="Contoh: Beras Premium IR-64, Gula Pasir Rafinasi"
                                    value={data.name}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setData('name', val);
                                        if (errors.name) clearErrors('name');
                                        syncAutoSku(val, data.commodity_category_uuid);
                                    }}
                                    aria-invalid={Boolean(errors.name)}
                                    className={cn('h-9', errors.name && 'border-destructive focus-visible:ring-destructive')}
                                />
                                {errors.name && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.name}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <Label htmlFor="sku" className={cn('text-sm', errors.sku && 'text-destructive')}>
                                        SKU / Kode Material <span className="text-rose-500">*</span>
                                    </Label>
                                    <button
                                        type="button"
                                        onClick={handleRegenerateSku}
                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                                    >
                                        <Sparkles className="size-3" />
                                        Generate Otomatis
                                    </button>
                                </div>
                                <Input
                                    id="sku"
                                    required
                                    maxLength={50}
                                    placeholder="Contoh: BS-PPK-01"
                                    value={data.sku}
                                    onChange={(e) => {
                                        const val = e.target.value.toUpperCase();
                                        setIsSkuManual(true);
                                        setData('sku', val);
                                        if (errors.sku) clearErrors('sku');
                                    }}
                                    aria-invalid={Boolean(errors.sku)}
                                    className={cn('h-9 font-mono', errors.sku && 'border-destructive focus-visible:ring-destructive')}
                                />
                                {errors.sku && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.sku}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="unit" className={cn('text-sm', errors.unit && 'text-destructive')}>
                                    Satuan Unit <span className="text-rose-500">*</span>
                                </Label>
                                <Combobox
                                    options={formattedSatuanOptions}
                                    value={data.unit}
                                    onChange={(val) => {
                                        setData('unit', val);
                                        if (errors.unit) clearErrors('unit');
                                    }}
                                    placeholder="Pilih satuan..."
                                    searchPlaceholder="Cari satuan (KG, GRAM, LITER, ML...)"
                                    emptyMessage="Satuan tidak ditemukan."
                                    error={errors.unit}
                                />
                                {errors.unit && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.unit}
                                    </p>
                                )}
                                <p className="text-[11px] text-muted-foreground">
                                    Sesuaikan bentuk bahan: satuan berat (kg/gram) untuk komoditas padat dan satuan volume (liter/ml) untuk komoditas cair.
                                </p>
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="commodity_category_uuid" className={cn('text-sm', errors.commodity_category_uuid && 'text-destructive')}>
                                    Kategori Bahan <span className="text-rose-500">*</span>
                                </Label>
                                <Combobox
                                    options={formattedKategoriOptions}
                                    value={data.commodity_category_uuid}
                                    onChange={(val) => {
                                        setData('commodity_category_uuid', val);
                                        if (errors.commodity_category_uuid) clearErrors('commodity_category_uuid');
                                        syncAutoSku(data.name, val);
                                    }}
                                    placeholder="Pilih kategori bahan..."
                                    searchPlaceholder="Cari kategori (Beras, Minyak...)"
                                    emptyMessage="Kategori tidak ditemukan."
                                    error={errors.commodity_category_uuid}
                                />
                                {errors.commodity_category_uuid && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.commodity_category_uuid}
                                    </p>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Bagian 2: Standar Mutu & Toleransi QC */}
                    <section className="space-y-4 border-t pt-5">
                        <div className="space-y-0.5">
                            <h3 className="text-sm font-semibold text-foreground">
                                Standar Mutu &amp; Toleransi QC
                            </h3>
                            <p className="text-xs text-muted-foreground">
                                Acuan batas penyusutan yang diterima gudang dan syarat kualitas pemeriksaan QC.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                            <div className="lg:col-span-1 grid gap-1.5">
                                <Label htmlFor="default_shrinkage_tolerance" className={cn('text-sm', errors.default_shrinkage_tolerance && 'text-destructive')}>
                                    Batas Susut (%)
                                </Label>
                                <Input
                                    id="default_shrinkage_tolerance"
                                    type="text"
                                    inputMode="decimal"
                                    maxLength={6}
                                    placeholder="Contoh: 2.5"
                                    value={data.default_shrinkage_tolerance ?? ''}
                                    onKeyDown={(e) => {
                                        if (e.key === ',' || e.key === 'e' || e.key === 'E' || e.key === '+' || e.key === '-') {
                                            e.preventDefault();
                                        }
                                    }}
                                    onPaste={(e) => {
                                        const pasted = e.clipboardData.getData('text');
                                        if (pasted.includes(',')) {
                                            e.preventDefault();
                                            const sanitized = pasted.replace(/,/g, '.');
                                            if (/^(?:100(?:\.0{0,2})?|[0-9]{0,2}(?:\.[0-9]{0,2})?)$/.test(sanitized)) {
                                                setData('default_shrinkage_tolerance', sanitized);
                                                if (errors.default_shrinkage_tolerance) clearErrors('default_shrinkage_tolerance');
                                            }
                                        }
                                    }}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (val === '' || /^(?:100(?:\.0{0,2})?|[0-9]{0,2}(?:\.[0-9]{0,2})?)$/.test(val)) {
                                            setData('default_shrinkage_tolerance', val);
                                            if (errors.default_shrinkage_tolerance) clearErrors('default_shrinkage_tolerance');
                                        }
                                    }}
                                    aria-invalid={Boolean(errors.default_shrinkage_tolerance)}
                                    className={cn('h-9', errors.default_shrinkage_tolerance && 'border-destructive focus-visible:ring-destructive')}
                                />
                                {errors.default_shrinkage_tolerance && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.default_shrinkage_tolerance}
                                    </p>
                                )}
                                <p className="text-[11px] text-muted-foreground">
                                    Toleransi penyusutan berat yang masih diterima QC gudang (0 - 100%). Hanya menerima format titik (.), contoh: 2.5
                                </p>
                            </div>

                            <div className="lg:col-span-2 grid gap-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <Label htmlFor="specification" className={cn('text-sm', errors.specification && 'text-destructive')}>
                                        Spesifikasi &amp; Syarat Mutu QC
                                    </Label>
                                    <span className="text-[11px] tabular-nums text-muted-foreground">
                                        {data.specification.length}/600
                                    </span>
                                </div>
                                <Textarea
                                    id="specification"
                                    rows={2}
                                    maxLength={600}
                                    placeholder="Contoh: Kadar air maksimal 14%, butir patah maksimal 5%, bebas bau apek dan kutu."
                                    value={data.specification}
                                    onChange={(e) => {
                                        setData('specification', e.target.value.slice(0, 600));
                                        if (errors.specification) clearErrors('specification');
                                    }}
                                    aria-invalid={Boolean(errors.specification)}
                                    className={cn('resize-none text-xs leading-relaxed', errors.specification && 'border-destructive focus-visible:ring-destructive')}
                                />
                                {errors.specification && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.specification}
                                    </p>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Bagian 3: Integrasi Harga Acuan & Status */}
                    <section className="space-y-4 border-t pt-5">
                        <div className="space-y-0.5">
                            <h3 className="text-sm font-semibold text-foreground">
                                Integrasi Harga Acuan &amp; Status
                            </h3>
                            <p className="text-xs text-muted-foreground">
                                Pemetaan referensi harga pangan Bank Indonesia dan status aktivasi untuk pengadaan.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                            <div className="grid gap-1.5">
                                <Label htmlFor="api_reference_code" className={cn('text-sm', errors.api_reference_code && 'text-destructive')}>
                                    Komoditas Bank Indonesia
                                </Label>
                                {bi_commodities.available ? (
                                    <Combobox
                                        options={biOptions}
                                        value={data.api_reference_code}
                                        onChange={(value) => {
                                            setData('api_reference_code', value);
                                            if (errors.api_reference_code) clearErrors('api_reference_code');

                                            if (!data.unit && value) {
                                                const matched = biOptions.find((opt) => opt.value === value);
                                                const labelLower = (matched?.label ?? '').toLowerCase();
                                                const isLiquid = /\b(minyak|kecap|saus|sirup|cuka|santan|air mineral|susu cair)\b/.test(labelLower);
                                                setData('unit', isLiquid ? 'liter' : 'kg');
                                                if (errors.unit) clearErrors('unit');
                                            }
                                        }}
                                        placeholder="Tidak dipetakan"
                                        searchPlaceholder="Cari komoditas Bank Indonesia..."
                                        emptyMessage="Komoditas Bank Indonesia tidak ditemukan."
                                        error={errors.api_reference_code}
                                        disabled={processing}
                                    />
                                ) : (
                                    <Input
                                        id="api_reference_code"
                                        maxLength={50}
                                        placeholder="Contoh: com_11"
                                        value={data.api_reference_code}
                                        onChange={(e) => {
                                            setData('api_reference_code', e.target.value);
                                            if (errors.api_reference_code) clearErrors('api_reference_code');
                                        }}
                                        aria-invalid={Boolean(errors.api_reference_code)}
                                        className={cn('h-9', errors.api_reference_code && 'border-destructive focus-visible:ring-destructive')}
                                    />
                                )}
                                {errors.api_reference_code && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.api_reference_code}
                                    </p>
                                )}
                                <p className="text-[11px] text-muted-foreground">
                                    {bi_commodities.available
                                        ? 'Padanan di PIHPS Bank Indonesia untuk tren harga & Harga Pagu. Pilih lagi untuk mengosongkan.'
                                        : 'Opsional. Masukkan kode referensi komoditas PIHPS Bank Indonesia (contoh: com_11) untuk menghubungkan acuan harga pasar.'}
                                </p>
                            </div>

                            <div className="flex items-center justify-between p-3.5 rounded-lg border bg-muted/30">
                                <div className="space-y-0.5 pr-3">
                                    <Label htmlFor="is_active" className="text-sm font-medium cursor-pointer">
                                        Status Aktif Komoditas
                                    </Label>
                                    <p className="text-[11px] text-muted-foreground leading-tight">
                                        Komoditas aktif dapat dipilih saat tim purchasing membuat Purchase Order (PO).
                                    </p>
                                </div>
                                <Switch
                                    id="is_active"
                                    checked={data.is_active}
                                    onCheckedChange={(checked) => setData('is_active', checked)}
                                />
                            </div>
                        </div>
                    </section>
                </CardContent>

                {/* Card Footer with Cancel & Save buttons */}
                <CardFooter className="py-3.5 px-5 sm:px-6 border-t bg-muted/20 flex items-center justify-end gap-2.5">
                    <Button variant="outline" asChild className="h-9 cursor-pointer">
                        <Link href="/master/komoditas">Batal</Link>
                    </Button>
                    <LoadingButton
                        type="submit"
                        loading={processing}
                        loadingText={isEdit ? 'Menyimpan Perubahan...' : 'Menambahkan Komoditas...'}
                        className="gap-2 cursor-pointer shadow-sm h-9"
                    >
                        <Save className="size-4" />
                        {isEdit ? 'Simpan Perubahan' : 'Simpan Komoditas'}
                    </LoadingButton>
                </CardFooter>
            </Card>
        </form>
    );
}