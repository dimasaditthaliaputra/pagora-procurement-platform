import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Ban, Lock, MessagesSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { formatRupiah } from '@/lib/format';
import DashboardLayout from '@/Layouts/DashboardLayout';
import { Button } from '@/Components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/Components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { StatusBadge } from '@/Pages/PurchaseOrder/components/StatusBadge';
import { NegotiationMessage } from '@/Pages/PurchaseOrder/components/NegotiationMessage';
import { NegotiationItemCard } from '@/Pages/PurchaseOrder/components/NegotiationItemCard';
import { CancelPurchaseOrderDialog } from '@/Pages/PurchaseOrder/components/CancelPurchaseOrderDialog';
import { AcceptItemDialog, OfferItemDialog, RemoveItemDialog } from '@/Pages/PurchaseOrder/components/ItemActionDialogs';
import { useNegotiationPolling } from '@/hooks/use-negotiation-polling';

const NEAR_BOTTOM_PX = 120;

function mergeMessages(current, incoming) {
    if (!incoming?.length) return current;
    const known = new Set(current.map((message) => message.uuid));
    const fresh = incoming.filter((message) => !known.has(message.uuid));
    return fresh.length ? [...current, ...fresh] : current;
}

// Polls skip Harga Pagu (computed only on page load); keep the values the page already has.
function mergeState(current, incoming) {
    const ceilings = Object.fromEntries(current.items.map((item) => [item.uuid, item.ceiling_price]));
    return {
        ...incoming,
        items: incoming.items.map((item) =>
            item.ceiling_price === null && ceilings[item.uuid] !== undefined ? { ...item, ceiling_price: ceilings[item.uuid] } : item
        ),
    };
}

export default function PurchaseOrderNegosiasi({ negotiation: initialNegotiation, messages: initialMessages, poll_interval_ms: pollIntervalMs }) {
    const [negotiation, setNegotiation] = useState(initialNegotiation);
    const [messages, setMessages] = useState(initialMessages);
    const [dialog, setDialog] = useState({ type: null, item: null });
    const [cancelOpen, setCancelOpen] = useState(false);
    const scrollRef = useRef(null);
    const stickToBottom = useRef(true);

    // Inertia reloads props after every action; they are the source of truth when they change.
    useEffect(() => setNegotiation(initialNegotiation), [initialNegotiation]);
    useEffect(() => setMessages((current) => mergeMessages(initialMessages, current.filter((m) => !initialMessages.some((i) => i.uuid === m.uuid)))), [initialMessages]);

    const isTenant = negotiation.side === 'tenant';
    const purchaseOrderUuid = negotiation.uuid;

    const { connected } = useNegotiationPolling({
        url: `/purchase-order/${purchaseOrderUuid}/negosiasi/pembaruan`,
        intervalMs: pollIntervalMs,
        enabled: negotiation.is_open,
        getCursor: () => messages.findLast((message) => !message.pending)?.uuid ?? null,
        onUpdate: useCallback((data) => {
            setMessages((current) => mergeMessages(current, data.messages));
            setNegotiation((current) => {
                const next = mergeState(current, data.negotiation);
                if (current.is_open && !next.is_open) {
                    notify.info(next.status === 'disepakati' ? 'Seluruh item telah disepakati. Harga pesanan dikunci.' : 'Negosiasi ditutup.');
                }
                return next;
            });
        }, []),
    });

    useEffect(() => {
        const box = scrollRef.current;
        if (box && stickToBottom.current) box.scrollTop = box.scrollHeight;
    }, [messages.length]);

    const ceilingByItem = useMemo(
        () => (isTenant ? Object.fromEntries(negotiation.items.map((item) => [item.uuid, item.ceiling_price])) : {}),
        [isTenant, negotiation.items]
    );

    const removalReasonByItem = useMemo(() => {
        const map = {};
        for (const message of messages) {
            if (message.type === 'item_removed' && message.item?.uuid && message.message?.trim()) {
                map[message.item.uuid] = message.message.trim();
            }
        }
        return map;
    }, [messages]);

    const activeItems = negotiation.items.filter((item) => item.status !== 'removed');
    const agreedCount = activeItems.filter((item) => item.status === 'agreed').length;
    const hasRemovedItems = activeItems.length < negotiation.items.length;
    const busy = dialog.type !== null;
    const openDialog = (type) => (item) => setDialog({ type, item });
    const closeDialog = () => setDialog({ type: null, item: null });

    const breadcrumbs = [
        { label: 'Purchase Order', href: '/purchase-order' },
        { label: negotiation.nomor_po, href: `/purchase-order/${purchaseOrderUuid}` },
        { label: 'Negosiasi' },
    ];

    return (
        <DashboardLayout breadcrumbs={breadcrumbs}>
            <Head title={`Negosiasi ${negotiation.nomor_po} - PAGORA`} />

            <div className="flex w-full flex-col gap-4">
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                    <div>
                        <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold tracking-tight">
                            <MessagesSquare className="size-5 text-primary" />
                            Smart Negotiation Chat
                            <StatusBadge po={negotiation} showLock />
                        </h1>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                            <span>
                                <span className="font-mono font-medium">{negotiation.nomor_po}</span> · {negotiation.counterparty}
                            </span>
                            {negotiation.is_open && (
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1.5',
                                        connected ? 'text-muted-foreground' : 'text-amber-600 dark:text-amber-400'
                                    )}
                                    role="status"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'size-2 rounded-full',
                                            connected ? 'bg-emerald-500' : 'bg-amber-500'
                                        )}
                                    />
                                    {connected ? 'Sinkron otomatis' : 'Menghubungkan ulang...'}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {negotiation.can.cancel && (
                            <Button size="sm" variant="ghost" className="h-8 text-destructive hover:text-destructive" onClick={() => setCancelOpen(true)}>
                                <Ban className="mr-1.5 size-3.5" />
                                Batalkan PO
                            </Button>
                        )}
                        <Button variant="outline" size="sm" asChild className="h-8">
                            <Link href={`/purchase-order/${purchaseOrderUuid}`}>
                                <ArrowLeft className="mr-1.5 size-3.5" />
                                Detail PO
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
                    <Card className="flex min-h-[65dvh] max-h-[75dvh] flex-col overflow-hidden shadow-xs lg:col-span-2 lg:min-h-[calc(100dvh-12.5rem)] lg:max-h-none">
                        <CardHeader className="shrink-0 border-b px-5 py-3.5">
                            <CardTitle className="text-base font-semibold">Riwayat Negosiasi</CardTitle>
                            <CardDescription className="text-xs">
                                Log aktivitas pengajuan harga per item, tawaran balasan vendor, kesepakatan, dan pengeluaran item.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
                            <div
                                ref={scrollRef}
                                onScroll={(e) => {
                                    const box = e.currentTarget;
                                    stickToBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
                                }}
                                className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-muted/20 p-5"
                                aria-live="polite"
                                aria-label="Riwayat negosiasi"
                            >
                                {messages.length === 0 && (
                                    <p className="py-8 text-center text-sm text-muted-foreground">
                                        Belum ada aktivitas negosiasi harga.
                                    </p>
                                )}
                                {messages.map((message) => (
                                    <NegotiationMessage key={message.uuid} message={message} ceilingByItem={ceilingByItem} />
                                ))}
                            </div>

                            {!negotiation.is_open && (
                                <div className="border-t bg-card p-4">
                                    {negotiation.status === 'dibatalkan' ? (
                                        <Alert variant="destructive">
                                            <Ban className="size-4" />
                                            <AlertTitle>Purchase Order dibatalkan</AlertTitle>
                                            <AlertDescription>
                                                {negotiation.alasan_pembatalan
                                                    ? `Alasan: ${negotiation.alasan_pembatalan.trim().replace(/\.+$/, '')}. `
                                                    : ''}
                                                Riwayat negosiasi tetap tersimpan sebagai jejak audit.
                                            </AlertDescription>
                                        </Alert>
                                    ) : (
                                        <Alert>
                                            <Lock className="size-4" />
                                            <AlertTitle>Negosiasi selesai, harga terkunci</AlertTitle>
                                            <AlertDescription>
                                                Seluruh item telah disepakati dan riwayat negosiasi tersimpan sebagai jejak audit permanen.
                                            </AlertDescription>
                                        </Alert>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="flex flex-col shadow-xs">
                        <CardHeader className="shrink-0 border-b px-5 py-3.5">
                            <CardTitle className="text-base font-semibold">Item Pesanan</CardTitle>
                            <CardDescription className="text-xs">
                                {agreedCount} dari {activeItems.length} {hasRemovedItems ? 'item aktif' : 'item'} disepakati
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
                            <ul className="space-y-2.5">
                                {negotiation.items.map((item) => (
                                    <NegotiationItemCard
                                        key={item.uuid}
                                        item={item}
                                        isTenant={isTenant}
                                        busy={busy}
                                        removalReason={removalReasonByItem[item.uuid] ?? null}
                                        onOffer={openDialog('offer')}
                                        onAccept={openDialog('accept')}
                                        onRemove={openDialog('remove')}
                                    />
                                ))}
                            </ul>
                            {agreedCount > 0 && (
                                <div className="flex justify-between border-t pt-3 text-sm font-semibold">
                                    <span>Total disepakati</span>
                                    <span className="tabular-nums text-primary">{formatRupiah(negotiation.total_agreed)}</span>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            {dialog.type === 'offer' && dialog.item && (
                <OfferItemDialog
                    key={dialog.item.uuid}
                    purchaseOrderUuid={purchaseOrderUuid}
                    item={dialog.item}
                    isTenant={isTenant}
                    onClose={closeDialog}
                />
            )}
            {dialog.type === 'accept' && dialog.item && (
                <AcceptItemDialog
                    key={dialog.item.uuid}
                    purchaseOrderUuid={purchaseOrderUuid}
                    item={dialog.item}
                    isTenant={isTenant}
                    onClose={closeDialog}
                />
            )}
            {dialog.type === 'remove' && dialog.item && (
                <RemoveItemDialog
                    key={dialog.item.uuid}
                    purchaseOrderUuid={purchaseOrderUuid}
                    item={dialog.item}
                    onClose={closeDialog}
                />
            )}
            {negotiation.can.cancel && (
                <CancelPurchaseOrderDialog purchaseOrder={negotiation} open={cancelOpen} onOpenChange={setCancelOpen} />
            )}
        </DashboardLayout>
    );
}
