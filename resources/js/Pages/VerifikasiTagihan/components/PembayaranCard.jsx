import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { CheckCircle2, CreditCard, RefreshCw } from 'lucide-react';
import { formatDate, formatRupiah } from '@/lib/format';
import { notify } from '@/lib/notify';
import { LoadingButton } from '@/Components/loading-button';
import { Badge } from '@/Components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Label } from '@/Components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';

const PAYMENT_METHOD_OPTIONS = [
    { value: 'all', label: 'Semua Metode (Midtrans Snap)' },
    { value: 'bca_va', label: 'BCA Virtual Account' },
    { value: 'bni_va', label: 'BNI Virtual Account' },
    { value: 'bri_va', label: 'BRI Virtual Account' },
    { value: 'mandiri_va', label: 'Mandiri Virtual Account' },
    { value: 'permata_va', label: 'Permata Virtual Account' },
    { value: 'qris', label: 'QRIS' },
    { value: 'gopay', label: 'GoPay' },
    { value: 'shopeepay', label: 'ShopeePay' },
    { value: 'credit_card', label: 'Kartu Kredit / Debit' },
];

const PAYMENT_STATUS_VARIANTS = {
    pending: 'warning',
    paid: 'green',
    failed: 'destructive',
};

function csrfHeaders() {
    const cookie = document.cookie.split('; ').find((row) => row.startsWith('XSRF-TOKEN='));

    return {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-XSRF-TOKEN': cookie ? decodeURIComponent(cookie.split('=')[1]) : '',
    };
}

function loadSnap(url, clientKey) {
    if (window.snap) return Promise.resolve(window.snap);

    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = url;
        script.setAttribute('data-client-key', clientKey);
        script.onload = () => resolve(window.snap);
        script.onerror = () => reject(new Error('Snap gagal dimuat.'));
        document.body.appendChild(script);
    });
}

function SummaryRow({ label, value, strong = false }) {
    return (
        <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">{label}</span>
            <span className={`tabular-nums ${strong ? 'text-base font-bold' : 'font-medium'}`}>{value}</span>
        </div>
    );
}

/**
 * Payment of a matched invoice through Midtrans Snap (UC-17 steps 5–7, FR-29, FR-39).
 * The bill is reduced by confirmed credit notes (BR-26); the Snap popup handles the payment itself.
 */
export function PembayaranCard({ invoice, canPay, remainingAmount }) {
    const payments = invoice.payments ?? [];
    const paidTotal = Number(invoice.paid_total ?? 0);
    const creditTotal = Number(invoice.confirmed_credit_total ?? 0);
    const isSettled = Number(remainingAmount) < 1;
    const pendingPayment = payments.find((payment) => payment.status === 'pending') ?? null;
    const initialMethod = pendingPayment?.method && PAYMENT_METHOD_OPTIONS.some((opt) => opt.value === pendingPayment.method)
        ? pendingPayment.method
        : 'all';
    const [processing, setProcessing] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [syncNotice, setSyncNotice] = useState(null);
    const [selectedMethod, setSelectedMethod] = useState(initialMethod);
    const syncingRef = useRef(false);
    const lastAutoSyncedUuidRef = useRef(null);
    const lastFocusSyncAtRef = useRef(0);

    const refresh = useCallback(() => router.reload({ preserveScroll: true }), []);

    const syncStatus = useCallback(async ({ silent = false, reloadWhenPending = false } = {}) => {
        if (syncingRef.current) {
            return;
        }

        syncingRef.current = true;
        setSyncing(true);
        if (!silent) {
            setSyncNotice(null);
        }

        try {
            const response = await fetch(`/pembayaran/${invoice.uuid}/sinkron`, {
                method: 'POST',
                headers: csrfHeaders(),
                credentials: 'same-origin',
            });
            const body = await response.json().catch(() => null);

            if (!response.ok) {
                if (!silent) {
                    notify.error(body?.message ?? 'Gagal memeriksa status pembayaran ke Midtrans.');
                }
                return;
            }

            const nextStatus = body?.data?.payment_status ?? null;

            if (nextStatus === 'paid') {
                setSyncNotice(null);
                notify.success('Pembayaran berhasil dikonfirmasi. Tagihan ini sudah lunas.');
                refresh();
                return;
            }

            if (nextStatus === 'failed') {
                setSyncNotice(null);
                notify.error('Pembayaran gagal atau kedaluwarsa. Silakan lakukan pembayaran ulang.');
                refresh();
                return;
            }

            if (!silent) {
                setSyncNotice('Status di Midtrans masih menunggu pembayaran.');
                refresh();
            } else if (reloadWhenPending) {
                refresh();
            }
        } catch {
            if (!silent) {
                notify.error('Gagal memeriksa status pembayaran ke Midtrans.');
            }
        } finally {
            syncingRef.current = false;
            setSyncing(false);
        }
    }, [invoice.uuid, refresh]);

    useEffect(() => {
        if (!canPay || isSettled || !pendingPayment) {
            return;
        }

        if (lastAutoSyncedUuidRef.current !== pendingPayment.uuid) {
            lastAutoSyncedUuidRef.current = pendingPayment.uuid;
            syncStatus({ silent: true });
        }

        const handleReturnToTab = () => {
            if (document.visibilityState === 'hidden') {
                return;
            }

            const now = Date.now();
            if (now - lastFocusSyncAtRef.current < 3000) {
                return;
            }
            lastFocusSyncAtRef.current = now;
            syncStatus({ silent: true });
        };

        window.addEventListener('focus', handleReturnToTab);
        document.addEventListener('visibilitychange', handleReturnToTab);

        return () => {
            window.removeEventListener('focus', handleReturnToTab);
            document.removeEventListener('visibilitychange', handleReturnToTab);
        };
    }, [canPay, isSettled, pendingPayment, syncStatus]);

    const startPayment = async () => {
        setProcessing(true);

        try {
            const response = await fetch(`/pembayaran/${invoice.uuid}`, {
                method: 'POST',
                headers: {
                    ...csrfHeaders(),
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify({ payment_method: selectedMethod }),
            });
            const body = await response.json();

            if (!response.ok || !body.success) {
                notify.error(body.message ?? Object.values(body.errors ?? {})[0]?.[0] ?? 'Pembayaran belum dapat dimulai.');
                return;
            }

            const snap = await loadSnap(body.data.snap_url, body.data.client_key);
            snap.pay(body.data.snap_token, {
                onSuccess: () => syncStatus(),
                onPending: () => syncStatus({ silent: true, reloadWhenPending: true }),
                onError: () => syncStatus(),
                onClose: () => syncStatus({ silent: true, reloadWhenPending: true }),
            });
        } catch {
            notify.error('Pembayaran belum dapat dimulai. Periksa koneksi Anda lalu coba lagi.');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Card className="shadow-xs">
            <CardHeader className="border-b px-5 py-3.5">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <CreditCard className="size-4 text-primary" />
                    Pembayaran
                </CardTitle>
                <CardDescription className="text-xs">
                    Jumlah dibayar = tagihan dikurangi credit note yang dikonfirmasi Vendor.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
                <div className="space-y-1.5">
                    <SummaryRow label="Total tagihan" value={formatRupiah(invoice.jumlah_tagihan)} />
                    {creditTotal > 0 && <SummaryRow label="Credit note terkonfirmasi" value={`− ${formatRupiah(creditTotal)}`} />}
                    {paidTotal > 0 && <SummaryRow label="Sudah dibayar" value={`− ${formatRupiah(paidTotal)}`} />}
                    <div className="border-t pt-2">
                        <SummaryRow label="Sisa yang harus dibayar" value={formatRupiah(remainingAmount)} strong />
                    </div>
                </div>

                {isSettled ? (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                        <CheckCircle2 className="size-4 shrink-0" />
                        Tagihan ini sudah lunas.
                    </div>
                ) : (
                    canPay && (
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="payment_method" className="text-xs font-medium">
                                    Metode Pembayaran
                                </Label>
                                <Select
                                    value={selectedMethod}
                                    onValueChange={setSelectedMethod}
                                    disabled={processing || syncing}
                                >
                                    <SelectTrigger id="payment_method" className="h-9 w-full text-sm">
                                        <SelectValue placeholder="Pilih metode pembayaran" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {PAYMENT_METHOD_OPTIONS.map((option) => (
                                            <SelectItem key={option.value} value={option.value}>
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <LoadingButton loading={processing} disabled={syncing} loadingText="Menyiapkan pembayaran..." onClick={startPayment} className="w-full gap-1.5 cursor-pointer">
                                <CreditCard className="size-4" />
                                Bayar Sekarang
                            </LoadingButton>
                        </div>
                    )
                )}

                {payments.length > 0 && (
                    <ul className="space-y-2">
                        {payments.map((payment) => (
                            <li key={payment.uuid} className="rounded-lg border p-3 text-sm space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-mono font-semibold">{payment.number}</span>
                                    <div className="flex items-center gap-2">
                                        <Badge variant={PAYMENT_STATUS_VARIANTS[payment.status] ?? 'gray'}>{payment.status_label}</Badge>
                                        {payment.status === 'pending' && canPay && (
                                            <LoadingButton
                                                type="button"
                                                variant="outline"
                                                size="xs"
                                                loading={syncing}
                                                loadingText="Memeriksa..."
                                                disabled={processing}
                                                onClick={() => syncStatus()}
                                                className="gap-1 cursor-pointer"
                                            >
                                                <RefreshCw className="size-3" />
                                                Periksa Status
                                            </LoadingButton>
                                        )}
                                    </div>
                                </div>
                                <p className="text-lg font-bold tabular-nums">{formatRupiah(payment.amount)}</p>
                                <p className="text-xs text-muted-foreground">
                                    {payment.method ? `${payment.method.replaceAll('_', ' ')} · ` : ''}
                                    {formatDate(payment.paid_at ?? payment.created_at)}
                                    {payment.reference_number ? ` · Ref. ${payment.reference_number}` : ''}
                                </p>
                                {payment.status === 'pending' && syncNotice && (
                                    <p className="text-xs text-amber-700 dark:text-amber-400">{syncNotice}</p>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}

export default PembayaranCard;
