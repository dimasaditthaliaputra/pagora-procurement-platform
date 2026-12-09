import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    CheckCircle2,
    Handshake,
    Plus,
    Receipt,
    Scale,
    ShoppingCart,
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
    const disputesStats = summary.disputes ?? {
        active: 0,
        awaiting_response: 0,
        in_mediation: 0,
        resolved: 0,
    };
    const partnershipsStats = summary.partnerships ?? {
        active: 0,
        pending: 0,
        blocked: 0,
    };

    const recentPurchaseOrders = Array.isArray(dashboard?.recent_purchase_orders)
        ? dashboard.recent_purchase_orders
        : [];
    const pendingInvoices = Array.isArray(dashboard?.pending_invoices)
        ? dashboard.pending_invoices
        : [];
    const activeDisputes = Array.isArray(dashboard?.active_disputes)
        ? dashboard.active_disputes
        : [];
    const activePartnerships = Array.isArray(dashboard?.active_partnerships)
        ? dashboard.active_partnerships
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
                    <p className="text-sm leading-relaxed text-muted-foreground">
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

            {/* 4 Kartu Ringkasan Utama (Grid 2x2) */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* Kartu 1: Purchase Order */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Purchase Order
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <ShoppingCart className="size-4" />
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
                                        Dokumen PO
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    {ordersStats.pending_payment} pesanan siap dibayar
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Negosiasi
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {ordersStats.draft_negotiation}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Berjalan
                                    </span>
                                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                                        {ordersStats.in_execution}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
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
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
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
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="font-semibold text-foreground">
                                                        {formatCompactCurrency(po.total_amount)}
                                                    </span>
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

                {/* Kartu 2: Tagihan & 3-Way Matching */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Tagihan &amp; 3-Way Matching
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Receipt className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="text-2xl font-bold tracking-tight">
                                    {formatCompactCurrency(invoicesStats.total_invoiced_amount)}
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Total nilai tagihan vendor masuk
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Menunggu
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {invoicesStats.pending}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Sesuai
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {invoicesStats.matched}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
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
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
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
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="font-semibold text-foreground">
                                                        {formatCompactCurrency(invoice.amount)}
                                                    </span>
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
                                href="/verifikasi-tagihan"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                {/* Kartu 3: Sengketa Pengadaan */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Sengketa Pengadaan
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
                                        {disputesStats.active}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Kasus
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Kasus sengketa pengadaan aktif
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Menunggu Tanggapan
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {disputesStats.awaiting_response ?? 0}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Dalam Mediasi
                                    </span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {disputesStats.in_mediation ?? 0}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Selesai
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {disputesStats.resolved ?? 0}
                                    </span>
                                </div>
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
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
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
                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary shrink-0 whitespace-nowrap">
                                                    <span>Tinjau</span>
                                                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                                                </span>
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

                {/* Kartu 4: Vendor Mitra Aktif */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Vendor Mitra Aktif
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                            <Handshake className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {partnershipsStats.active}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Mitra
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Pemasok dengan kemitraan aktif
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Aktif
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {partnershipsStats.active}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Menunggu
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {partnershipsStats.pending ?? 0}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Diblokir
                                    </span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {partnershipsStats.blocked ?? 0}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Daftar Rekanan Pemasok Aktif
                                </p>
                                {activePartnerships.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada vendor dengan kemitraan aktif.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {activePartnerships.slice(0, 3).map((partner) => {
                                            const categoryLabel =
                                                Array.isArray(partner.categories) &&
                                                partner.categories.length > 0
                                                    ? partner.categories.slice(0, 2).join(', ') +
                                                      (partner.categories.length > 2
                                                          ? ` (+${partner.categories.length - 2})`
                                                          : '')
                                                    : 'Semua komoditas';

                                            return (
                                                <Link
                                                    key={partner.uuid}
                                                    href="/master/vendor"
                                                    className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                                >
                                                    <div className="min-w-0 flex-1 space-y-0.5">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-semibold text-foreground truncate">
                                                                {partner.vendor_name}
                                                            </span>
                                                            {partner.business_entity && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="text-[10px] px-1.5 py-0 uppercase shrink-0"
                                                                >
                                                                    {partner.business_entity}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <span className="text-[11px] text-muted-foreground truncate block">
                                                            {categoryLabel}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <Badge className="text-[10px] px-1.5 py-0 border bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                                                            {partner.status_label}
                                                        </Badge>
                                                        <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                                                    </div>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pt-2 border-t mt-auto">
                            <Link
                                href="/master/vendor"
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
