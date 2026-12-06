import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    Plus,
    Receipt,
    Scale,
    ShoppingBag,
    Truck,
} from 'lucide-react';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';
import { cn } from '@/lib/utils';

function formatCurrency(value) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(value || 0));
}

function formatCompactCurrency(value) {
    const num = Number(value || 0);
    if (num >= 1_000_000_000) {
        return `Rp ${(num / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
    }
    if (num >= 1_000_000) {
        return `Rp ${(num / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} Jt`;
    }
    return formatCurrency(num);
}

function formatDate(isoString) {
    if (!isoString) return '-';
    try {
        return new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        }).format(new Date(isoString));
    } catch {
        return '-';
    }
}

function getPoStatusClass(status) {
    switch (status) {
        case 'lunas':
            return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
        case 'ditagih':
        case 'ready_to_pay':
            return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
        case 'disepakati':
        case 'dalam_pengiriman':
        case 'partially_received':
        case 'diterima_gudang':
            return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30';
        case 'menunggu_tanggapan':
        case 'negosiasi':
            return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
        case 'sengketa':
            return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
        default:
            return 'bg-muted/50 text-muted-foreground border-border';
    }
}

function getMatchingStatusClass(status) {
    switch (status) {
        case 'matched':
            return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
        case 'mismatched':
            return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
        default:
            return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    }
}

function getShipmentStatusClass(status) {
    switch (status) {
        case 'arrived':
            return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
        case 'in_transit':
            return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
        default:
            return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    }
}

export default function VendorDashboard({ userName, dashboard }) {
    const summary = dashboard?.summary ?? {};

    const ordersStats = summary.orders ?? {
        total: 0,
        pending_response: 0,
        in_execution: 0,
        completed_paid: 0,
        disputed: 0,
    };
    const invoicesStats = summary.invoices ?? {
        total: 0,
        pending: 0,
        matched: 0,
        mismatched: 0,
        total_revenue: 0,
    };
    const shipmentsStats = summary.shipments ?? {
        total: 0,
        to_ship: 0,
        in_transit: 0,
        arrived: 0,
    };
    const disputesStats = summary.disputes ?? {
        active_total: 0,
        po_disputed: 0,
        invoice_mismatched: 0,
        resolved: 0,
    };

    const recentOrders = Array.isArray(dashboard?.recent_orders) ? dashboard.recent_orders : [];
    const recentInvoices = Array.isArray(dashboard?.recent_invoices) ? dashboard.recent_invoices : [];
    const recentShipments = Array.isArray(dashboard?.recent_shipments) ? dashboard.recent_shipments : [];
    const activeCases = Array.isArray(dashboard?.active_cases) ? dashboard.active_cases : [];

    const actionItems = [
        (ordersStats.pending_response ?? 0) > 0 && `${ordersStats.pending_response} pesanan masuk`,
        (ordersStats.disputed ?? 0) > 0 && `${ordersStats.disputed} sengketa aktif`,
        (invoicesStats.mismatched ?? 0) > 0 && `${invoicesStats.mismatched} tagihan tidak sesuai`,
    ].filter(Boolean);

    const actionSummaryText =
        actionItems.length <= 1
            ? actionItems[0] ?? ''
            : actionItems.length === 2
              ? `${actionItems[0]} dan ${actionItems[1]}`
              : `${actionItems.slice(0, -1).join(', ')}, dan ${actionItems[actionItems.length - 1]}`;

    return (
        <div className="flex flex-col gap-6 pb-8">
            {/* Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Selamat Datang Kembali, {userName || 'Vendor'}!
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        Pantau pesanan baru dari mitra buyer, laporkan keberangkatan pengiriman,
                        dan kelola penerbitan tagihan Anda.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button asChild variant="outline" size="sm" className="h-9 gap-1.5">
                        <Link href="/pengiriman/create">
                            <Truck className="size-4" />
                            <span>Laporkan Pengiriman</span>
                        </Link>
                    </Button>
                    <Button asChild size="sm" className="h-9 gap-1.5">
                        <Link href="/invoice/create">
                            <Plus className="size-4" />
                            <span>Buat Invoice</span>
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Banner item yang membutuhkan tindakan Vendor */}
            {actionItems.length > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="size-4" />
                    </div>
                    <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                        Terdapat <strong>{actionSummaryText}</strong> yang memerlukan tindak lanjut
                        Anda.
                    </p>
                </div>
            )}

            {/* 4 KPI Utama (Grid 2x2) */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* KPI 1: Purchase Order */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Purchase Order
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <ShoppingBag className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {ordersStats.total}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Pesanan
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Total dokumen pesanan dari buyer
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Menunggu</span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {ordersStats.pending_response}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Berjalan</span>
                                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                                        {ordersStats.in_execution}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Selesai</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {ordersStats.completed_paid}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">Pesanan Terbaru</p>
                                {recentOrders.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Belum ada Purchase Order masuk.</div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {recentOrders.slice(0, 3).map((po) => (
                                            <Link
                                                key={po.uuid}
                                                href={'/purchase-order/' + po.uuid}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">{po.po_number}</span>
                                                        <Badge className={cn('text-[10px] px-1.5 py-0 border shrink-0', getPoStatusClass(po.status))}>
                                                            {po.status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {po.buyer_name} • {formatDate(po.created_at)}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="font-semibold text-foreground">{formatCompactCurrency(po.total_amount)}</span>
                                                    <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pt-2 border-t mt-auto">
                            <Link
                                href="/purchase-order"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                {/* KPI 2: Tagihan & Pendapatan */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Tagihan &amp; Pendapatan
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Receipt className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="text-2xl font-bold tracking-tight">
                                    {formatCompactCurrency(invoicesStats.total_revenue)}
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Nilai tagihan disetujui
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Tidak Sesuai</span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {invoicesStats.mismatched}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Menunggu</span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {invoicesStats.pending}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Sesuai</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {invoicesStats.matched}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">Invoice Terbaru</p>
                                {recentInvoices.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Belum ada invoice diterbitkan.</div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {recentInvoices.slice(0, 3).map((invoice) => (
                                            <Link
                                                key={invoice.uuid}
                                                href={'/invoice/' + invoice.uuid}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">{invoice.invoice_number}</span>
                                                        <Badge className={cn('text-[10px] px-1.5 py-0 border shrink-0', getMatchingStatusClass(invoice.matching_status))}>
                                                            {invoice.matching_status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {invoice.buyer_name} • PO: {invoice.po_number}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="font-semibold text-foreground">{formatCompactCurrency(invoice.amount)}</span>
                                                    <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pt-2 border-t mt-auto">
                            <Link
                                href="/invoice"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                {/* KPI 3: Pengiriman Logistik */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Pengiriman Logistik
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <Truck className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {shipmentsStats.total}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Pengiriman
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Status pengiriman fisik &amp; jadwal kirim pesanan
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Perlu Dikirim</span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {shipmentsStats.to_ship}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Dalam Pengiriman</span>
                                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                                        {shipmentsStats.in_transit}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Terkirim</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {shipmentsStats.arrived}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">Pengiriman Terbaru</p>
                                {recentShipments.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Belum ada laporan pengiriman fisik.</div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {recentShipments.slice(0, 3).map((shipment) => (
                                            <Link
                                                key={shipment.uuid}
                                                href={'/pengiriman/' + shipment.uuid}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">{shipment.po_number}</span>
                                                        <Badge className={cn('text-[10px] px-1.5 py-0 border shrink-0', getShipmentStatusClass(shipment.status))}>
                                                            {shipment.status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {shipment.buyer_name} • {formatDate(shipment.created_at)}
                                                    </span>
                                                </div>
                                                <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground shrink-0" />
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pt-2 border-t mt-auto">
                            <Link
                                href="/pengiriman"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                {/* KPI 4: Sengketa & Resolusi Aktif */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Sengketa &amp; Resolusi Aktif
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            <Scale className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {disputesStats.active_total}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Kasus
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Pesanan sengketa &amp; tagihan selisih perlu respons
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">PO Sengketa</span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {disputesStats.po_disputed}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Tagihan Selisih</span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {disputesStats.invoice_mismatched}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">Selesai</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {disputesStats.resolved}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">Kasus Perlu Tindak Lanjut</p>
                                {activeCases.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Tidak ada sengketa atau tagihan selisih aktif.</div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {activeCases.slice(0, 3).map((item) => (
                                            <Link
                                                key={item.uuid}
                                                href={item.href}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">{item.code}</span>
                                                        <Badge className="text-[10px] px-1.5 py-0 border shrink-0 bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30">
                                                            {item.status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {item.buyer_name}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="font-semibold text-foreground">{formatCompactCurrency(item.amount)}</span>
                                                    <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pt-2 border-t mt-auto">
                            <Link
                                href="/log-sengketa"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
