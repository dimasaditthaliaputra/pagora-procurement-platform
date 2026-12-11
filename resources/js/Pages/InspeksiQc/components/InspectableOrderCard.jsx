import { Link, router } from '@inertiajs/react';
import {
    Calendar,
    ClipboardCheck,
    FileText,
    Package,
    RefreshCw,
    Truck,
} from 'lucide-react';
import { formatDate } from '@/lib/format';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';

export const INSPECTABLE_TABULAR_GRID =
    'lg:grid lg:grid-cols-[minmax(180px,1.25fr)_minmax(200px,1.45fr)_minmax(150px,1fr)_200px] lg:items-center lg:gap-4';

export function InspectableOrderTableHeader() {
    return (
        <div
            aria-hidden="true"
            className={`hidden ${INSPECTABLE_TABULAR_GRID} rounded-lg border border-border/50 bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground`}
        >
            <div>Nomor PO &amp; Vendor</div>
            <div>Jalur &amp; Armada Pengiriman</div>
            <div>Muatan &amp; Perkiraan Tiba</div>
            <div className="text-right">Aksi Inspeksi</div>
        </div>
    );
}

export function InspectableOrderCard({ order, canCreate = false }) {
    const detailHref = order.shipment?.uuid
        ? `/pengiriman/${order.shipment.uuid}`
        : `/purchase-order/${order.uuid}`;

    const handleCardClick = () => {
        router.visit(detailHref);
    };

    const handleCardKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            router.visit(detailHref);
        }
    };

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={handleCardClick}
            onKeyDown={handleCardKeyDown}
            className={`flex flex-col gap-3 rounded-xl border border-border/70 bg-card px-4 py-3.5 shadow-2xs transition-colors cursor-pointer hover:border-emerald-500/45 hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${INSPECTABLE_TABULAR_GRID}`}
        >
            {/* Kolom 1: Nomor PO, Status, & Vendor */}
            <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-foreground">
                        {order.po_number}
                    </span>
                    <Badge variant="green" className="text-[10px] px-1.5 py-0">
                        Tiba di Tujuan
                    </Badge>
                    {order.shipment?.is_reshipment && (
                        <Badge variant="warning" className="gap-1 text-[10px] px-1.5 py-0">
                            <RefreshCw className="size-2.5" />
                            Pengiriman Ulang
                        </Badge>
                    )}
                </div>
                <p
                    className="text-xs font-medium text-muted-foreground truncate"
                    title={order.vendor_name}
                >
                    {order.vendor_name}
                </p>
                {order.po_date && (
                    <p className="text-[11px] text-muted-foreground/80 tabular-nums">
                        Tgl. PO: {formatDate(order.po_date)}
                    </p>
                )}
            </div>

            {/* Kolom 2: Jalur, Armada, & Nomor Polisi */}
            <div className="min-w-0">
                {order.shipment ? (
                    <div className="space-y-1 rounded-lg border bg-muted/25 px-3 py-2 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
                        <div className="flex items-center gap-1.5 flex-wrap text-xs">
                            <Truck className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span
                                className="font-semibold text-foreground truncate"
                                title={order.shipment.carrier_name}
                            >
                                {order.shipment.carrier_name}
                            </span>
                            {order.shipment.vehicle_plate_number && (
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-foreground uppercase">
                                    {order.shipment.vehicle_plate_number}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Jalur Pengiriman:{' '}
                            <span className="font-medium text-foreground">
                                {order.shipment.route}
                            </span>
                        </p>
                    </div>
                ) : (
                    <span className="text-xs text-muted-foreground">
                        Data pengiriman belum tersedia
                    </span>
                )}
            </div>

            {/* Kolom 3: Jumlah Item & Perkiraan Tiba */}
            <div className="flex flex-row items-center justify-between gap-2 lg:flex-col lg:items-start lg:justify-center lg:gap-1 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground tabular-nums">
                    <Package className="size-3.5 text-muted-foreground shrink-0" />
                    {order.items_count} Item Pesanan
                </span>
                {order.shipment?.estimated_arrival_date && (
                    <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                        <Calendar className="size-3 shrink-0" />
                        Perkiraan Tiba: {formatDate(order.shipment.estimated_arrival_date)}
                    </span>
                )}
            </div>

            {/* Kolom 4: Tombol Aksi Inspeksi */}
            <div
                className="flex items-center justify-end border-t border-border/60 pt-3 lg:border-t-0 lg:pt-0"
                onClick={(e) => e.stopPropagation()}
            >
                {canCreate ? (
                    <Button
                        asChild
                        size="sm"
                        className="h-9 w-full sm:w-auto px-3.5 text-xs font-semibold cursor-pointer shadow-2xs"
                    >
                        <Link
                            href={`/inspeksi-qc/create?po=${order.uuid}`}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <ClipboardCheck className="size-3.5" />
                            Buat Form Pengecekan
                        </Link>
                    </Button>
                ) : (
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-9 w-full sm:w-auto px-3.5 text-xs font-semibold cursor-pointer bg-background"
                    >
                        <Link
                            href={detailHref}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {order.shipment?.uuid ? (
                                <>
                                    <Truck className="size-3.5" />
                                    Lihat Pengiriman
                                </>
                            ) : (
                                <>
                                    <FileText className="size-3.5" />
                                    Lihat Detail PO
                                </>
                            )}
                        </Link>
                    </Button>
                )}
            </div>
        </div>
    );
}

export function InspectableOrderList({ orders = [], canCreate = false }) {
    return (
        <div className="space-y-2.5">
            <InspectableOrderTableHeader />
            <div className="space-y-2.5">
                {orders.map((order) => (
                    <InspectableOrderCard key={order.uuid} order={order} canCreate={canCreate} />
                ))}
            </div>
        </div>
    );
}

export default InspectableOrderCard;
