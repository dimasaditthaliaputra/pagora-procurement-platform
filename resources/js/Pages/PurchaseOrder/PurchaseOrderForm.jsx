import { useMemo, useRef, useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    Mail,
    MapPin,
    Phone,
    Plus,
    Save,
    Send,
    Trash2,
    TrendingUp,
    UserRound,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { formatRupiah } from '@/lib/format';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { CurrencyInput } from '@/Components/currency-input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { Combobox } from '@/Components/combobox';
import { LoadingButton } from '@/Components/loading-button';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/Components/ui/alert-dialog';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';
import {
    evaluateBudgetVariance,
    evaluateUnitPriceVariance,
    itemSubtotal,
    roundRupiah,
    totalPagu,
    totalPo,
} from '@/Pages/PurchaseOrder/constants';

const emptyItem = () => ({
    key: crypto.randomUUID(),
    uuid: null,
    komoditas_uuid: '',
    jumlah_pesanan: '',
    harga_satuan_po: '',
});

const invalidClass = (error) => error && 'border-destructive focus-visible:ring-destructive';

const VARIANCE_ICONS = {
    safe: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
};

function FieldError({ id, message }) {
    return message ? <p id={id} className="text-xs font-medium text-destructive">{message}</p> : null;
}

export function PurchaseOrderForm({ initialData = null, vendorOptions = [], komoditasOptions = [] }) {
    const isEdit = Boolean(initialData);
    const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
    const [submitMode, setSubmitMode] = useState('draft');
    const submitModeRef = useRef('draft');

    const todayIso = useMemo(() => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }, []);

    const normalizedKomoditasOptions = useMemo(
        () =>
            komoditasOptions.map((option) => ({
                ...option,
                harga_pagu:
                    option.harga_pagu !== null && option.harga_pagu !== undefined
                        ? roundRupiah(option.harga_pagu)
                        : null,
            })),
        [komoditasOptions]
    );

    const { data, setData, post, put, transform, processing, errors, setError, clearErrors } = useForm({
        vendor_uuid: initialData?.vendor?.uuid ?? '',
        tanggal_po: initialData?.tanggal_po ?? todayIso,
        catatan: initialData?.catatan ?? '',
        items: initialData?.items?.map((i) => ({
            key: i.uuid || crypto.randomUUID(),
            uuid: i.uuid,
            komoditas_uuid: i.komoditas_uuid,
            jumlah_pesanan: String(i.jumlah_pesanan),
            harga_satuan_po:
                i.harga_satuan_po !== null && i.harga_satuan_po !== undefined
                    ? String(roundRupiah(i.harga_satuan_po))
                    : '',
        })) ?? [emptyItem()],
    });

    const selectedVendor = useMemo(
        () => vendorOptions.find((v) => v.value === data.vendor_uuid) ?? null,
        [vendorOptions, data.vendor_uuid]
    );
    const hasVendorSummary = Boolean(
        selectedVendor
            && (selectedVendor.pic_name
                || selectedVendor.phone
                || selectedVendor.contact_email
                || selectedVendor.location
                || selectedVendor.is_pkp !== undefined)
    );

    const itemsWithKomoditas = data.items.map((row) => {
        const k = normalizedKomoditasOptions.find((o) => o.value === row.komoditas_uuid);
        return { ...row, satuan: k?.satuan, harga_pagu: k?.harga_pagu ?? null };
    });
    const total = totalPo(itemsWithKomoditas);
    const pagu = totalPagu(itemsWithKomoditas);
    const selectedItems = itemsWithKomoditas.filter((row) => Boolean(row.komoditas_uuid));
    const itemsWithPagu = selectedItems.filter((row) => row.harga_pagu !== null && row.harga_pagu !== undefined);
    const comparableTotal = totalPo(itemsWithPagu);
    const missingPaguCount = selectedItems.length - itemsWithPagu.length;
    const budgetVariance = evaluateBudgetVariance(comparableTotal, pagu);
    const isPastDraftDate = isEdit && Boolean(data.tanggal_po) && data.tanggal_po < todayIso;

    const updateItem = (index, field, value) => {
        let resetPrice = false;
        setData('items', data.items.map((row, i) => {
            if (i !== index) return row;
            const updated = { ...row, [field]: value };
            // Reset and overwrite unit price whenever the row's commodity changes so stale values never linger.
            if (field === 'komoditas_uuid') {
                const k = normalizedKomoditasOptions.find((o) => o.value === value);
                updated.harga_satuan_po = k?.harga_pagu ? String(roundRupiah(k.harga_pagu)) : '';
                resetPrice = true;
            }
            return updated;
        }));
        clearErrors(`items.${index}.${field}`, 'items');
        if (resetPrice) {
            clearErrors(`items.${index}.harga_satuan_po`);
        }
    };

    const addItem = () => {
        setData('items', [...data.items, emptyItem()]);
        clearErrors('items');
    };

    const removeItem = (index) => {
        setData('items', data.items.filter((_, i) => i !== index));
        clearErrors(`items.${index}.komoditas_uuid`, `items.${index}.jumlah_pesanan`, `items.${index}.harga_satuan_po`);
    };

    const validate = () => {
        const found = {};
        if (!data.vendor_uuid) found.vendor_uuid = 'Vendor wajib dipilih.';
        if (!data.tanggal_po) {
            found.tanggal_po = 'Tanggal PO wajib diisi.';
        } else if (data.tanggal_po < todayIso) {
            found.tanggal_po = 'Tanggal PO minimal hari ini atau setelahnya.';
        }
        if (!data.items || data.items.length === 0) found.items = 'Tambahkan minimal satu komoditas.';

        const seen = new Set();
        data.items.forEach((row, i) => {
            if (!row.komoditas_uuid) {
                found[`items.${i}.komoditas_uuid`] = 'Komoditas wajib dipilih.';
            } else if (seen.has(row.komoditas_uuid)) {
                found[`items.${i}.komoditas_uuid`] = 'Komoditas sudah ada di baris lain.';
            }
            seen.add(row.komoditas_uuid);

            if (!(Number(row.jumlah_pesanan) > 0)) found[`items.${i}.jumlah_pesanan`] = 'Kuantitas harus lebih dari 0.';
            if (!(roundRupiah(row.harga_satuan_po) > 0)) found[`items.${i}.harga_satuan_po`] = 'Harga harus lebih dari 0.';
        });

        return found;
    };

    const submitForm = (mode) => {
        submitModeRef.current = mode;
        setSubmitMode(mode);

        transform((formData) => ({
            ...formData,
            ajukan: submitModeRef.current === 'confirm',
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmSubmitOpen(false);
            },
            onError: () => {
                setConfirmSubmitOpen(false);
                notify.validationFailed();
            },
        };

        if (isEdit) {
            put(`/purchase-order/${initialData.uuid}`, options);
        } else {
            post('/purchase-order', options);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        const found = validate();
        if (Object.keys(found).length > 0) {
            setError(found);
            notify.validationFailed();
            return;
        }

        submitForm('draft');
    };

    const handleRequestConfirmSubmit = () => {
        const found = validate();
        if (Object.keys(found).length > 0) {
            setError(found);
            notify.validationFailed();
            return;
        }

        setConfirmSubmitOpen(true);
    };

    return (
        <>
            <form noValidate onSubmit={handleSubmit} className="w-full space-y-4">
                <Card className="w-full shadow-sm">
                    <CardHeader className="py-3.5 px-5 border-b">
                        <CardTitle className="text-base font-semibold">Informasi Pesanan</CardTitle>
                        <CardDescription className="text-xs">
                            Pilih vendor yang sudah bekerja sama dan tanggal pesanan.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2 grid gap-1.5">
                            <Label htmlFor="vendor_uuid" className={cn('text-sm', errors.vendor_uuid && 'text-destructive')}>
                                Vendor Mitra <span className="text-destructive">*</span>
                            </Label>
                            <div id="vendor_uuid" tabIndex={-1}>
                                <Combobox
                                    options={vendorOptions}
                                    value={data.vendor_uuid}
                                    onChange={(val) => { setData('vendor_uuid', val); clearErrors('vendor_uuid'); }}
                                    placeholder="Pilih vendor rekanan"
                                    searchPlaceholder="Cari vendor rekanan..."
                                    emptyMessage={vendorOptions.length === 0 ? "Belum ada vendor mitra yang disepakati." : "Vendor tidak ditemukan."}
                                    error={errors.vendor_uuid}
                                    disabled={processing}
                                    className="h-9"
                                />
                            </div>
                            {hasVendorSummary && (
                                <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1.5">
                                    {selectedVendor.pic_name && (
                                        <span className="inline-flex items-center gap-1.5 text-foreground font-medium">
                                            <UserRound className="size-3.5 text-muted-foreground" />
                                            PIC: {selectedVendor.pic_name}
                                        </span>
                                    )}
                                    {selectedVendor.phone && (
                                        <span className="inline-flex items-center gap-1.5">
                                            <Phone className="size-3.5" />
                                            {selectedVendor.phone}
                                        </span>
                                    )}
                                    {selectedVendor.contact_email && (
                                        <span className="inline-flex items-center gap-1.5">
                                            <Mail className="size-3.5" />
                                            {selectedVendor.contact_email}
                                        </span>
                                    )}
                                    {selectedVendor.location && (
                                        <span className="inline-flex items-center gap-1.5">
                                            <MapPin className="size-3.5" />
                                            {selectedVendor.location}
                                        </span>
                                    )}
                                    {selectedVendor.is_pkp !== undefined && (
                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-normal">
                                            {selectedVendor.is_pkp ? 'PKP' : 'Non-PKP'}
                                        </Badge>
                                    )}
                                </div>
                            )}
                            <FieldError message={errors.vendor_uuid} />
                        </div>
                        <div className="grid gap-1.5 content-start">
                            <Label htmlFor="tanggal_po" className={cn('text-sm', errors.tanggal_po && 'text-destructive')}>
                                Tanggal PO <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="tanggal_po"
                                type="date"
                                min={todayIso}
                                value={data.tanggal_po}
                                onChange={(e) => { setData('tanggal_po', e.target.value); clearErrors('tanggal_po'); }}
                                aria-invalid={Boolean(errors.tanggal_po)}
                                disabled={processing}
                                className={cn('h-9', invalidClass(errors.tanggal_po))}
                            />
                            {isPastDraftDate && !errors.tanggal_po && (
                                <p className="text-xs text-amber-600 dark:text-amber-400">
                                    Tanggal PO draf ini sudah lewat. Ubah ke hari ini atau tanggal mendatang sebelum menyimpan.
                                </p>
                            )}
                            <FieldError message={errors.tanggal_po} />
                        </div>
                        <div className="md:col-span-3 grid gap-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <Label htmlFor="catatan" className="text-sm">Catatan</Label>
                                <span className="text-[11px] tabular-nums text-muted-foreground">
                                    {(data.catatan ?? '').length}/600
                                </span>
                            </div>
                            <Textarea
                                id="catatan"
                                rows={2}
                                maxLength={600}
                                placeholder="Catatan untuk vendor (opsional)"
                                value={data.catatan}
                                onChange={(e) => setData('catatan', e.target.value.slice(0, 600))}
                                disabled={processing}
                            />
                        </div>
                    </CardContent>
                </Card>

                <Card className="w-full shadow-sm">
                    <CardHeader className="py-3.5 px-5 border-b flex flex-row items-center justify-between gap-4 space-y-0">
                        <div>
                            <CardTitle className="text-base font-semibold">Rincian Komoditas</CardTitle>
                            <CardDescription className="text-xs mt-1">
                                Harga Pagu adalah acuan referensi anggaran internal perusahaan Anda (tidak dikirim ke vendor).
                            </CardDescription>
                        </div>
                        <Button type="button" variant="outline" size="sm" onClick={addItem} disabled={processing} className="gap-1.5 h-8 shrink-0 cursor-pointer">
                            <Plus className="size-3.5" />
                            Tambah Baris
                        </Button>
                    </CardHeader>

                    <CardContent className="p-5 space-y-3">
                        {errors.items && (
                            <p className="text-xs font-medium text-destructive">{errors.items}</p>
                        )}

                        {itemsWithKomoditas.map((row, index) => {
                            const err = (field) => errors[`items.${index}.${field}`];
                            const subtotal = itemSubtotal(row);
                            const variance = evaluateUnitPriceVariance(row.harga_satuan_po, row.harga_pagu);
                            const VarianceIcon = variance ? VARIANCE_ICONS[variance.level] : null;
                            const usedInOtherRows = new Set(
                                data.items
                                    .filter((_, rowIndex) => rowIndex !== index)
                                    .map((other) => other.komoditas_uuid)
                                    .filter(Boolean)
                            );
                            const rowKomoditasOptions = normalizedKomoditasOptions.map((option) => {
                                const isDisabled = usedInOtherRows.has(option.value);
                                return {
                                    ...option,
                                    disabled: isDisabled,
                                    disabledHint: isDisabled ? 'Sudah dipilih' : undefined,
                                };
                            });

                            return (
                                <div key={row.key} className="rounded-lg border p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                                    <div className="md:col-span-4 grid gap-1.5">
                                        <Label className={cn('text-xs', err('komoditas_uuid') && 'text-destructive')}>
                                            Komoditas <span className="text-destructive">*</span>
                                        </Label>
                                        <div id={`items_${index}_komoditas_uuid`} tabIndex={-1}>
                                            <Combobox
                                                options={rowKomoditasOptions}
                                                value={row.komoditas_uuid}
                                                onChange={(val) => updateItem(index, 'komoditas_uuid', val)}
                                                placeholder="Pilih komoditas"
                                                searchPlaceholder="Cari komoditas..."
                                                emptyMessage="Komoditas tidak ditemukan."
                                                error={err('komoditas_uuid')}
                                                disabled={processing}
                                                className="h-9"
                                            />
                                        </div>
                                        {row.harga_pagu ? (
                                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                                                <TrendingUp className="size-3 shrink-0" />
                                                Harga Pagu Acuan: <strong className="text-foreground">{formatRupiah(row.harga_pagu)}</strong> per {row.satuan}
                                            </p>
                                        ) : row.komoditas_uuid ? (
                                            <p className="text-xs text-muted-foreground">
                                                Belum ada acuan Harga Pagu untuk komoditas ini.
                                            </p>
                                        ) : null}
                                        <FieldError message={err('komoditas_uuid')} />
                                    </div>

                                    <div className="md:col-span-2 grid gap-1.5">
                                        <Label htmlFor={`items_${index}_jumlah_pesanan`} className={cn('text-xs', err('jumlah_pesanan') && 'text-destructive')}>
                                            Kuantitas {row.satuan && `(${row.satuan})`} <span className="text-destructive">*</span>
                                        </Label>
                                        <Input
                                            id={`items_${index}_jumlah_pesanan`}
                                            type="number"
                                            inputMode="decimal"
                                            min="0"
                                            value={row.jumlah_pesanan}
                                            onChange={(e) => updateItem(index, 'jumlah_pesanan', e.target.value)}
                                            aria-invalid={Boolean(err('jumlah_pesanan'))}
                                            disabled={processing}
                                            className={cn('h-9 tabular-nums', invalidClass(err('jumlah_pesanan')))}
                                        />
                                        <FieldError message={err('jumlah_pesanan')} />
                                    </div>

                                    <div className="md:col-span-3 grid gap-1.5">
                                        <Label htmlFor={`items_${index}_harga_satuan_po`} className={cn('text-xs', err('harga_satuan_po') && 'text-destructive')}>
                                            Estimasi Harga Satuan <span className="text-destructive">*</span>
                                        </Label>
                                        <CurrencyInput
                                            id={`items_${index}_harga_satuan_po`}
                                            maxDecimals={0}
                                            value={row.harga_satuan_po}
                                            onValueChange={(value) => updateItem(index, 'harga_satuan_po', value)}
                                            aria-invalid={Boolean(err('harga_satuan_po'))}
                                            disabled={processing}
                                            className={cn(
                                                'h-9 tabular-nums',
                                                err('harga_satuan_po')
                                                    ? invalidClass(err('harga_satuan_po'))
                                                    : variance?.inputClass
                                            )}
                                        />
                                        {variance && !err('harga_satuan_po') && VarianceIcon && (
                                            <p className={cn('text-xs flex items-start gap-1 leading-snug', variance.textClass)}>
                                                <VarianceIcon className="size-3.5 shrink-0 mt-0.5" />
                                                <span>{variance.caption}</span>
                                            </p>
                                        )}
                                        <FieldError message={err('harga_satuan_po')} />
                                    </div>

                                    <div className="md:col-span-2 grid gap-1.5">
                                        <span className="text-xs font-medium">Subtotal</span>
                                        <span className="h-9 flex items-center text-sm font-semibold tabular-nums">{formatRupiah(subtotal)}</span>
                                    </div>

                                    <div className="md:col-span-1 flex md:justify-end md:pt-6">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => removeItem(index)}
                                            disabled={processing || data.items.length === 1}
                                            className="size-9 text-muted-foreground hover:text-destructive cursor-pointer"
                                            aria-label="Hapus baris"
                                        >
                                            <Trash2 className="size-4" />
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}

                        <div className="flex flex-col items-end gap-1.5 pt-3 border-t">
                            <div className="flex items-center justify-end gap-6 text-sm">
                                <span className="text-muted-foreground">Total Harga Pagu</span>
                                <span className="tabular-nums w-44 text-right">{pagu > 0 ? formatRupiah(pagu) : 'Belum tersedia'}</span>
                            </div>
                            {pagu > 0 && missingPaguCount > 0 && (
                                <p className="text-xs text-muted-foreground">
                                    Acuan untuk {itemsWithPagu.length} dari {selectedItems.length} komoditas terpilih
                                </p>
                            )}
                            <div className="flex items-center justify-end gap-6">
                                <span className="text-sm font-medium">Total Purchase Order</span>
                                <span className="text-lg font-bold tabular-nums w-44 text-right">
                                    {formatRupiah(total)}
                                </span>
                            </div>
                            {budgetVariance && (
                                <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1 text-sm pt-1.5 border-t border-dashed">
                                    <span className="text-muted-foreground font-medium">Selisih Anggaran</span>
                                    <span className={cn('font-semibold tabular-nums text-right', budgetVariance.textClass)}>
                                        {budgetVariance.label}
                                    </span>
                                </div>
                            )}
                        </div>
                    </CardContent>

                    <CardFooter className="py-3 px-5 border-t bg-muted/20 flex flex-wrap justify-end gap-2">
                        <Button type="button" variant="ghost" asChild disabled={processing} className="h-9">
                            <Link href={isEdit ? `/purchase-order/${initialData.uuid}` : '/purchase-order'}>Batal</Link>
                        </Button>
                        <LoadingButton
                            type="submit"
                            variant="outline"
                            loading={processing && submitMode === 'draft'}
                            loadingText="Menyimpan..."
                            disabled={processing}
                            className="gap-2 cursor-pointer h-9"
                        >
                            <Save className="size-4" />
                            {isEdit ? 'Simpan Perubahan' : 'Simpan Draf'}
                        </LoadingButton>
                        <LoadingButton
                            type="button"
                            onClick={handleRequestConfirmSubmit}
                            loading={processing && submitMode === 'confirm'}
                            loadingText="Mengajukan..."
                            disabled={processing}
                            className="gap-2 cursor-pointer shadow-sm h-9"
                        >
                            <Send className="size-4" />
                            Simpan &amp; Ajukan
                        </LoadingButton>
                    </CardFooter>
                </Card>
            </form>

            <AlertDialog open={confirmSubmitOpen} onOpenChange={(open) => !processing && setConfirmSubmitOpen(open)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Send className="size-5 text-primary" />
                            Simpan dan Ajukan Purchase Order?
                        </AlertDialogTitle>
                        <AlertDialogDescription asChild>
                            <div className="space-y-2.5 text-sm">
                                <p>
                                    Purchase Order untuk{' '}
                                    <strong className="text-foreground">{selectedVendor?.label ?? 'Vendor'}</strong> senilai{' '}
                                    <strong className="text-foreground">{formatRupiah(total)}</strong> akan disimpan dan
                                    langsung diajukan ke vendor.
                                </p>
                                <p>
                                    Status PO akan berubah menjadi <strong className="text-foreground">Negosiasi</strong>{' '}
                                    sehingga rincian item tidak dapat diubah lagi sebagai draf.
                                </p>
                            </div>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={processing}>Batal</AlertDialogCancel>
                        <LoadingButton
                            loading={processing && submitMode === 'confirm'}
                            loadingText="Mengajukan..."
                            onClick={() => submitForm('confirm')}
                        >
                            Ya, Simpan &amp; Ajukan
                        </LoadingButton>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
