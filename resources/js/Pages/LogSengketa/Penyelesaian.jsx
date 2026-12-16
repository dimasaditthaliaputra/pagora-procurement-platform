import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowUpRight,
    FileMinus2,
    FileText,
    Handshake,
    PackageX,
    Receipt,
    Scale,
    Truck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { formatCompactQuantity, formatDate, formatNumber, formatRupiah } from '@/lib/format';
import DashboardLayout from '@/Layouts/DashboardLayout';
import { CurrencyInput } from '@/Components/currency-input';
import { LoadingButton } from '@/Components/loading-button';
import { Alert, AlertDescription, AlertTitle } from '@/Components/ui/alert';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/Components/ui/card';
import { Checkbox } from '@/Components/ui/checkbox';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/Components/ui/select';
import { Textarea } from '@/Components/ui/textarea';
import { SengketaStatusBadge, SengketaTriggerBadge } from '@/Pages/LogSengketa/columns';

const TYPE_ICONS = { reshipment: Truck, return: PackageX, credit_note: FileMinus2 };

const RESOLUTION_NOTES_PLACEHOLDERS = {
    reshipment: 'Contoh: Disepakati pengiriman ulang barang pengganti sesuai standar mutu dalam 2x24 jam.',
    return: 'Contoh: Disepakati pengembalian barang yang ditolak QC kepada Vendor dan tidak ditagihkan.',
    credit_note: 'Contoh: Disepakati potongan tagihan atas selisih kuantitas atau mutu barang yang tidak sesuai.',
    default: 'Jelaskan rincian kesepakatan atau alasan penyelesaian sengketa yang diajukan kepada Vendor...',
};

const invalidClass = (error) => error && 'border-destructive focus-visible:ring-destructive';

function getLocalToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function FieldError({ message }) {
    return message ? <p className="text-xs font-medium text-destructive">{message}</p> : null;
}

/**
 * Settlement form (UC-18 step 4–5, FR-40..42): reshipment, return of QC-rejected goods, or a credit note.
 * The document goes to the Vendor for confirmation.
 */
export default function LogSengketaPenyelesaian({ dispute: rawDispute, form: options }) {
    const dispute = rawDispute?.data ?? rawDispute;
    const po = dispute?.purchase_order;
    const poShowUrl = (dispute?.can?.view_po && po?.uuid)
        ? (po.show_url ?? `/purchase-order/${po.uuid}`)
        : null;
    const disputedItem = dispute?.disputed_item;
    const disputedInvoice = dispute?.disputed_invoice;
    const invoices = options.creditable_invoices ?? [];
    const allRejectedItems = options.returnable_items ?? [];
    const reshipmentItems = options.reshipment_items ?? [];
    const returnable = allRejectedItems.filter((item) => item.remaining_quantity > 0);
    const today = getLocalToday();

    const available = {
        reshipment: options.can_reship,
        return: returnable.length > 0,
        credit_note: invoices.some((invoice) => invoice.remaining_amount > 0),
    };
    const unavailableReason = {
        reshipment: 'Hanya untuk PO berstatus Diterima Sebagian.',
        return: 'Tidak ada barang ditolak QC yang tersisa untuk diretur.',
        credit_note: 'Belum ada tagihan dengan sisa nilai pada PO ini.',
    };

    const { data, setData, post, processing, errors, setError, clearErrors, transform } = useForm({
        resolution_type: '',
        resolution_notes: '',
        document_date: today,
        invoice_uuid: invoices.length === 1 ? invoices[0].uuid : '',
        amount: '',
        rows: returnable.map((item) => ({
            receipt_item_uuid: item.receipt_item_uuid,
            selected: returnable.length === 1,
            quantity: returnable.length === 1 ? String(item.remaining_quantity) : '',
            notes: '',
        })),
    });

    const selectedInvoice = invoices.find((invoice) => invoice.uuid === data.invoice_uuid);
    const updateRow = (index, patch) => {
        setData('rows', data.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
        clearErrors(`rows.${index}.quantity`, 'items');
    };

    const validate = () => {
        const found = {};
        if (!data.resolution_type) found.resolution_type = 'Pilih jenis penyelesaian.';
        if (data.resolution_notes.trim().length < 5) {
            found.resolution_notes = data.resolution_notes.trim() === '' ? 'Alasan atau catatan penyelesaian wajib diisi.' : 'Alasan penyelesaian minimal 5 karakter.';
        }

        if (data.resolution_type === 'credit_note') {
            if (!data.invoice_uuid) found.invoice_uuid = 'Pilih invoice yang dipotong.';
            const amount = Number(data.amount);
            if (!data.amount || amount <= 0) found.amount = 'Nominal potongan tagihan harus lebih dari 0.';
            else if (selectedInvoice && amount > selectedInvoice.remaining_amount) {
                found.amount = `Nominal melebihi sisa nilai tagihan sebesar ${formatRupiah(selectedInvoice.remaining_amount)}.`;
            }
        }

        if (data.resolution_type === 'return') {
            if (data.document_date && data.document_date < today) {
                found.document_date = 'Tanggal retur minimal hari ini atau setelahnya.';
            }
            const chosen = data.rows.filter((row) => row.selected);
            if (chosen.length === 0) found.items = 'Pilih minimal 1 item yang diretur.';
            data.rows.forEach((row, index) => {
                if (!row.selected) return;
                const maxQty = returnable[index].remaining_quantity;
                const minQty = Math.min(1, maxQty);
                const quantity = Number(row.quantity);
                if (!row.quantity || Number.isNaN(quantity) || quantity < minQty) {
                    found[`rows.${index}.quantity`] = `Kuantitas retur minimal ${formatNumber(minQty)} ${returnable[index].unit}.`;
                } else if (quantity > maxQty) {
                    found[`rows.${index}.quantity`] = `Maksimal ${formatNumber(maxQty)} ${returnable[index].unit}.`;
                }
            });
        }

        return found;
    };

    const submit = (event) => {
        event.preventDefault();
        clearErrors();
        const found = validate();
        if (Object.keys(found).length > 0) {
            Object.entries(found).forEach(([field, message]) => setError(field, message));
            notify.validationFailed();
            return;
        }

        transform(({ rows, ...payload }) => ({
            ...payload,
            items:
                payload.resolution_type === 'return'
                    ? rows
                          .filter((row) => row.selected)
                          .map(({ receipt_item_uuid, quantity, notes }) => ({ receipt_item_uuid, quantity, notes: notes || null }))
                    : undefined,
            invoice_uuid: payload.resolution_type === 'credit_note' ? payload.invoice_uuid : undefined,
            amount: payload.resolution_type === 'credit_note' ? payload.amount : undefined,
        }));

        post(`/log-sengketa/${dispute.uuid}/penyelesaian`, {
            preserveScroll: true,
            onError: () => notify.validationFailed(),
        });
    };

    // Server errors on items.N.* refer to the selected rows only, in order.
    const selectedIndexes = data.rows.map((row, index) => (row.selected ? index : null)).filter((index) => index !== null);
    const rowError = (index) =>
        errors[`rows.${index}.quantity`] ??
        errors[`items.${selectedIndexes.indexOf(index)}.quantity`] ??
        errors[`items.${selectedIndexes.indexOf(index)}.receipt_item_uuid`];

    const breadcrumbs = [
        { label: 'Log Sengketa', href: '/log-sengketa' },
        { label: dispute.po_number, href: `/log-sengketa/${dispute.uuid}` },
        { label: 'Ajukan Penyelesaian' },
    ];

    return (
        <DashboardLayout breadcrumbs={breadcrumbs}>
            <Head title={`Penyelesaian Sengketa ${dispute.po_number} - PAGORA`} />

            <div className="flex flex-col gap-5 w-full">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
                            <Handshake className="size-5 text-primary" />
                            Ajukan Penyelesaian Sengketa
                        </h1>
                        <p className="text-sm text-muted-foreground mt-1">
                            Pilih mekanisme penyelesaian sengketa untuk dikirimkan dan dikonfirmasi oleh Vendor.
                        </p>
                    </div>
                    <Button variant="outline" asChild className="h-9 gap-1.5 self-start shrink-0">
                        <Link href={`/log-sengketa/${dispute.uuid}`}>
                            <ArrowLeft className="size-4" />
                            Kembali
                        </Link>
                    </Button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    <form onSubmit={submit} noValidate className="lg:col-span-2 flex flex-col gap-5">
                        {options?.has_awaiting_confirmation && (
                            <Alert className="border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                                <AlertTitle>Menunggu Konfirmasi Vendor</AlertTitle>
                                <AlertDescription className="text-xs">
                                    Pengajuan penyelesaian sebelumnya masih menunggu tanggapan dari Vendor. Pengajuan baru hanya dapat dilakukan setelah Vendor menyetujui atau menolak penyelesaian tersebut.
                                </AlertDescription>
                            </Alert>
                        )}
                        <Card className="shadow-sm">
                    <CardHeader className="border-b">
                        <CardTitle className="text-base font-semibold">
                            Jenis Penyelesaian <span className="text-destructive">*</span>
                        </CardTitle>
                        <CardDescription>Semua jenis penyelesaian wajib dikonfirmasi Vendor.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-5 space-y-2">
                        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-invalid={Boolean(errors.resolution_type)}>
                            {options.resolution_options.map((option) => {
                                const Icon = TYPE_ICONS[option.value];
                                const enabled = available[option.value];
                                const active = data.resolution_type === option.value;

                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        disabled={!enabled || processing}
                                        onClick={() => {
                                            setData((prev) => {
                                                let nextDate = prev.document_date || today;
                                                if (option.value === 'return' && nextDate < today) {
                                                    nextDate = today;
                                                } else if (option.value === 'credit_note' && nextDate > today) {
                                                    nextDate = today;
                                                }
                                                return {
                                                    ...prev,
                                                    resolution_type: option.value,
                                                    document_date: nextDate,
                                                };
                                            });
                                            clearErrors('resolution_type', 'document_date');
                                        }}
                                        className={cn(
                                            'rounded-lg border p-3 text-left space-y-1 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
                                            active ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-muted/50',
                                            errors.resolution_type && 'border-destructive'
                                        )}
                                    >
                                        <span className="flex items-center gap-2 text-sm font-semibold">
                                            <Icon className="size-4 text-primary" />
                                            {option.label}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">
                                            {enabled ? option.description : unavailableReason[option.value]}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        <FieldError message={errors.resolution_type} />
                    </CardContent>
                </Card>

                {data.resolution_type === 'credit_note' && (
                    <Card className="shadow-sm">
                        <CardHeader className="border-b">
                            <CardTitle className="text-base font-semibold">Credit Note</CardTitle>
                            <CardDescription>Mengurangi tagihan setelah dikonfirmasi Vendor.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-5 grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="invoice_uuid" className="gap-1">
                                    Invoice
                                    <span className="text-destructive">*</span>
                                </Label>
                                <Select
                                    value={data.invoice_uuid}
                                    onValueChange={(value) => {
                                        setData('invoice_uuid', value);
                                        clearErrors('invoice_uuid', 'amount');
                                    }}
                                    disabled={processing}
                                >
                                    <SelectTrigger id="invoice_uuid" className={cn('w-full', invalidClass(errors.invoice_uuid))} aria-invalid={Boolean(errors.invoice_uuid)}>
                                        <SelectValue placeholder="Pilih invoice" />
                                    </SelectTrigger>
                                    <SelectContent position="popper">
                                        {invoices.map((invoice) => (
                                            <SelectItem key={invoice.uuid} value={invoice.uuid} disabled={invoice.remaining_amount <= 0}>
                                                {invoice.number} · sisa {formatRupiah(invoice.remaining_amount)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FieldError message={errors.invoice_uuid} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="amount" className="gap-1">
                                    Nominal Potongan
                                    <span className="text-destructive">*</span>
                                </Label>
                                <CurrencyInput
                                    id="amount"
                                    value={data.amount}
                                    disabled={processing}
                                    onValueChange={(value) => {
                                        setData('amount', value);
                                        clearErrors('amount');
                                    }}
                                    aria-invalid={Boolean(errors.amount)}
                                    className={invalidClass(errors.amount)}
                                    placeholder="0"
                                />
                                {selectedInvoice && (
                                    <p className="text-xs text-muted-foreground">
                                        Tagihan {formatRupiah(selectedInvoice.total_amount)} · sudah dipotong {formatRupiah(selectedInvoice.credited_amount)}
                                    </p>
                                )}
                                <FieldError message={errors.amount} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="document_date">Tanggal Credit Note</Label>
                                <Input
                                    id="document_date"
                                    type="date"
                                    max={today}
                                    value={data.document_date}
                                    disabled={processing}
                                    onChange={(e) => {
                                        setData('document_date', e.target.value);
                                        clearErrors('document_date');
                                    }}
                                    aria-invalid={Boolean(errors.document_date)}
                                    className={invalidClass(errors.document_date)}
                                />
                                <FieldError message={errors.document_date} />
                            </div>
                        </CardContent>
                    </Card>
                )}

                {data.resolution_type === 'return' && (
                    <Card className="shadow-sm">
                        <CardHeader className="border-b">
                            <CardTitle className="text-base font-semibold">Item Diretur</CardTitle>
                            <CardDescription>Hanya barang yang ditolak QC; barang diretur tidak ditagihkan.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-5 space-y-3">
                            {returnable.map((item, index) => {
                                const row = data.rows[index];
                                const error = rowError(index);

                                return (
                                    <div key={item.receipt_item_uuid} className={cn('rounded-lg border p-3 space-y-3', row.selected && 'border-primary/40 bg-primary/5')}>
                                        <label className="flex items-start gap-2.5 cursor-pointer">
                                            <Checkbox
                                                checked={row.selected}
                                                disabled={processing}
                                                onCheckedChange={(checked) =>
                                                    updateRow(index, {
                                                        selected: checked === true,
                                                        quantity: checked === true && !row.quantity ? String(item.remaining_quantity) : row.quantity,
                                                    })
                                                }
                                                className="mt-0.5"
                                            />
                                            <span className="text-sm">
                                                <span className="font-semibold">{item.commodity_name}</span>
                                                <span className="block text-xs text-muted-foreground">
                                                    Ditolak {formatNumber(item.rejected_quantity)} {item.unit}
                                                    {item.returned_quantity > 0 && ` · sudah diretur ${formatNumber(item.returned_quantity)} ${item.unit}`}
                                                </span>
                                            </span>
                                        </label>
                                        {row.selected && (
                                            <div className="grid gap-3 sm:grid-cols-2">
                                                <div className="space-y-1.5">
                                                    <Label htmlFor={`row_qty_${index}`} className="gap-1">
                                                        Kuantitas Retur dalam {item.unit}
                                                        <span className="text-destructive">*</span>
                                                    </Label>
                                                    <Input
                                                        id={`row_qty_${index}`}
                                                        type="number"
                                                        inputMode="decimal"
                                                        min={Math.min(1, item.remaining_quantity)}
                                                        max={item.remaining_quantity}
                                                        step="any"
                                                        value={row.quantity}
                                                        disabled={processing}
                                                        onWheel={(e) => e.currentTarget.blur()}
                                                        onKeyDown={(e) => {
                                                            if (['-', '+', 'e', 'E'].includes(e.key)) {
                                                                e.preventDefault();
                                                            }
                                                        }}
                                                        onChange={(e) => {
                                                            const maxQty = item.remaining_quantity;
                                                            const minQty = Math.min(1, maxQty);
                                                            const raw = e.target.value.replace(/-/g, '');
                                                            if (raw === '') {
                                                                updateRow(index, { quantity: '' });
                                                                return;
                                                            }
                                                            const parsed = Number(raw);
                                                            if (Number.isNaN(parsed)) return;
                                                            if (parsed > maxQty) {
                                                                updateRow(index, { quantity: String(maxQty) });
                                                                return;
                                                            }
                                                            if (minQty >= 1 && parsed < 1) {
                                                                updateRow(index, { quantity: '1' });
                                                                return;
                                                            }
                                                            updateRow(index, { quantity: raw });
                                                        }}
                                                        onBlur={() => {
                                                            const maxQty = item.remaining_quantity;
                                                            const minQty = Math.min(1, maxQty);
                                                            const parsed = Number(row.quantity);
                                                            if (!row.quantity || Number.isNaN(parsed) || parsed < minQty) {
                                                                updateRow(index, { quantity: String(minQty) });
                                                            } else if (parsed > maxQty) {
                                                                updateRow(index, { quantity: String(maxQty) });
                                                            }
                                                        }}
                                                        aria-invalid={Boolean(error)}
                                                        className={invalidClass(error)}
                                                    />
                                                    <FieldError message={error} />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label htmlFor={`row_notes_${index}`}>Catatan Item</Label>
                                                    <Input
                                                        id={`row_notes_${index}`}
                                                        value={row.notes}
                                                        disabled={processing}
                                                        onChange={(e) => updateRow(index, { notes: e.target.value })}
                                                        placeholder="Contoh: 3 karung kemasan robek dan isi lembap"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                            <FieldError message={errors.items} />
                            <div className="space-y-2 max-w-xs">
                                <Label htmlFor="document_date">Tanggal Retur</Label>
                                <Input
                                    id="document_date"
                                    type="date"
                                    min={today}
                                    value={data.document_date}
                                    disabled={processing}
                                    onChange={(e) => {
                                        const nextVal = e.target.value;
                                        setData('document_date', nextVal && nextVal < today ? today : nextVal);
                                        clearErrors('document_date');
                                    }}
                                    aria-invalid={Boolean(errors.document_date)}
                                    className={invalidClass(errors.document_date)}
                                />
                                <FieldError message={errors.document_date} />
                            </div>
                        </CardContent>
                    </Card>
                )}

                {data.resolution_type === 'reshipment' && (
                    <Card className="shadow-sm">
                        <CardHeader className="border-b">
                            <CardTitle className="text-base font-semibold">Item Dikirim Ulang</CardTitle>
                            <CardDescription>
                                Item yang ditolak QC untuk dikirim ulang oleh Vendor sesuai kuantitas pesanan PO, lalu
                                diinspeksi ulang oleh QC Gudang.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-5 space-y-4">
                            {reshipmentItems.length > 0 ? (
                                <div className="space-y-3">
                                    {reshipmentItems.map((item) => (
                                        <div
                                            key={item.po_item_uuid}
                                            className="rounded-lg border border-primary/30 bg-primary/5 p-3.5 space-y-2.5"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <div>
                                                    <p className="text-sm font-semibold text-foreground">
                                                        {item.commodity_name}
                                                    </p>
                                                    {item.notes && (
                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                            Catatan QC: {item.notes}
                                                        </p>
                                                    )}
                                                </div>
                                                <Badge variant="brand" className="tabular-nums shrink-0">
                                                    Kirim Ulang {formatNumber(item.ordered_quantity)} {item.unit}
                                                </Badge>
                                            </div>

                                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-md border bg-background/80 p-2.5 text-xs">
                                                <div className="grid gap-0.5">
                                                    <span className="text-muted-foreground">
                                                        Kuantitas Pesanan PO
                                                    </span>
                                                    <span className="font-semibold text-foreground tabular-nums">
                                                        {formatNumber(item.ordered_quantity)} {item.unit}
                                                    </span>
                                                </div>
                                                <div className="grid gap-0.5">
                                                    <span className="text-muted-foreground">
                                                        Fisik Ditolak QC
                                                    </span>
                                                    <span className="font-semibold text-destructive tabular-nums">
                                                        {formatNumber(item.rejected_quantity)} {item.unit}
                                                    </span>
                                                </div>
                                                <div className="grid gap-0.5 col-span-2 sm:col-span-1">
                                                    <span className="text-muted-foreground">
                                                        Selisih atau Susut
                                                    </span>
                                                    <span className="font-medium text-foreground tabular-nums">
                                                        {formatCompactQuantity(item.shortage_quantity)} {item.unit}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    Tidak ada item ditolak QC yang perlu dikirim ulang.
                                </p>
                            )}

                            <Alert className="bg-muted/30">
                                <Truck className="size-4" />
                                <AlertDescription className="text-xs leading-relaxed">
                                    Setelah Vendor menyetujui, Vendor melaporkan pengiriman ulang lewat menu Pengiriman.
                                    PO kembali Dalam Pengiriman dan item diinspeksi ulang oleh QC Gudang.
                                </AlertDescription>
                            </Alert>
                        </CardContent>
                    </Card>
                )}

                <Card className="shadow-sm flex-1 flex flex-col">
                    <CardContent className="p-5 space-y-2 flex-1">
                        <Label htmlFor="resolution_notes" className="gap-1">
                            Alasan atau Catatan Penyelesaian
                            <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                            id="resolution_notes"
                            rows={4}
                            maxLength={600}
                            value={data.resolution_notes}
                            disabled={processing}
                            onChange={(e) => {
                                setData('resolution_notes', e.target.value.slice(0, 600));
                                clearErrors('resolution_notes');
                            }}
                            placeholder={
                                RESOLUTION_NOTES_PLACEHOLDERS[data.resolution_type] ??
                                RESOLUTION_NOTES_PLACEHOLDERS.default
                            }
                            aria-invalid={Boolean(errors.resolution_notes)}
                            className={invalidClass(errors.resolution_notes)}
                        />
                        <FieldError message={errors.resolution_notes} />
                    </CardContent>
                    <CardFooter className="border-t p-5 flex justify-end gap-2">
                        <Button variant="outline" asChild disabled={processing}>
                            <Link href={`/log-sengketa/${dispute.uuid}`}>Batal</Link>
                        </Button>
                        <LoadingButton
                            type="submit"
                            loading={processing}
                            loadingText="Mengirim..."
                            disabled={Boolean(options?.has_awaiting_confirmation)}
                            className="cursor-pointer"
                        >
                            Kirim ke Vendor
                        </LoadingButton>
                    </CardFooter>
                </Card>
                    </form>

                    {/* Panel Samping: Ringkasan Sengketa */}
                    <aside className="lg:col-span-1 flex flex-col gap-5">
                        <Card className="shadow-sm flex-1 flex flex-col">
                            <CardHeader className="pb-3 border-b">
                                <div className="flex items-center justify-between gap-2">
                                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                                        <Scale className="size-4 text-primary shrink-0" />
                                        Ringkasan Sengketa
                                    </CardTitle>
                                    <SengketaStatusBadge
                                        status={dispute.status}
                                        label={dispute.status_label}
                                    />
                                </div>
                            </CardHeader>
                            <CardContent className="p-5 space-y-4 text-sm">
                                {poShowUrl ? (
                                    <Link
                                        href={poShowUrl}
                                        className="group block rounded-lg border bg-muted/20 p-3 space-y-1.5 transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 group-hover:text-primary transition-colors">
                                                <FileText className="size-3.5" />
                                                Nomor PO
                                            </span>
                                            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary">
                                                Buka PO
                                                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-mono font-bold text-foreground group-hover:text-primary transition-colors">
                                                {dispute.po_number}
                                            </span>
                                            {dispute.po_status_label && (
                                                <Badge variant="sky">{dispute.po_status_label}</Badge>
                                            )}
                                        </div>
                                    </Link>
                                ) : (
                                    <div className="grid gap-0.5">
                                        <span className="text-xs text-muted-foreground">Nomor PO</span>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-mono font-bold text-foreground">
                                                {dispute.po_number}
                                            </span>
                                            {dispute.po_status_label && (
                                                <Badge variant="sky">{dispute.po_status_label}</Badge>
                                            )}
                                        </div>
                                    </div>
                                )}

                                <div className="grid gap-0.5">
                                    <span className="text-xs text-muted-foreground">Vendor</span>
                                    <span className="font-medium text-foreground">{dispute.vendor_name}</span>
                                    {dispute.vendor_email && (
                                        <span className="text-xs text-muted-foreground">{dispute.vendor_email}</span>
                                    )}
                                </div>

                                <div className="grid gap-1.5">
                                    <span className="text-xs text-muted-foreground">Kategori Sengketa</span>
                                    <div>
                                        <SengketaTriggerBadge
                                            triggerType={dispute.trigger_type}
                                            label={dispute.trigger_type_label}
                                        />
                                    </div>
                                </div>

                                {dispute.reason && (
                                    <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                                        <span className="text-xs font-medium text-muted-foreground block">
                                            Alasan Pembukaan Sengketa
                                        </span>
                                        <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
                                            {dispute.reason}
                                        </p>
                                    </div>
                                )}

                                {disputedInvoice && (
                                    <div className="pt-3 border-t space-y-1.5">
                                        <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                            <Receipt className="size-3.5" />
                                            Tagihan Terkait
                                        </span>
                                        <div className="rounded-lg border bg-muted/20 p-3 space-y-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-mono font-semibold text-foreground">
                                                    {disputedInvoice.vendor_invoice_number}
                                                </span>
                                                <span className="text-xs font-semibold tabular-nums text-foreground">
                                                    {formatRupiah(disputedInvoice.total_amount)}
                                                </span>
                                            </div>
                                            {disputedInvoice.invoice_date && (
                                                <p className="text-[11px] text-muted-foreground">
                                                    Tanggal {formatDate(disputedInvoice.invoice_date)} ·{' '}
                                                    {disputedInvoice.matching_status_label}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}

                                <div className="pt-3 border-t space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                            <PackageX className="size-3.5 text-destructive" />
                                            Item Ditolak QC · {allRejectedItems.length} item
                                        </span>
                                    </div>

                                    {allRejectedItems.length > 0 ? (
                                        <ul className="space-y-2">
                                            {allRejectedItems.map((rejectedItem) => (
                                                <li
                                                    key={rejectedItem.receipt_item_uuid}
                                                    className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 space-y-1"
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <span className="text-xs font-semibold text-foreground">
                                                            {rejectedItem.commodity_name}
                                                        </span>
                                                        <span className="text-xs font-semibold text-destructive tabular-nums shrink-0">
                                                            {formatNumber(rejectedItem.rejected_quantity)}{' '}
                                                            {rejectedItem.unit}
                                                        </span>
                                                    </div>
                                                    {rejectedItem.returned_quantity > 0 && (
                                                        <p className="text-[11px] text-muted-foreground tabular-nums">
                                                            Sudah diretur {formatNumber(rejectedItem.returned_quantity)}{' '}
                                                            {rejectedItem.unit} · sisa{' '}
                                                            {formatNumber(rejectedItem.remaining_quantity)}{' '}
                                                            {rejectedItem.unit}
                                                        </p>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="text-xs text-muted-foreground">
                                            Tidak ada item yang ditolak pada pemeriksaan QC.
                                        </p>
                                    )}

                                    {disputedItem?.qc_inspection?.notes && (
                                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                                            <strong className="text-foreground font-medium">Catatan QC:</strong>{' '}
                                            {disputedItem.qc_inspection.notes}
                                        </p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </aside>
                </div>
            </div>
        </DashboardLayout>
    );
}
