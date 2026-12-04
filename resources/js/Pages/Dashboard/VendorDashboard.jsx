import { Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    Handshake,
    Plus,
    Receipt,
    ShoppingBag,
    TrendingUp,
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

function getPartnershipStatusClass(status) {
    switch (status) {
        case 'agreed':
            return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
        case 'pending':
        case 'diajukan':
            return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
        default:
            return 'bg-muted/50 text-muted-foreground border-border';
    }
}

const QUICK_MODULES = [
    {
        title: 'Purchase Order',
        description: 'Pantau & tanggapi pesanan dari buyer',
        href: '/purchase-order',
        icon: ShoppingBag,
        tone: 'text-sky-600 dark:text-sky-400 bg-sky-500/10',
    },
    {
        title: 'Calon Mitra & Kerja Sama',
        description: 'Kelola kemitraan dengan perusahaan buyer',
        href: '/kerja-sama/calon-mitra',
        icon: Handshake,
        tone: 'text-teal-600 dark:text-teal-400 bg-teal-500/10',
    },
    {
        title: 'Invoice Saya',
        description: 'Terbitkan & pantau tagihan ke buyer',
        href: '/invoice',
        icon: Receipt,
        tone: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    },
    {
        title: 'Pengiriman Logistik',
        description: 'Laporkan status pengiriman fisik barang',
        href: '/pengiriman',
        icon: Truck,
        tone: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
    },
];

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
        total_revenue: 0,
    };
    const partnershipsStats = summary.partnerships ?? {
        active: 0,
        pending: 0,
    };

    const recentOrders = Array.isArray(dashboard?.recent_orders) ? dashboard.recent_orders : [];
    const partnerships = Array.isArray(dashboard?.partnerships) ? dashboard.partnerships : [];
    const recentInvoices = Array.isArray(dashboard?.recent_invoices) ? dashboard.recent_invoices : [];

    return (
        <div className="flex flex-col gap-6 pb-8">
            {/* Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Selamat Datang Kembali, {userName || 'Vendor'}!
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground text-justify">
                        Senang berkolaborasi kembali bersama Anda di ekosistem pengadaan B2B ini.
                        Pantau pesanan baru dan ruang negosiasi dari mitra perusahaan pembeli,
                        laporkan keberangkatan pengiriman barang, serta kelola penerbitan tagihan
                        untuk pesanan yang telah diterima.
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

            {/* Banner PO menunggu respons */}
            {ordersStats.pending_response > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        <ShoppingBag className="size-4" />
                    </div>
                    <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                        Terdapat <strong>{ordersStats.pending_response} pesanan masuk</strong> yang
                        memerlukan tindak lanjut persetujuan atau negosiasi harga.
                    </p>
                </div>
            )}

            {/* 4 KPI Utama */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* KPI 1: Purchase Order */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Purchase Order
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <ShoppingBag className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-2xl font-bold tracking-tight">
                                {ordersStats.total}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                Total dokumen pesanan dari buyer
                            </p>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Menunggu</span>
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                    {ordersStats.pending_response}
                                </span>
                            </div>
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Berjalan</span>
                                <span className="font-semibold text-sky-600 dark:text-sky-400">
                                    {ordersStats.in_execution}
                                </span>
                            </div>
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Sengketa</span>
                                <span className="font-semibold text-rose-600 dark:text-rose-400">
                                    {ordersStats.disputed}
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
                                            className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                        >
                                            <div className="min-w-0 flex-1">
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
                                            <span className="font-semibold text-foreground shrink-0">{formatCompactCurrency(po.total_amount)}</span>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                        <Link
                            href="/purchase-order"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Kelola Pesanan</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* KPI 2: Tagihan & Pendapatan */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Tagihan &amp; Pendapatan
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Receipt className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-2xl font-bold tracking-tight">
                                {formatCompactCurrency(invoicesStats.total_revenue)}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                Nilai tagihan disetujui (matched)
                            </p>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Total</span>
                                <span className="font-semibold text-foreground">
                                    {invoicesStats.total}
                                </span>
                            </div>
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Menunggu</span>
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                    {invoicesStats.pending}
                                </span>
                            </div>
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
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
                                            className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                        >
                                            <div className="min-w-0 flex-1">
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
                                            <span className="font-semibold text-foreground shrink-0">{formatCompactCurrency(invoice.amount)}</span>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                        <Link
                            href="/invoice"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Kelola Invoice</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* KPI 3: Kemitraan Aktif */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Kemitraan Buyer
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                            <Handshake className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-2xl font-bold tracking-tight">
                                {(partnershipsStats.active ?? 0) + (partnershipsStats.pending ?? 0)}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                Total relasi perusahaan buyer
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 pt-2 border-t text-[11px]">
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Aktif</span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                    {partnershipsStats.active}
                                </span>
                            </div>
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Menunggu</span>
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                    {partnershipsStats.pending}
                                </span>
                            </div>
                        </div>

                        <div className="pt-2 border-t space-y-1.5">
                            <p className="text-[11px] font-medium text-muted-foreground">Kerja Sama Terbaru</p>
                            {partnerships.length === 0 ? (
                                <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Belum ada kerja sama dengan perusahaan buyer.</div>
                            ) : (
                                <div className="space-y-1.5">
                                    {partnerships.slice(0, 3).map((ks) => (
                                        <div
                                            key={ks.uuid}
                                            className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <span className="font-semibold text-foreground truncate block">{ks.buyer_name}</span>
                                                <span className="text-[11px] text-muted-foreground truncate block">
                                                    {ks.buyer_city ? ks.buyer_city + ' • ' : ''}
                                                    {ks.status === 'agreed' || ks.status === 'Aktif'
                                                        ? 'Aktif sejak ' + formatDate(ks.agreed_at || ks.created_at)
                                                        : 'Diajukan ' + formatDate(ks.created_at)}
                                                </span>
                                            </div>
                                            <Badge className={cn('text-[10px] px-1.5 py-0 border shrink-0', getPartnershipStatusClass(ks.status))}>
                                                {ks.status_label}
                                            </Badge>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <Link
                            href="/kerja-sama/calon-mitra"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Kelola Kerja Sama</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* KPI 4: Tren Kinerja */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Penyelesaian Pesanan
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
                            <TrendingUp className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-2xl font-bold tracking-tight">
                                {ordersStats.completed_paid}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                Pesanan selesai &amp; lunas dibayar
                            </p>
                        </div>

                        <div className="pt-2 border-t space-y-1.5 text-[11px]">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground truncate">Tingkat Selesai</span>
                                <span className="font-semibold text-foreground shrink-0">
                                    {ordersStats.total > 0
                                        ? Math.round((ordersStats.completed_paid / ordersStats.total) * 100)
                                        : 0}
                                    %
                                </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                    className="h-full rounded-full bg-emerald-500"
                                    style={{
                                        width: `${ordersStats.total > 0 ? Math.min(100, Math.round((ordersStats.completed_paid / ordersStats.total) * 100)) : 0}%`,
                                    }}
                                />
                            </div>
                        </div>

                        <Link
                            href="/purchase-order"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Lihat Riwayat Pesanan</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>
            </div>

            {/* Pintasan Modul */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {QUICK_MODULES.map((mod) => (
                    <Link
                        key={mod.href + mod.title}
                        href={mod.href}
                        className="group flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-card p-3.5 shadow-2xs transition-all hover:border-primary/40 hover:shadow-sm"
                    >
                        <div className="flex items-center justify-between">
                            <div
                                className={cn(
                                    'flex size-8 items-center justify-center rounded-lg',
                                    mod.tone,
                                )}
                            >
                                <mod.icon className="size-4" />
                            </div>
                            <ArrowUpRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-foreground">{mod.title}</p>
                            <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                                {mod.description}
                            </p>
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}
