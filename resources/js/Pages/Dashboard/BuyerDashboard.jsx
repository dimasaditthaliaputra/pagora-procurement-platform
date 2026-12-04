import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    CheckCircle2,
    ClipboardCheck,
    Handshake,
    Plus,
    Receipt,
    Scale,
    ShoppingCart,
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
        case 'draft':
        case 'menunggu_tanggapan':
        case 'negosiasi':
            return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
        case 'sengketa':
            return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
        case 'dibatalkan':
            return 'bg-muted text-muted-foreground border-border';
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

const QUICK_MODULES = [
    {
        title: 'Purchase Order',
        description: 'Buat & kelola pesanan pengadaan',
        href: '/purchase-order',
        icon: ShoppingCart,
        tone: 'text-sky-600 dark:text-sky-400 bg-sky-500/10',
    },
    {
        title: 'Verifikasi Tagihan',
        description: '3-Way Matching & pembayaran invoice',
        href: '/verifikasi-tagihan',
        icon: Receipt,
        tone: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    },
    {
        title: 'Dashboard Analitik',
        description: 'Pantau harga pagu & tren komoditas',
        href: '/analitik-harga',
        icon: TrendingUp,
        tone: 'text-violet-600 dark:text-violet-400 bg-violet-500/10',
    },
    {
        title: 'Pengiriman Logistik',
        description: 'Pantau armada & jadwal pengiriman PO',
        href: '/pengiriman',
        icon: Truck,
        tone: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
    },
    {
        title: 'Inspeksi Fisik QC',
        description: 'Hasil penerimaan & laporan kerusakan',
        href: '/inspeksi-qc',
        icon: ClipboardCheck,
        tone: 'text-teal-600 dark:text-teal-400 bg-teal-500/10',
    },
    {
        title: 'Log Sengketa',
        description: 'Pantau & kelola sengketa aktif',
        href: '/log-sengketa',
        icon: Scale,
        tone: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
    },
];

export default function BuyerDashboard({ userName, dashboard }) {
    const summary = dashboard?.summary ?? {};

    const ordersStats = summary.orders ?? {
        total: 0,
        draft_negotiation: 0,
        in_execution: 0,
        pending_payment: 0,
        completed_paid: 0,
        disputed: 0,
    };
    const invoicesStats = summary.invoices ?? {
        pending: 0,
        matched: 0,
        mismatched: 0,
        total_invoiced_amount: 0,
    };
    const disputesStats = summary.disputes ?? { active: 0 };
    const partnershipsStats = summary.partnerships ?? { active: 0 };

    const recentPurchaseOrders = Array.isArray(dashboard?.recent_purchase_orders)
        ? dashboard.recent_purchase_orders
        : [];
    const pendingInvoices = Array.isArray(dashboard?.pending_invoices)
        ? dashboard.pending_invoices
        : [];
    const activeDisputes = Array.isArray(dashboard?.active_disputes)
        ? dashboard.active_disputes
        : [];

    const totalAttentionItems =
        Number(invoicesStats.pending || 0) +
        Number(invoicesStats.mismatched || 0) +
        Number(disputesStats.active || 0);
    const attentionCategories = [
        invoicesStats.pending > 0 && 'verifikasi tagihan',
        invoicesStats.mismatched > 0 && 'tagihan selisih',
        disputesStats.active > 0 && 'sengketa aktif',
    ].filter(Boolean);
    const attentionSummaryLabel =
        attentionCategories.length <= 1
            ? attentionCategories[0] || ''
            : attentionCategories.length === 2
              ? `${attentionCategories[0]} dan ${attentionCategories[1]}`
              : `${attentionCategories.slice(0, -1).join(', ')}, dan ${attentionCategories[attentionCategories.length - 1]}`;

    return (
        <div className="flex flex-col gap-6 pb-8">
            {/* Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Selamat Datang Kembali, {userName || 'Purchasing'}!
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground text-justify">
                        Selamat bertugas mengelola pengadaan dan keuangan perusahaan hari ini. Anda
                        dapat menyusun Purchase Order baru berpedoman pada Harga Pagu terkini,
                        mengawal negosiasi harga bersama vendor, hingga memverifikasi dan melunasi
                        tagihan yang telah lolos pemeriksaan gudang.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button asChild size="sm" className="h-9 gap-1.5">
                        <Link href="/purchase-order/create">
                            <Plus className="size-4" />
                            <span>Buat Purchase Order</span>
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Banner Perhatian Pengadaan & Tagihan */}
            {totalAttentionItems > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="size-4" />
                    </div>
                    <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                        Terdapat <strong>{totalAttentionItems} item pengadaan</strong> yang
                        memerlukan tindak lanjut ({attentionSummaryLabel}).
                    </p>
                </div>
            )}

            {/* 4 Kartu Ringkasan Utama (2 Kolom x 2 Baris: KPI + Maks 3 Data Terbaru) */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* Kartu 1: Purchase Order */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Purchase Order
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <ShoppingCart className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3.5">
                        <div className="space-y-3">
                            <div className="min-w-0">
                                <div className="text-2xl font-bold tracking-tight">
                                    {ordersStats.total}
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Total PO • {ordersStats.pending_payment} siap dibayar
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-2 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2.5 py-1.5">
                                    <span className="text-muted-foreground block truncate">
                                        Negosiasi
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {ordersStats.draft_negotiation}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2.5 py-1.5">
                                    <span className="text-muted-foreground block truncate">
                                        Berjalan
                                    </span>
                                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                                        {ordersStats.in_execution}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2.5 py-1.5">
                                    <span className="text-muted-foreground block truncate">
                                        Lunas
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {ordersStats.completed_paid}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Purchase Order Terbaru
                                </p>
                                {recentPurchaseOrders.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada dokumen Purchase Order.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {recentPurchaseOrders.slice(0, 3).map((po) => (
                                            <Link
                                                key={po.uuid}
                                                href={`/purchase-order/${po.uuid}`}
                                                className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {po.po_number}
                                                        </span>
                                                        <Badge
                                                            className={cn(
                                                                'text-[10px] px-1.5 py-0 border shrink-0',
                                                                getPoStatusClass(po.status),
                                                            )}
                                                        >
                                                            {po.status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {po.vendor_name} • {formatDate(po.created_at)}
                                                    </span>
                                                </div>
                                                <span className="font-semibold text-foreground shrink-0">
                                                    {formatCompactCurrency(po.total_amount)}
                                                </span>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <Link
                            href="/purchase-order"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Kelola Purchase Order</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* Kartu 2: Tagihan & 3-Way Matching */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Tagihan &amp; 3-Way Matching
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Receipt className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3.5">
                        <div className="space-y-3">
                            <div className="min-w-0">
                                <div className="text-2xl font-bold tracking-tight">
                                    {formatCompactCurrency(invoicesStats.total_invoiced_amount)}
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Total nilai tagihan vendor masuk
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-2 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2.5 py-1.5">
                                    <span className="text-muted-foreground block truncate">
                                        Menunggu
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {invoicesStats.pending}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2.5 py-1.5">
                                    <span className="text-muted-foreground block truncate">
                                        Sesuai
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {invoicesStats.matched}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2.5 py-1.5">
                                    <span className="text-muted-foreground block truncate">
                                        Selisih
                                    </span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {invoicesStats.mismatched}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Antrean Verifikasi Tagihan
                                </p>
                                {pendingInvoices.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Tidak ada tagihan yang menunggu verifikasi.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {pendingInvoices.slice(0, 3).map((invoice) => (
                                            <Link
                                                key={invoice.uuid}
                                                href={`/verifikasi-tagihan/${invoice.uuid}`}
                                                className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {invoice.invoice_number}
                                                        </span>
                                                        <Badge
                                                            className={cn(
                                                                'text-[10px] px-1.5 py-0 border shrink-0',
                                                                getMatchingStatusClass(
                                                                    invoice.matching_status,
                                                                ),
                                                            )}
                                                        >
                                                            {invoice.matching_status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {invoice.vendor_name} • PO: {invoice.po_number}
                                                    </span>
                                                </div>
                                                <span className="font-semibold text-foreground shrink-0">
                                                    {formatCompactCurrency(invoice.amount)}
                                                </span>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <Link
                            href="/verifikasi-tagihan"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Verifikasi Tagihan</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* Kartu 3: Sengketa Pengadaan */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Sengketa Pengadaan
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            <Scale className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3.5">
                        <div className="space-y-3">
                            <div className="min-w-0">
                                <div className="text-2xl font-bold tracking-tight">
                                    {disputesStats.active}
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Kasus sengketa pengadaan aktif
                                </p>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Daftar Sengketa Aktif
                                </p>
                                {activeDisputes.length === 0 ? (
                                    <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-4 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                                        <CheckCircle2 className="size-3.5 shrink-0" />
                                        <span>Seluruh transaksi berjalan lancar tanpa sengketa.</span>
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {activeDisputes.slice(0, 3).map((dispute) => (
                                            <Link
                                                key={dispute.uuid}
                                                href={`/log-sengketa/${dispute.uuid}`}
                                                className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {dispute.po_number}
                                                        </span>
                                                        <Badge className="text-[10px] px-1.5 py-0 shrink-0 bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30">
                                                            {dispute.status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {dispute.vendor_name}
                                                    </span>
                                                </div>
                                                <span className="text-[11px] font-semibold text-primary shrink-0">
                                                    Tinjau →
                                                </span>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <Link
                            href="/log-sengketa"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Kelola Sengketa</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* Kartu 4: Vendor Mitra Aktif */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Vendor Mitra Aktif
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                            <Handshake className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3.5">
                        <div className="space-y-3">
                            <div className="min-w-0">
                                <div className="text-2xl font-bold tracking-tight">
                                    {partnershipsStats.active}
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Pemasok dengan kemitraan aktif
                                </p>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Kesiapan Pengadaan Mitra
                                </p>
                                <div className="rounded-lg border border-border/60 bg-muted/25 px-3 py-3 text-xs text-muted-foreground leading-relaxed">
                                    Hanya rekanan pemasok dengan status kemitraan aktif yang dapat
                                    dipilih saat menerbitkan dokumen Purchase Order baru beserta
                                    acuan Harga Pagu komoditas.
                                </div>
                            </div>
                        </div>

                        <Link
                            href="/purchase-order/create"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Buat PO ke Mitra Aktif</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>
            </div>

            {/* Pintasan Modul */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
