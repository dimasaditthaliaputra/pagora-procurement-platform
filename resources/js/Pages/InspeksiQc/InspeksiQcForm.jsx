import { useMemo, useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Building2,
    Calendar,
    Camera,
    CheckCircle2,
    ClipboardCheck,
    Info,
    PackageCheck,
    PackageX,
    RefreshCw,
    Scale,
    ShieldAlert,
    Truck,
    XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { formatDate, formatNumber, formatRupiah } from '@/lib/format';
import { Combobox } from '@/Components/combobox';
import { MultiFileDropzone } from '@/Components/file-dropzone';
import { LoadingButton } from '@/Components/loading-button';
import { Alert, AlertDescription, AlertTitle } from '@/Components/ui/alert';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/Components/ui/alert-dialog';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';

const PHOTO_ACCEPT = {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/webp': ['.webp'],
};

const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MB (PRD BR-10, RULES §7 & §8.7)
const MAX_PHOTOS_PER_ITEM = 5;

const DEFAULT_TRIGGER_OPTIONS = [
    {
        value: 'goods_mismatch',
        label: 'Kerusakan Fisik',
        description:
            'Kemasan pecah/basah, kondisi fisik barang rusak/cacat, jenis barang keliru, atau bobot fisik menyusut melebihi batas toleransi.',
    },
    {
        value: 'qc_rejected',
        label: 'Mutu Ditolak',
        description:
            'Spesifikasi mutu atau kualitas bahan baku (kadar air, ukuran, kesegaran, grade) tidak memenuhi standar penerimaan QC Gudang.',
    },
];

function buildInitialItems(order) {
    if (!order || !Array.isArray(order.items)) {
        return [];
    }

    return order.items.map((poItem) => ({
        po_item_uuid: poItem.uuid,
        status: '',
        trigger_type: '',
        received_quantity: '',
        notes: '',
        photos: [],
    }));
}

export function InspeksiQcForm({
    purchaseOrderOptions = [],
    initialPoUuid = null,
    damageMode = false,
    triggerOptions = [],
}) {
    const resolvedTriggerOptions =
        Array.isArray(triggerOptions) && triggerOptions.length > 0
            ? triggerOptions
            : DEFAULT_TRIGGER_OPTIONS;

    const initialOrder = useMemo(
        () => purchaseOrderOptions.find((po) => po.uuid === initialPoUuid) ?? null,
        [purchaseOrderOptions, initialPoUuid]
    );

    const [confirmOpen, setConfirmOpen] = useState(false);

    const { data, setData, post, processing, progress, errors, setError, clearErrors } = useForm({
        purchase_order_uuid: initialOrder?.uuid ?? '',
        matched_plate_number: initialOrder?.shipment?.vehicle_plate_number ?? '',
        notes: '',
        items: buildInitialItems(initialOrder),
    });

    const comboboxOptions = useMemo(
        () =>
            purchaseOrderOptions.map((po) => ({
                value: po.uuid,
                label: `${po.po_number} - ${po.vendor_name}${
                    po.shipment?.vehicle_plate_number ? ` (${po.shipment.vehicle_plate_number})` : ''
                }`,
            })),
        [purchaseOrderOptions]
    );

    const selectedPo = useMemo(
        () => purchaseOrderOptions.find((po) => po.uuid === data.purchase_order_uuid) ?? null,
        [purchaseOrderOptions, data.purchase_order_uuid]
    );

    const handleSelectOrder = (uuid) => {
        const matchedOrder = purchaseOrderOptions.find((po) => po.uuid === uuid) ?? null;
        setData((prev) => ({
            ...prev,
            purchase_order_uuid: uuid,
            matched_plate_number: matchedOrder?.shipment?.vehicle_plate_number ?? '',
            items: buildInitialItems(matchedOrder),
        }));
        clearErrors();
    };

    const updateItem = (index, updater) => {
        setData(
            'items',
            data.items.map((item, idx) => (idx === index ? updater(item) : item))
        );
    };

    const handleSelectItemStatus = (index, statusValue, orderedQty, preferredTrigger = '') => {
        updateItem(index, (prev) => {
            let nextQty = prev.received_quantity;
            if (statusValue === 'accepted' && (nextQty === '' || Number(nextQty) <= 0)) {
                nextQty = String(orderedQty);
            } else if (statusValue === 'rejected' && nextQty === '') {
                nextQty = '0';
            }

            let nextTrigger = prev.trigger_type;
            if (statusValue === 'accepted') {
                nextTrigger = '';
            } else if (statusValue === 'rejected') {
                if (preferredTrigger) {
                    nextTrigger = preferredTrigger;
                } else if (!nextTrigger) {
                    nextTrigger = damageMode ? 'goods_mismatch' : 'goods_mismatch';
                }
            }

            return {
                ...prev,
                status: statusValue,
                trigger_type: nextTrigger,
                received_quantity: nextQty,
            };
        });

        clearErrors(
            `items.${index}.status`,
            `items.${index}.trigger_type`,
            `items.${index}.received_quantity`,
            `items.${index}.notes`,
            `items.${index}.photos`,
            'items'
        );
    };

    const handleSelectTriggerType = (index, triggerValue) => {
        updateItem(index, (prev) => ({
            ...prev,
            trigger_type: triggerValue,
        }));
        clearErrors(`items.${index}.trigger_type`);
    };

    const handleReceivedQuantityChange = (index, value) => {
        updateItem(index, (prev) => ({
            ...prev,
            received_quantity: value,
        }));
        clearErrors(`items.${index}.received_quantity`);
    };

    const handleItemNotesChange = (index, value) => {
        updateItem(index, (prev) => ({
            ...prev,
            notes: value,
        }));
        clearErrors(`items.${index}.notes`);
    };

    const handlePhotosChange = (index, nextFiles) => {
        updateItem(index, (prev) => ({
            ...prev,
            photos: Array.isArray(nextFiles) ? nextFiles.slice(0, MAX_PHOTOS_PER_ITEM) : [],
        }));
        clearErrors(`items.${index}.photos`);
        for (let i = 0; i < MAX_PHOTOS_PER_ITEM; i += 1) {
            clearErrors(`items.${index}.photos.${i}`);
        }
    };

    const getItemPhotoErrorsMap = (index) => {
        const map = {};
        Object.keys(errors).forEach((key) => {
            const prefix = `items.${index}.photos.`;
            if (key.startsWith(prefix)) {
                const idx = Number(key.slice(prefix.length));
                if (!Number.isNaN(idx)) {
                    map[idx] = errors[key];
                }
            }
        });
        return map;
    };

    const getItemPhotoError = (index) => {
        if (errors[`items.${index}.photos`]) {
            return errors[`items.${index}.photos`];
        }

        return undefined;
    };

    const validateClientSide = () => {
        const nextErrors = {};

        if (!data.purchase_order_uuid) {
            nextErrors.purchase_order_uuid =
                'Pesanan yang berstatus Tiba di Tujuan wajib dipilih.';
        }

        const plate = (data.matched_plate_number || '').trim();
        if (
            plate !== '' &&
            (plate.length < 3 || plate.length > 20 || !/^[A-Za-z0-9\s-]+$/.test(plate))
        ) {
            nextErrors.matched_plate_number =
                'Nomor plat armada harus 3-20 karakter (huruf, angka, spasi, atau tanda hubung).';
        }

        if (!selectedPo || data.items.length === 0) {
            if (!nextErrors.purchase_order_uuid) {
                nextErrors.items = 'Pilih pesanan terlebih dahulu untuk memuat daftar barang.';
            }
        } else {
            selectedPo.items.forEach((poItem, index) => {
                const row = data.items[index];
                if (!row || !row.status) {
                    nextErrors[`items.${index}.status`] =
                        'Pilih opsi status pemeriksaan barang (Disetujui atau Ditolak).';
                    return;
                }

                const rawQty = String(row.received_quantity ?? '').trim();
                const parsedQty = Number(rawQty);

                if (
                    rawQty === '' ||
                    Number.isNaN(parsedQty) ||
                    parsedQty < 0 ||
                    parsedQty > poItem.quantity
                ) {
                    nextErrors[`items.${index}.received_quantity`] =
                        `Kuantitas diterima harus di antara 0 dan ${poItem.quantity} ${poItem.unit}.`;
                } else if (row.status === 'accepted' && parsedQty <= 0) {
                    nextErrors[`items.${index}.received_quantity`] =
                        'Kuantitas diterima wajib lebih dari 0 untuk item yang disetujui.';
                }

                if (row.status === 'rejected') {
                    if (!row.trigger_type) {
                        nextErrors[`items.${index}.trigger_type`] =
                            'Pilih kategori kerusakan / kendala barang.';
                    }

                    if (!(row.notes || '').trim()) {
                        nextErrors[`items.${index}.notes`] =
                            'Catatan kerusakan / ketidaksesuaian wajib diisi pada kolom item yang ditolak.';
                    }

                    if (!Array.isArray(row.photos) || row.photos.length < 1) {
                        nextErrors[`items.${index}.photos`] =
                            'Unggah minimal 1 foto bukti kerusakan untuk item yang ditolak.';
                    } else if (row.photos.length > MAX_PHOTOS_PER_ITEM) {
                        nextErrors[`items.${index}.photos`] =
                            `Maksimal ${MAX_PHOTOS_PER_ITEM} foto bukti kerusakan per item.`;
                    }
                }
            });
        }

        const errorKeys = Object.keys(nextErrors);
        if (errorKeys.length > 0) {
            clearErrors();
            errorKeys.forEach((field) => setError(field, nextErrors[field]));
            notify.validationFailed();
            return false;
        }

        return true;
    };

    const handleOpenConfirm = (e) => {
        e.preventDefault();
        if (!validateClientSide()) {
            return;
        }
        setConfirmOpen(true);
    };

    const handleConfirmSubmit = () => {
        post('/inspeksi-qc', {
            forceFormData: true,
            onError: () => {
                setConfirmOpen(false);
                notify.validationFailed();
            },
        });
    };

    const summaryCounts = useMemo(() => {
        let accepted = 0;
        let rejected = 0;
        data.items.forEach((item) => {
            if (item.status === 'accepted') accepted += 1;
            if (item.status === 'rejected') rejected += 1;
        });
        return { accepted, rejected, hasRejection: rejected > 0 };
    }, [data.items]);

    const normalizePlate = (val) => (val || '').trim().replace(/\s+/g, ' ').toUpperCase();
    const enteredPlate = normalizePlate(data.matched_plate_number);
    const vendorReportedPlate = selectedPo?.shipment?.vehicle_plate_number ?? '';
    const normalizedVendorPlate = normalizePlate(vendorReportedPlate);
    const isPlateMatched =
        enteredPlate !== '' &&
        normalizedVendorPlate !== '' &&
        enteredPlate === normalizedVendorPlate;
    const isPlateMismatch =
        enteredPlate !== '' &&
        normalizedVendorPlate !== '' &&
        enteredPlate !== normalizedVendorPlate;

    const submitButtonLabel = summaryCounts.hasRejection
        ? 'Simpan Form Penolakan'
        : 'Simpan Form Persetujuan';

    return (
        <>
            <form onSubmit={handleOpenConfirm} noValidate className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    <div className="lg:col-span-2 space-y-6">
                        {/* Langkah 1: Pilih Pesanan Tiba di Tujuan & Pencocokan Armada */}
                        <Card className="shadow-sm">
                            <CardHeader>
                                <CardTitle className="text-base font-semibold flex items-center gap-2">
                                    <Truck className="size-4 text-primary" />
                                    Pilih Pesanan &amp; Pencocokan Armada
                                </CardTitle>
                                <CardDescription>
                                    Pilih pesanan berstatus Tiba di Tujuan untuk memuat rincian
                                    barang dan mencocokkan plat nomor kendaraan di gudang.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <div className="space-y-2">
                                    <Label htmlFor="purchase_order_uuid">
                                        Pesanan Tiba di Tujuan{' '}
                                        <span className="text-destructive">*</span>
                                    </Label>
                                    <Combobox
                                        options={comboboxOptions}
                                        value={data.purchase_order_uuid}
                                        onChange={handleSelectOrder}
                                        placeholder={
                                            comboboxOptions.length > 0
                                                ? 'Pilih pesanan berstatus Tiba di Tujuan...'
                                                : 'Tidak ada pesanan berstatus Tiba di Tujuan saat ini'
                                        }
                                        searchPlaceholder="Cari nomor PO, vendor, atau plat armada..."
                                        emptyMessage="Pesanan Tiba di Tujuan tidak ditemukan."
                                        disabled={processing || comboboxOptions.length === 0}
                                        error={errors.purchase_order_uuid}
                                        className="min-h-10"
                                    />
                                    {errors.purchase_order_uuid && (
                                        <p className="text-sm text-destructive">
                                            {errors.purchase_order_uuid}
                                        </p>
                                    )}
                                </div>

                                {selectedPo && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                                        <div className="space-y-2">
                                            <Label htmlFor="matched_plate_number">
                                                Nomor Plat Armada Dicocokkan di Gudang
                                            </Label>
                                            <Input
                                                id="matched_plate_number"
                                                type="text"
                                                placeholder="Contoh: B 9124 TKA"
                                                value={data.matched_plate_number}
                                                disabled={processing}
                                                onChange={(e) => {
                                                    setData(
                                                        'matched_plate_number',
                                                        e.target.value.toUpperCase()
                                                    );
                                                    clearErrors('matched_plate_number');
                                                }}
                                                aria-invalid={Boolean(errors.matched_plate_number)}
                                                className={cn(
                                                    'min-h-10',
                                                    errors.matched_plate_number &&
                                                        'border-destructive focus-visible:ring-destructive'
                                                )}
                                            />
                                            {errors.matched_plate_number ? (
                                                <p className="text-sm text-destructive">
                                                    {errors.matched_plate_number}
                                                </p>
                                            ) : isPlateMatched ? (
                                                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                                                    <CheckCircle2 className="size-3.5 shrink-0" />
                                                    <span>
                                                        Cocok dengan plat laporan vendor:{' '}
                                                        <strong className="font-semibold uppercase">
                                                            {vendorReportedPlate}
                                                        </strong>
                                                    </span>
                                                </p>
                                            ) : isPlateMismatch ? (
                                                <p className="text-xs font-medium text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                                                    <AlertTriangle className="size-3.5 shrink-0" />
                                                    <span>
                                                        Berbeda dari laporan vendor:{' '}
                                                        <strong className="font-semibold uppercase">
                                                            {vendorReportedPlate}
                                                        </strong>
                                                    </span>
                                                </p>
                                            ) : (
                                                <p className="text-xs text-muted-foreground">
                                                    Dilaporkan vendor:{' '}
                                                    <strong className="font-semibold text-foreground uppercase">
                                                        {vendorReportedPlate || '-'}
                                                    </strong>
                                                </p>
                                            )}
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="notes">
                                                Catatan Umum Penerimaan (Opsional)
                                            </Label>
                                            <Input
                                                id="notes"
                                                type="text"
                                                placeholder="Contoh: Segel boks utuh, suhu ruang armada terjaga"
                                                value={data.notes}
                                                disabled={processing}
                                                onChange={(e) => {
                                                    setData('notes', e.target.value);
                                                    clearErrors('notes');
                                                }}
                                                aria-invalid={Boolean(errors.notes)}
                                                className={cn(
                                                    'min-h-10',
                                                    errors.notes &&
                                                        'border-destructive focus-visible:ring-destructive'
                                                )}
                                            />
                                            {errors.notes && (
                                                <p className="text-sm text-destructive">
                                                    {errors.notes}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Item yang Sudah Diterima pada Pengiriman Sebelumnya (Pengiriman Ulang) */}
                        {selectedPo &&
                            Array.isArray(selectedPo.already_accepted_items) &&
                            selectedPo.already_accepted_items.length > 0 && (
                                <Alert>
                                    <Info className="size-4" />
                                    <AlertTitle>Pengiriman Ulang (Reshipment)</AlertTitle>
                                    <AlertDescription>
                                        Sebanyak {selectedPo.already_accepted_items.length} item
                                        pada PO ini telah disetujui pada inspeksi sebelumnya. Form
                                        di bawah ini hanya menampilkan item yang belum disetujui dan
                                        sedang dikirim ulang oleh vendor.
                                    </AlertDescription>
                                </Alert>
                            )}

                        {/* Langkah 2: Form Pengecekan Fisik & Laporan Kerusakan per Item */}
                        {selectedPo ? (
                            <Card className="shadow-sm">
                                <CardHeader className="border-b">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                        <div>
                                            <CardTitle className="text-base font-semibold flex items-center gap-2">
                                                <ClipboardCheck className="size-4 text-primary" />
                                                Form Pengecekan &amp; Laporan Kerusakan per Item (
                                                {selectedPo.po_number})
                                            </CardTitle>
                                            <CardDescription className="mt-0.5">
                                                Periksa kualitas dan kuantitas fisik setiap item.
                                                Pilih opsi <strong>Disetujui</strong> jika barang
                                                sesuai, atau <strong>Ditolak</strong> untuk mencatat
                                                rincian kerusakan maupun ketidaksesuaian mutu.
                                            </CardDescription>
                                        </div>
                                        <Badge
                                            variant="outline"
                                            className="w-fit shrink-0 whitespace-nowrap"
                                        >
                                            {selectedPo.items.length} Item Diperiksa
                                        </Badge>
                                    </div>
                                    {errors.items && (
                                        <p className="text-sm text-destructive pt-1">
                                            {errors.items}
                                        </p>
                                    )}
                                </CardHeader>

                                <CardContent className="p-4 sm:p-6 space-y-5">
                                    {selectedPo.items.map((poItem, index) => {
                                        const row = data.items[index] ?? {
                                            po_item_uuid: poItem.uuid,
                                            status: '',
                                            trigger_type: '',
                                            received_quantity: '',
                                            notes: '',
                                            photos: [],
                                        };
                                        const isAccepted = row.status === 'accepted';
                                        const isRejected = row.status === 'rejected';
                                        const statusError = errors[`items.${index}.status`];
                                        const triggerError = errors[`items.${index}.trigger_type`];
                                        const qtyError = errors[`items.${index}.received_quantity`];
                                        const notesError = errors[`items.${index}.notes`];
                                        const photoError = getItemPhotoError(index);

                                        const rawQty = String(row.received_quantity ?? '').trim();
                                        const parsedQty = rawQty !== '' ? Number(rawQty) : null;
                                        const orderedQty = Number(poItem.quantity || 0);
                                        const tolerancePct = Number(
                                            poItem.shrinkage_tolerance ?? 0
                                        );
                                        const shortageQty =
                                            parsedQty !== null &&
                                            !Number.isNaN(parsedQty) &&
                                            parsedQty >= 0 &&
                                            parsedQty <= orderedQty
                                                ? Math.max(0, orderedQty - parsedQty)
                                                : 0;
                                        const shrinkagePct =
                                            orderedQty > 0 && shortageQty > 0
                                                ? Math.round(
                                                      (shortageQty / orderedQty) * 100 * 100
                                                  ) / 100
                                                : 0;
                                        const exceedsTolerance =
                                            parsedQty !== null &&
                                            !Number.isNaN(parsedQty) &&
                                            shrinkagePct > tolerancePct;

                                        return (
                                            <div
                                                key={poItem.uuid}
                                                id={`inspect-item-${poItem.uuid}`}
                                                className={cn(
                                                    'scroll-mt-6 rounded-xl border p-4 sm:p-5 space-y-4 transition-colors',
                                                    isAccepted &&
                                                        'border-emerald-500/40 bg-emerald-500/[0.03]',
                                                    isRejected &&
                                                        'border-destructive/50 bg-destructive/[0.03]',
                                                    !isAccepted &&
                                                        !isRejected &&
                                                        (statusError
                                                            ? 'border-destructive bg-destructive/5'
                                                            : 'border-border bg-card')
                                                )}
                                            >
                                                {/* Header Info Item + Batas Toleransi Susut (BR-23) */}
                                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                                    <div>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="inline-flex size-6 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">
                                                                {index + 1}
                                                            </span>
                                                            <h3 className="text-base font-semibold text-foreground">
                                                                {poItem.commodity_name}
                                                            </h3>
                                                            <Badge
                                                                variant="outline"
                                                                className="gap-1 text-[11px] font-normal"
                                                            >
                                                                <Scale className="size-3 text-muted-foreground" />
                                                                Toleransi Susut:{' '}
                                                                {formatNumber(tolerancePct)}% (Min.{' '}
                                                                {formatNumber(
                                                                    poItem.min_acceptable_quantity ??
                                                                        orderedQty
                                                                )}{' '}
                                                                {poItem.unit})
                                                            </Badge>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground mt-1">
                                                            Harga Satuan PO:{' '}
                                                            <span className="font-medium text-foreground tabular-nums">
                                                                {formatRupiah(poItem.unit_price)}
                                                            </span>{' '}
                                                            / {poItem.unit} · Subtotal:{' '}
                                                            <span className="font-medium text-foreground tabular-nums">
                                                                {formatRupiah(poItem.subtotal)}
                                                            </span>
                                                        </p>
                                                    </div>

                                                    <div className="rounded-lg border bg-muted/40 px-3 py-1.5 text-left sm:text-right shrink-0">
                                                        <span className="block text-[11px] text-muted-foreground">
                                                            Kuantitas Pesanan
                                                        </span>
                                                        <span className="text-sm font-bold text-foreground tabular-nums">
                                                            {formatNumber(poItem.quantity)}{' '}
                                                            {poItem.unit}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Keputusan: Barang Sesuai? -> Disetujui vs Ditolak */}
                                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pt-1">
                                                    <div className="md:col-span-6 space-y-2">
                                                        <Label>
                                                            Status Pemeriksaan Barang{' '}
                                                            <span className="text-destructive">*</span>
                                                        </Label>
                                                        <div
                                                            role="group"
                                                            aria-label={`Opsi status pemeriksaan ${poItem.commodity_name}`}
                                                            aria-invalid={Boolean(statusError)}
                                                            className="grid grid-cols-2 gap-3"
                                                        >
                                                            <Button
                                                                type="button"
                                                                variant={
                                                                    isAccepted
                                                                        ? 'default'
                                                                        : 'outline'
                                                                }
                                                                aria-pressed={isAccepted}
                                                                disabled={processing}
                                                                onClick={() =>
                                                                    handleSelectItemStatus(
                                                                        index,
                                                                        'accepted',
                                                                        poItem.quantity
                                                                    )
                                                                }
                                                                className={cn(
                                                                    'w-full min-h-11 gap-2 font-semibold cursor-pointer',
                                                                    isAccepted
                                                                        ? 'bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-600 shadow-2xs'
                                                                        : 'hover:border-emerald-500/45 hover:bg-emerald-500/5 hover:text-emerald-700 dark:hover:text-emerald-400',
                                                                    statusError &&
                                                                        !row.status &&
                                                                        'border-destructive'
                                                                )}
                                                            >
                                                                <CheckCircle2 className="size-4 shrink-0" />
                                                                Disetujui
                                                            </Button>

                                                            <Button
                                                                type="button"
                                                                variant={
                                                                    isRejected
                                                                        ? 'default'
                                                                        : 'outline'
                                                                }
                                                                aria-pressed={isRejected}
                                                                disabled={processing}
                                                                onClick={() =>
                                                                    handleSelectItemStatus(
                                                                        index,
                                                                        'rejected',
                                                                        poItem.quantity,
                                                                        'goods_mismatch'
                                                                    )
                                                                }
                                                                className={cn(
                                                                    'w-full min-h-11 gap-2 font-semibold cursor-pointer',
                                                                    isRejected
                                                                        ? 'bg-destructive text-white hover:bg-destructive/90 border-destructive shadow-2xs'
                                                                        : 'hover:border-destructive/45 hover:bg-destructive/5 hover:text-destructive',
                                                                    statusError &&
                                                                        !row.status &&
                                                                        'border-destructive'
                                                                )}
                                                            >
                                                                <XCircle className="size-4 shrink-0" />
                                                                Ditolak
                                                            </Button>
                                                        </div>
                                                        {statusError && (
                                                            <p className="text-sm text-destructive">
                                                                {statusError}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="md:col-span-6 space-y-2">
                                                        <Label
                                                            htmlFor={`received_qty_${poItem.uuid}`}
                                                        >
                                                            Kuantitas Fisik Diterima ({poItem.unit}){' '}
                                                            <span className="text-destructive">*</span>
                                                        </Label>
                                                        <Input
                                                            id={`received_qty_${poItem.uuid}`}
                                                            type="number"
                                                            step="0.001"
                                                            inputMode="decimal"
                                                            placeholder={`Maks. ${poItem.quantity}`}
                                                            value={row.received_quantity}
                                                            disabled={processing}
                                                            onChange={(e) =>
                                                                handleReceivedQuantityChange(
                                                                    index,
                                                                    e.target.value
                                                                )
                                                            }
                                                            aria-invalid={Boolean(qtyError)}
                                                            className={cn(
                                                                'min-h-11 tabular-nums',
                                                                qtyError &&
                                                                    'border-destructive focus-visible:ring-destructive'
                                                            )}
                                                        />
                                                        {qtyError ? (
                                                            <p className="text-sm text-destructive">
                                                                {qtyError}
                                                            </p>
                                                        ) : (
                                                            shortageQty > 0 && (
                                                                <p
                                                                    className={cn(
                                                                        'text-xs tabular-nums',
                                                                        exceedsTolerance
                                                                            ? 'text-destructive font-medium'
                                                                            : 'text-muted-foreground'
                                                                    )}
                                                                >
                                                                    Selisih fisik:{' '}
                                                                    {formatNumber(shortageQty)}{' '}
                                                                    {poItem.unit} (Susut{' '}
                                                                    {formatNumber(shrinkagePct)}%)
                                                                </p>
                                                            )
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Peringatan Otomatis bila Penyusutan Melebihi Toleransi Susut Komoditas */}
                                                {exceedsTolerance && !isRejected && (
                                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                                                        <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                                                            <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                                                            <span>
                                                                Penyusutan fisik sebesar{' '}
                                                                <strong>
                                                                    {formatNumber(shrinkagePct)}%
                                                                </strong>{' '}
                                                                melebihi batas toleransi komoditas (
                                                                <strong>
                                                                    {formatNumber(tolerancePct)}%
                                                                </strong>
                                                                ). Disarankan untuk melaporkan
                                                                ketidaksesuaian/kerusakan barang.
                                                            </span>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="destructive"
                                                            disabled={processing}
                                                            onClick={() =>
                                                                handleSelectItemStatus(
                                                                    index,
                                                                    'rejected',
                                                                    poItem.quantity,
                                                                    'goods_mismatch'
                                                                )
                                                            }
                                                            className="shrink-0 cursor-pointer gap-1.5"
                                                        >
                                                            <XCircle className="size-3.5" />
                                                            Pilih Ditolak
                                                        </Button>
                                                    </div>
                                                )}

                                                {/* Form Laporan Kerusakan Barang («extend» UC-15) saat Opsi "Ditolak" Dipilih */}
                                                {isRejected && (
                                                    <div className="rounded-xl border border-destructive/30 bg-background p-4 space-y-4">
                                                        <div className="flex items-start gap-2 text-xs text-destructive">
                                                            <ShieldAlert className="size-4 shrink-0 mt-0.5" />
                                                            <span>
                                                                <strong>
                                                                    Form Laporan Kerusakan &amp;
                                                                    Ketidaksesuaian Barang:
                                                                </strong>{' '}
                                                                Pilih kategori kendala, isi rincian
                                                                kerusakan, dan unggah minimal 1 foto
                                                                bukti (maks. 5 MB/foto). Rekaman ini
                                                                bersifat <strong>immutable</strong>{' '}
                                                                dan otomatis membuka{' '}
                                                                <strong>Log Sengketa</strong>.
                                                            </span>
                                                        </div>

                                                        {/* Pilihan Kategori Kerusakan / Kendala Barang (PRD §9.3) */}
                                                        <div className="space-y-2">
                                                            <Label>
                                                                Kategori Kerusakan / Kendala Barang{' '}
                                                                <span className="text-destructive">*</span>
                                                            </Label>
                                                            <div
                                                                role="radiogroup"
                                                                aria-label={`Kategori kerusakan ${poItem.commodity_name}`}
                                                                aria-invalid={Boolean(triggerError)}
                                                                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                                                            >
                                                                {resolvedTriggerOptions.map(
                                                                    (opt) => {
                                                                        const active =
                                                                            row.trigger_type ===
                                                                            opt.value;
                                                                        const isDamageOpt =
                                                                            opt.value ===
                                                                            'goods_mismatch';

                                                                        return (
                                                                            <button
                                                                                key={opt.value}
                                                                                type="button"
                                                                                role="radio"
                                                                                aria-checked={
                                                                                    active
                                                                                }
                                                                                disabled={
                                                                                    processing
                                                                                }
                                                                                onClick={() =>
                                                                                    handleSelectTriggerType(
                                                                                        index,
                                                                                        opt.value
                                                                                    )
                                                                                }
                                                                                className={cn(
                                                                                    'flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors cursor-pointer',
                                                                                    active
                                                                                        ? 'border-destructive bg-destructive/5 ring-1 ring-destructive'
                                                                                        : triggerError
                                                                                          ? 'border-destructive hover:bg-muted/40'
                                                                                          : 'border-border hover:bg-muted/40'
                                                                                )}
                                                                            >
                                                                                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-foreground">
                                                                                    {isDamageOpt ? (
                                                                                        <PackageX className="size-4 text-destructive shrink-0" />
                                                                                    ) : (
                                                                                        <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                                                                    )}
                                                                                    {opt.label}
                                                                                </span>
                                                                                {opt.description && (
                                                                                    <span className="text-[11px] leading-relaxed text-muted-foreground">
                                                                                        {
                                                                                            opt.description
                                                                                        }
                                                                                    </span>
                                                                                )}
                                                                            </button>
                                                                        );
                                                                    }
                                                                )}
                                                            </div>
                                                            {triggerError && (
                                                                <p className="text-sm text-destructive">
                                                                    {triggerError}
                                                                </p>
                                                            )}
                                                        </div>

                                                        {/* Catatan Kerusakan / Ketidaksesuaian */}
                                                        <div className="space-y-2">
                                                            <Label
                                                                htmlFor={`item_notes_${poItem.uuid}`}
                                                            >
                                                                Catatan Kerusakan / Ketidaksesuaian
                                                                Inspeksi{' '}
                                                                <span className="text-destructive">*</span>
                                                            </Label>
                                                            <Textarea
                                                                id={`item_notes_${poItem.uuid}`}
                                                                rows={3}
                                                                maxLength={600}
                                                                placeholder="Jelaskan rincian kerusakan fisik atau ketidaksesuaian mutu (misal: 12 karung robek terkena air hujan, barang membusuk, bobot susut melebihi batas)..."
                                                                value={row.notes}
                                                                disabled={processing}
                                                                onChange={(e) =>
                                                                    handleItemNotesChange(
                                                                        index,
                                                                        e.target.value.slice(0, 600)
                                                                    )
                                                                }
                                                                aria-invalid={Boolean(notesError)}
                                                                className={cn(
                                                                    notesError &&
                                                                        'border-destructive focus-visible:ring-destructive'
                                                                )}
                                                            />
                                                            {notesError && (
                                                                <p className="text-sm text-destructive">
                                                                    {notesError}
                                                                </p>
                                                            )}
                                                        </div>

                                                        {/* Unggah Foto Bukti Kerusakan */}
                                                        <div className="space-y-3">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <Label className="flex items-center gap-1.5">
                                                                    <Camera className="size-4 text-muted-foreground" />
                                                                    <span>
                                                                        Foto Bukti Kerusakan / Ketidaksesuaian{' '}
                                                                        <span className="text-destructive">*</span>
                                                                    </span>
                                                                </Label>
                                                                <span className="text-xs text-muted-foreground">
                                                                    {row.photos.length}/
                                                                    {MAX_PHOTOS_PER_ITEM} Foto
                                                                </span>
                                                            </div>

                                                            <MultiFileDropzone
                                                                value={row.photos}
                                                                accept={PHOTO_ACCEPT}
                                                                maxSize={MAX_PHOTO_SIZE}
                                                                maxFiles={MAX_PHOTOS_PER_ITEM}
                                                                disabled={processing}
                                                                uploading={processing}
                                                                progress={
                                                                    progress?.percentage ?? null
                                                                }
                                                                label={
                                                                    row.photos.length === 0
                                                                        ? 'Unggah Foto Bukti Kerusakan Barang'
                                                                        : 'Tambah Foto Bukti Lainnya (Opsional)'
                                                                }
                                                                description="Format JPG, JPEG, PNG, atau WEBP (Maksimal 5 MB per foto)"
                                                                error={photoError}
                                                                itemErrors={getItemPhotoErrorsMap(
                                                                    index
                                                                )}
                                                                onChange={(nextFiles) =>
                                                                    handlePhotosChange(
                                                                        index,
                                                                        nextFiles
                                                                    )
                                                                }
                                                                onError={(msg) => {
                                                                    setError(
                                                                        `items.${index}.photos`,
                                                                        msg
                                                                    );
                                                                    notify.validationFailed();
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </CardContent>
                            </Card>
                        ) : (
                            <Card className="border-dashed shadow-2xs">
                                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                                    <PackageCheck className="size-10 text-muted-foreground/50 mb-3" />
                                    <p className="text-sm font-semibold text-foreground">
                                        Belum Ada Pesanan yang Dipilih
                                    </p>
                                    <p className="text-xs text-muted-foreground max-w-md mt-1">
                                        Pilih pesanan berstatus Tiba di Tujuan pada kotak pilihan di
                                        atas untuk memuat daftar barang yang perlu diinspeksi atau
                                        dilaporkan kerusakannya.
                                    </p>
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {/* Panel Samping Sticky: Rincian Pesanan, Progres Item, & Aksi Simpan */}
                    <div className="lg:col-span-1 lg:sticky lg:top-6 lg:self-start space-y-4">
                        <Card className="shadow-sm overflow-hidden">
                            <CardHeader className="pb-3 border-b">
                                <CardTitle className="text-sm font-semibold">
                                    Rincian Pesanan yang Dipilih
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-5 space-y-4 text-sm">
                                {selectedPo ? (
                                    <>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-mono font-bold text-base text-foreground">
                                                {selectedPo.po_number}
                                            </span>
                                            <Badge variant="green">Tiba di Tujuan</Badge>
                                        </div>

                                        {selectedPo.shipment?.is_reshipment && (
                                            <Badge variant="warning" className="gap-1">
                                                <RefreshCw className="size-3" />
                                                Pengiriman Ulang Sengketa
                                            </Badge>
                                        )}

                                        <div className="space-y-3 pt-2 border-t text-xs">
                                            <div>
                                                <span className="text-muted-foreground block">
                                                    Vendor Pengirim
                                                </span>
                                                <span className="font-medium text-foreground inline-flex items-center gap-1.5 mt-0.5">
                                                    <Building2 className="size-3.5 text-muted-foreground" />
                                                    {selectedPo.vendor_name}
                                                </span>
                                            </div>

                                            {selectedPo.shipment && (
                                                <>
                                                    <div>
                                                        <span className="text-muted-foreground block">
                                                            Jalur &amp; Armada Pengiriman
                                                        </span>
                                                        <span className="font-medium text-foreground block mt-0.5">
                                                            {selectedPo.shipment.route} -{' '}
                                                            {selectedPo.shipment.carrier_name}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground block">
                                                            Nomor Plat Dilaporkan Vendor
                                                        </span>
                                                        <span className="font-medium text-foreground block mt-0.5 uppercase">
                                                            {
                                                                selectedPo.shipment
                                                                    .vehicle_plate_number
                                                            }
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground block">
                                                            Perkiraan Tiba
                                                        </span>
                                                        <span className="font-medium text-foreground inline-flex items-center gap-1.5 mt-0.5 tabular-nums">
                                                            <Calendar className="size-3.5 text-muted-foreground" />
                                                            {formatDate(
                                                                selectedPo.shipment
                                                                    .estimated_arrival_date
                                                            )}
                                                        </span>
                                                    </div>
                                                </>
                                            )}

                                            {selectedPo.notes && (
                                                <div className="pt-2 border-t">
                                                    <span className="text-muted-foreground block">
                                                        Catatan Purchase Order
                                                    </span>
                                                    <p className="mt-0.5 text-foreground leading-relaxed">
                                                        {selectedPo.notes}
                                                    </p>
                                                </div>
                                            )}

                                            <div className="pt-3 border-t space-y-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-muted-foreground font-medium">
                                                        Progres Pemeriksaan Item
                                                    </span>
                                                    <span className="font-semibold text-foreground tabular-nums">
                                                        {summaryCounts.accepted + summaryCounts.rejected}/
                                                        {selectedPo.items.length}
                                                    </span>
                                                </div>
                                                <ul className="space-y-1.5">
                                                    {selectedPo.items.map((poItem, index) => {
                                                        const row = data.items[index];
                                                        const status = row?.status ?? '';
                                                        return (
                                                            <li key={poItem.uuid}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        document
                                                                            .getElementById(
                                                                                `inspect-item-${poItem.uuid}`
                                                                            )
                                                                            ?.scrollIntoView({
                                                                                behavior: 'smooth',
                                                                                block: 'start',
                                                                            })
                                                                    }
                                                                    className="w-full flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left hover:bg-muted/50 transition-colors cursor-pointer"
                                                                >
                                                                    <div className="min-w-0 flex items-center gap-2">
                                                                        <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                                                                            {index + 1}
                                                                        </span>
                                                                        <div className="min-w-0">
                                                                            <p className="truncate font-medium text-foreground">
                                                                                {poItem.commodity_name}
                                                                            </p>
                                                                            <p className="text-[11px] text-muted-foreground tabular-nums">
                                                                                Pesanan: {formatNumber(poItem.quantity)}{' '}
                                                                                {poItem.unit}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                    <span
                                                                        className={cn(
                                                                            'shrink-0 text-[11px] font-semibold',
                                                                            status === 'accepted' &&
                                                                                'text-emerald-600 dark:text-emerald-400',
                                                                            status === 'rejected' &&
                                                                                'text-destructive',
                                                                            status === '' &&
                                                                                'text-muted-foreground font-normal'
                                                                        )}
                                                                    >
                                                                        {status === 'accepted'
                                                                            ? 'Disetujui'
                                                                            : status === 'rejected'
                                                                              ? 'Ditolak'
                                                                              : 'Belum'}
                                                                    </span>
                                                                </button>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            </div>

                                            <div className="pt-2 border-t flex items-center justify-between">
                                                <span className="text-muted-foreground">
                                                    Ringkasan Pilihan
                                                </span>
                                                <span className="font-semibold text-foreground tabular-nums">
                                                    {summaryCounts.accepted} Disetujui ·{' '}
                                                    {summaryCounts.rejected} Ditolak
                                                </span>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        Rincian vendor, jalur logistik, plat nomor armada, dan
                                        progres pemeriksaan komoditas akan tampil setelah Anda memilih
                                        pesanan.
                                    </p>
                                )}
                            </CardContent>
                            <CardFooter className="flex flex-col gap-2 border-t bg-muted/20 p-4">
                                <LoadingButton
                                    type="submit"
                                    variant={summaryCounts.hasRejection ? 'destructive' : 'default'}
                                    loading={processing}
                                    loadingText="Menyimpan Hasil Inspeksi..."
                                    disabled={comboboxOptions.length === 0 || !selectedPo}
                                    className="w-full min-h-10 gap-2 cursor-pointer"
                                >
                                    {summaryCounts.hasRejection ? (
                                        <AlertTriangle className="size-4" />
                                    ) : (
                                        <CheckCircle2 className="size-4" />
                                    )}
                                    {submitButtonLabel}
                                </LoadingButton>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={processing}
                                    asChild
                                    className="w-full min-h-9"
                                >
                                    <Link href="/inspeksi-qc">Batal</Link>
                                </Button>
                            </CardFooter>
                        </Card>
                    </div>
                </div>
            </form>

            {/* Dialog Konfirmasi Aksi Kritikal (PRD NFR-14) */}
            <AlertDialog
                open={confirmOpen}
                onOpenChange={(val) => {
                    if (!processing) setConfirmOpen(val);
                }}
            >
                <AlertDialogContent size="lg">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-start gap-2.5 leading-snug">
                            {summaryCounts.hasRejection ? (
                                <>
                                    <AlertTriangle className="size-5 shrink-0 mt-0.5 text-destructive" />
                                    <span>
                                        Konfirmasi Simpan Laporan Kerusakan &amp; Penolakan Barang
                                    </span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 className="size-5 shrink-0 mt-0.5 text-emerald-600" />
                                    <span>Konfirmasi Simpan Form Persetujuan Barang</span>
                                </>
                            )}
                        </AlertDialogTitle>
                        <AlertDialogDescription asChild>
                            <div className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                                {summaryCounts.hasRejection ? (
                                    <>
                                        <p>
                                            Anda akan menyimpan hasil inspeksi untuk{' '}
                                            <strong className="font-mono text-foreground">
                                                {selectedPo?.po_number}
                                            </strong>{' '}
                                            dengan rincian{' '}
                                            <strong className="text-foreground">
                                                {summaryCounts.accepted} item disetujui
                                            </strong>{' '}
                                            dan{' '}
                                            <strong className="text-destructive">
                                                {summaryCounts.rejected} item dilaporkan rusak /
                                                ditolak
                                            </strong>
                                            .
                                        </p>
                                        <p>
                                            Laporan kerusakan beserta foto bukti bersifat{' '}
                                            <strong className="text-foreground">
                                                permanen
                                            </strong>
                                            , otomatis membuka sengketa &amp;{' '}
                                            <strong className="text-foreground">
                                                Log Sengketa
                                            </strong>
                                            , dan mengubah status pesanan menjadi{' '}
                                            <strong className="text-foreground">
                                                Diterima Sebagian
                                            </strong>
                                            .
                                        </p>
                                    </>
                                ) : (
                                    <p>
                                        Seluruh{' '}
                                        <strong className="text-foreground">
                                            {summaryCounts.accepted} item
                                        </strong>{' '}
                                        pada{' '}
                                        <strong className="font-mono text-foreground">
                                            {selectedPo?.po_number}
                                        </strong>{' '}
                                        dinyatakan sesuai. Hasil inspeksi akan disimpan secara
                                        permanen dan status Purchase Order diperbarui menjadi{' '}
                                        <strong className="text-foreground">Diterima Lengkap</strong>
                                        .
                                    </p>
                                )}
                            </div>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={processing} className="cursor-pointer">
                            Batal
                        </AlertDialogCancel>
                        <LoadingButton
                            type="button"
                            variant={summaryCounts.hasRejection ? 'destructive' : 'default'}
                            loading={processing}
                            loadingText="Menyimpan..."
                            onClick={handleConfirmSubmit}
                            className="cursor-pointer"
                        >
                            Simpan
                        </LoadingButton>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

export default InspeksiQcForm;
