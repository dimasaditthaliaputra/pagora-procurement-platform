import { useEffect, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { formatNumber, formatRupiah } from '@/lib/format';
import {
    evaluateUnitPriceVariance,
    formatPercentId,
    roundRupiah,
} from '@/Pages/PurchaseOrder/constants';
import { Button } from '@/Components/ui/button';
import { CurrencyInput } from '@/Components/currency-input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { LoadingButton } from '@/Components/loading-button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/Components/ui/alert-dialog';

const itemUrl = (purchaseOrderUuid, item, action) => `/purchase-order/${purchaseOrderUuid}/negosiasi/item/${item.uuid}/${action}`;

const VARIANCE_ICONS = {
    safe: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
};

// Errors not tied to a form field (e.g. the item changed meanwhile) are shown as a toast.
function reportErrors(errors, fields) {
    const generic = Object.entries(errors).find(([key]) => !fields.includes(key));
    if (generic) {
        notify.error(generic[1]);
    } else {
        notify.validationFailed();
    }
}

function roundRecommendation(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 0;
    if (num < 100) return Math.round(num);
    return Math.round(num / 100) * 100;
}

function suggestionsFor(item, isTenant) {
    if (!isTenant) {
        const proposed = roundRupiah(item.proposed_price);
        const vendorOffer = roundRupiah(item.vendor_offer_price);

        if (!(proposed > 0)) return [];

        const list = [
            { label: 'Ajuan Pembeli', value: proposed },
            { label: 'Ajuan +3%', value: roundRecommendation(proposed * 1.03) },
            { label: 'Ajuan +5%', value: roundRecommendation(proposed * 1.05) },
            vendorOffer > 0 && vendorOffer !== proposed && {
                label: 'Titik Tengah',
                value: roundRecommendation((proposed + vendorOffer) / 2),
            },
        ];

        return list.filter((option) => option && option.value > 0);
    }

    const estimate = roundRupiah(item.estimated_unit_price);
    const pagu = roundRupiah(item.ceiling_price);
    const vendorOffer = roundRupiah(item.vendor_offer_price);

    const list = [
        estimate > 0 && { label: 'Estimasi', value: estimate },
        pagu > 0 && { label: 'Harga Pagu', value: pagu },
        pagu > 0 && { label: 'Pagu -3%', value: roundRecommendation(pagu * 0.97) },
        pagu > 0 && { label: 'Pagu -5%', value: roundRecommendation(pagu * 0.95) },
        pagu > 0 && vendorOffer > 0 && { label: 'Titik Tengah', value: roundRecommendation((pagu + vendorOffer) / 2) },
    ];

    return list.filter((option) => option && option.value > 0);
}

// Vendor-only neutral comparison against buyer's latest proposed price (keeps Tenant ceiling confidential).
function evaluateVendorOfferComparison(rawInputPrice, rawProposedPrice) {
    const proposed = roundRupiah(rawProposedPrice);
    const input = roundRupiah(rawInputPrice);

    if (!(proposed > 0) || !(input > 0)) return null;

    const diffAmount = input - proposed;
    const absDiff = Math.abs(diffAmount);
    const formattedPct = formatPercentId((absDiff / proposed) * 100);

    if (diffAmount === 0) {
        return 'Sama dengan ajuan terakhir pembeli (Rp 0 / 0,0%)';
    }

    if (diffAmount > 0) {
        return `+${formatRupiah(absDiff)} (+${formattedPct}%) lebih tinggi dari ajuan pembeli`;
    }

    return `-${formatRupiah(absDiff)} (-${formattedPct}%) lebih rendah dari ajuan pembeli`;
}

export function OfferItemDialog({ purchaseOrderUuid, item, isTenant, onClose }) {
    const { data, setData, post, processing, errors, setError, clearErrors, reset } = useForm({ offer_amount: '', message: '' });
    const open = Boolean(item);

    useEffect(() => {
        if (open) {
            setData({ offer_amount: '', message: '' });
            clearErrors();
        }
    }, [item?.uuid, open]);

    if (!item) return null;

    const amount = roundRupiah(data.offer_amount);
    const tenantVariance = isTenant ? evaluateUnitPriceVariance(amount, item.ceiling_price) : null;
    const VarianceIcon = tenantVariance ? VARIANCE_ICONS[tenantVariance.level] : null;
    const vendorComparison = !isTenant ? evaluateVendorOfferComparison(amount, item.proposed_price) : null;
    const suggestions = suggestionsFor(item, isTenant);

    const submit = (e) => {
        e.preventDefault();
        if (!(amount >= 1)) {
            setError('offer_amount', 'Harga satuan wajib diisi dan minimal Rp 1.');
            document.getElementById('offer_amount')?.focus();
            notify.validationFailed();
            return;
        }

        post(itemUrl(purchaseOrderUuid, item, 'tawar'), {
            preserveScroll: true,
            onSuccess: () => {
                setData({ offer_amount: '', message: '' });
                reset();
                clearErrors();
                onClose();
            },
            onError: (errs) => reportErrors(errs, ['offer_amount', 'message']),
        });
    };

    return (
        <Dialog open={open} onOpenChange={(value) => !value && !processing && onClose()}>
            <DialogContent className="sm:max-w-xl">
                <form noValidate onSubmit={submit} className="space-y-4">
                    <DialogHeader>
                        <DialogTitle className="pr-8">
                            {isTenant ? 'Ajukan Harga' : 'Ajukan Harga Lain'} - {item.name}
                        </DialogTitle>
                        <DialogDescription>
                            Harga per {item.unit} untuk {formatNumber(item.quantity)} {item.unit}.
                            {isTenant && ' Harga Pagu dan estimasi hanya terlihat oleh pihak Anda.'}
                        </DialogDescription>
                    </DialogHeader>

                    {suggestions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {suggestions.map((suggestion) => (
                                <button
                                    key={suggestion.label}
                                    type="button"
                                    disabled={processing}
                                    onClick={() => {
                                        setData('offer_amount', String(suggestion.value));
                                        clearErrors('offer_amount');
                                    }}
                                    className={cn(
                                        'cursor-pointer rounded-full border px-3 py-1 text-xs transition-colors hover:bg-muted disabled:opacity-50 whitespace-nowrap',
                                        amount === suggestion.value && 'border-primary bg-primary/10 text-primary'
                                    )}
                                >
                                    {suggestion.label}: <span className="tabular-nums font-medium">{formatRupiah(suggestion.value)}</span>
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="grid gap-1.5">
                        <Label htmlFor="offer_amount" className={cn('text-sm', errors.offer_amount && 'text-destructive')}>
                            Harga per {item.unit} <span className="text-destructive">*</span>
                        </Label>
                        <CurrencyInput
                            id="offer_amount"
                            maxDecimals={0}
                            min={1}
                            value={data.offer_amount}
                            onValueChange={(value) => {
                                setData('offer_amount', value);
                                clearErrors('offer_amount');
                            }}
                            disabled={processing}
                            aria-invalid={Boolean(errors.offer_amount)}
                            className={cn(
                                'h-9 tabular-nums',
                                errors.offer_amount
                                    ? 'border-destructive focus-visible:ring-destructive'
                                    : tenantVariance?.inputClass
                            )}
                        />
                        {errors.offer_amount ? (
                            <p className="text-sm text-destructive">{errors.offer_amount}</p>
                        ) : (
                            <div className="space-y-1">
                                {isTenant && tenantVariance && VarianceIcon && (
                                    <p className={cn('text-xs flex items-start gap-1 leading-snug', tenantVariance.textClass)}>
                                        <VarianceIcon className="size-3.5 shrink-0 mt-0.5" />
                                        <span>{tenantVariance.caption}</span>
                                    </p>
                                )}
                                {!isTenant && vendorComparison && (
                                    <p className="text-xs text-muted-foreground leading-snug">
                                        {vendorComparison}
                                    </p>
                                )}
                                {amount >= 1 && (
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        Subtotal {formatRupiah(amount * item.quantity)}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="offer_message" className={cn('text-sm', errors.message && 'text-destructive')}>
                            Catatan
                        </Label>
                        <Textarea
                            id="offer_message"
                            rows={2}
                            maxLength={600}
                            placeholder={
                                isTenant
                                    ? 'Contoh: Menyesuaikan harga acuan pasar bulan ini (opsional)'
                                    : 'Contoh: Stok siap kirim besok dengan kualitas grade A (opsional)'
                            }
                            value={data.message}
                            onChange={(e) => {
                                setData('message', e.target.value.slice(0, 600));
                                clearErrors('message');
                            }}
                            disabled={processing}
                            aria-invalid={Boolean(errors.message)}
                            className={cn(errors.message && 'border-destructive focus-visible:ring-destructive')}
                        />
                        {errors.message && <p className="text-sm text-destructive">{errors.message}</p>}
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="ghost" onClick={onClose} disabled={processing}>
                            Batal
                        </Button>
                        <LoadingButton type="submit" loading={processing} loadingText="Mengirim...">
                            Kirim tawaran
                        </LoadingButton>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function AcceptItemDialog({ purchaseOrderUuid, item, isTenant, onClose }) {
    const [processing, setProcessing] = useState(false);

    if (!item) return null;

    const price = isTenant ? item.vendor_offer_price : item.proposed_price;
    const accept = () => {
        router.post(itemUrl(purchaseOrderUuid, item, 'setujui'), {}, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onSuccess: () => onClose(),
            onError: (errs) => reportErrors(errs, []),
            onFinish: () => setProcessing(false),
        });
    };

    return (
        <AlertDialog open onOpenChange={(value) => !value && !processing && onClose()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Setujui harga {item.name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Harga <strong className="text-foreground">{formatRupiah(price)} per {item.unit}</strong> (subtotal{' '}
                        {formatRupiah(price * item.quantity)}) menjadi harga final item ini dan tidak dapat diubah. Bila semua item
                        tersisa sudah disepakati, Purchase Order langsung dikunci.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={processing}>Batal</AlertDialogCancel>
                    <LoadingButton loading={processing} loadingText="Memproses..." onClick={accept}>
                        Ya, setujui
                    </LoadingButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

export function RemoveItemDialog({ purchaseOrderUuid, item, onClose }) {
    const { data, setData, post, processing, errors, clearErrors, reset } = useForm({ reason: '' });

    useEffect(() => {
        if (item) {
            setData('reason', '');
            clearErrors();
        }
    }, [item?.uuid]);

    if (!item) return null;

    const remove = () => {
        post(itemUrl(purchaseOrderUuid, item, 'keluarkan'), {
            preserveScroll: true,
            onSuccess: () => {
                setData('reason', '');
                reset();
                clearErrors();
                onClose();
            },
            onError: (errs) => reportErrors(errs, ['reason']),
        });
    };

    return (
        <AlertDialog open onOpenChange={(value) => !value && !processing && onClose()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Keluarkan {item.name} dari PO?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Item yang harganya tidak disepakati dikeluarkan dari pesanan; item lain tetap dinegosiasikan. Bila tidak ada
                        item tersisa, Purchase Order otomatis dibatalkan.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="grid gap-1.5">
                    <Label htmlFor="remove_reason" className={cn('text-sm', errors.reason && 'text-destructive')}>
                        Alasan
                    </Label>
                    <Textarea
                        id="remove_reason"
                        rows={2}
                        maxLength={600}
                        placeholder="Contoh: Harga vendor di atas anggaran (opsional)"
                        value={data.reason}
                        onChange={(e) => {
                            setData('reason', e.target.value.slice(0, 600));
                            clearErrors('reason');
                        }}
                        disabled={processing}
                        aria-invalid={Boolean(errors.reason)}
                        className={cn(errors.reason && 'border-destructive focus-visible:ring-destructive')}
                    />
                    {errors.reason && <p className="text-sm text-destructive">{errors.reason}</p>}
                </div>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={processing}>Batal</AlertDialogCancel>
                    <LoadingButton variant="destructive" loading={processing} loadingText="Memproses..." onClick={remove}>
                        Ya, keluarkan
                    </LoadingButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
