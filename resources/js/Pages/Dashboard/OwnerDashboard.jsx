import React from 'react';
import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    FileText,
    Handshake,
    Receipt,
    Users,
} from 'lucide-react';
import { Badge } from '@/Components/ui/badge';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';

function formatNumber(value) {
    return new Intl.NumberFormat('id-ID').format(Number(value || 0));
}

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
        return `Rp ${(num / 1_000_000_000).toLocaleString('id-ID', {
            maximumFractionDigits: 2,
        })} M`;
    }
    if (num >= 1_000_000) {
        return `Rp ${(num / 1_000_000).toLocaleString('id-ID', {
            maximumFractionDigits: 1,
        })} Jt`;
    }
    return formatCurrency(num);
}

function formatDate(isoString) {
    if (!isoString) {
        return '-';
    }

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

function getPoStatusBadgeClass(status) {
    switch (status) {
        case 'lunas':
        case 'diterima_gudang':
        case 'disepakati':
            return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
        case 'dalam_pengiriman':
        case 'partially_received':
        case 'ready_to_pay':
        case 'ditagih':
            return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
        case 'negosiasi':
        case 'menunggu_tanggapan':
        case 'draft':
            return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
        case 'sengketa':
        case 'dibatalkan':
            return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
        default:
            return 'border-border bg-muted text-muted-foreground';
    }
}

function getMatchingBadgeClass(status) {
    switch (status) {
        case 'matched':
            return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
        case 'mismatched':
            return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
        default:
            return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
    }
}

function getRoleBadgeClass(role) {
    switch (role) {
        case 'owner':
            return 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300';
        case 'manajemen':
            return 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300';
        case 'purchasing':
            return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
        case 'qc_gudang':
            return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
        default:
            return 'border-border bg-muted text-muted-foreground';
    }
}

export default function OwnerDashboard({ userName, dashboard }) {
    const company = dashboard?.company ?? null;
    const summary = dashboard?.summary ?? {};
    const procurementStats = summary?.procurement ?? {};
    const invoiceStats = summary?.invoices ?? {};
    const employeeStats = summary?.employees ?? {};
    const governanceStats = summary?.governance ?? {};

    const recentPurchaseOrders = Array.isArray(dashboard?.recent_purchase_orders)
        ? dashboard.recent_purchase_orders
        : [];
    const recentInvoices = Array.isArray(dashboard?.recent_invoices)
        ? dashboard.recent_invoices
        : [];
    const internalTeam = Array.isArray(dashboard?.internal_team)
        ? dashboard.internal_team
        : [];
    const activeDisputes = Array.isArray(dashboard?.active_disputes)
        ? dashboard.active_disputes
        : [];
    const monthlyTrend = Array.isArray(dashboard?.monthly_trend)
        ? dashboard.monthly_trend
        : [];

    const pendingInvoicesCount = Number(invoiceStats.pending || 0);
    const mismatchedInvoicesCount = Number(invoiceStats.mismatched || 0);
    const activeDisputesCount = Number(governanceStats.disputes_active || 0);
    const inTransitQcCount = Number(governanceStats.qc_in_transit || 0);

    const totalAttentionItems =
        pendingInvoicesCount +
        mismatchedInvoicesCount +
        inTransitQcCount +
        activeDisputesCount;
    const hasAttentionItems = totalAttentionItems > 0;
    const attentionCategories = [
        pendingInvoicesCount > 0 && 'verifikasi tagihan',
        mismatchedInvoicesCount > 0 && 'tagihan selisih',
        inTransitQcCount > 0 && 'antrean inspeksi',
        activeDisputesCount > 0 && 'sengketa aktif',
    ].filter(Boolean);
    const attentionSummaryLabel =
        attentionCategories.length <= 1
            ? attentionCategories[0] || ''
            : attentionCategories.length === 2
              ? `${attentionCategories[0]} dan ${attentionCategories[1]}`
              : `${attentionCategories.slice(0, -1).join(', ')}, dan ${attentionCategories[attentionCategories.length - 1]}`;

    const maxMonthlyCount = Math.max(
        1,
        ...monthlyTrend.map((m) =>
            Math.max(
                Number(m.purchase_orders_count || 0),
                Number(m.invoices_count || 0),
                Number(m.qc_inspections_count || 0),
            ),
        ),
    );

    return (
        <div className="space-y-6 pb-8">
            {/* Header Eksekutif Owner */}
            <div className="min-w-0 space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight">
                    Selamat Datang Kembali, {userName || 'Owner'}!
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                    Semoga aktivitas bisnis Anda berjalan lancar hari ini. Melalui halaman ini,
                    Anda dapat memantau kesehatan pengadaan perusahaan secara menyeluruh, mulai dari
                    memantau progres Purchase Order, meninjau kecocokan verifikasi tagihan 3-Way
                    Matching, hingga mengawasi mutu penerimaan gudang dan penyelesaian sengketa.
                </p>
            </div>

            {/* Banner Perhatian Eksekutif */}
            {hasAttentionItems && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="size-4" />
                    </div>
                    <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                        Terdapat{' '}
                        <strong>{formatNumber(totalAttentionItems)} item operasional</strong> yang
                        memerlukan tindak lanjut ({attentionSummaryLabel}).
                    </p>
                </div>
            )}

            {/* 4 Kartu Ringkasan Utama Owner (2 Kolom x 2 Baris: KPI + Maks 3 Data Terbaru) */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* Kartu 1: Siklus Pengadaan & Purchase Order Terbaru (UC-12) */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Purchase Order &amp; Nilai
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <FileText className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {formatNumber(procurementStats.total_orders)}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Dokumen PO
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Total nilai disepakati{' '}
                                    {formatCompactCurrency(procurementStats.total_agreed_value)}
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Negosiasi
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {formatNumber(procurementStats.draft_and_negotiation)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Berjalan
                                    </span>
                                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                                        {formatNumber(procurementStats.in_execution)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Lunas
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {formatNumber(procurementStats.completed_paid)}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Purchase Order Terbaru
                                </p>
                                {recentPurchaseOrders.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada dokumen Purchase Order tercatat.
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
                                                            variant="outline"
                                                            className={`text-[10px] px-1.5 py-0 shrink-0 ${getPoStatusBadgeClass(
                                                                po.status,
                                                            )}`}
                                                        >
                                                            {po.status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {po.vendor_name} •{' '}
                                                        {formatDate(po.tanggal_po || po.created_at)}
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

                {/* Kartu 2: Tagihan & 3-Way Matching Terbaru (UC-17) */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Tagihan &amp; 3-Way Matching
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <Receipt className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {formatNumber(invoiceStats.total)}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Tagihan
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Total nilai tagihan{' '}
                                    {formatCompactCurrency(invoiceStats.total_invoiced_amount)}
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Menunggu
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {formatNumber(invoiceStats.pending)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Sesuai
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {formatNumber(invoiceStats.matched)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Selisih
                                    </span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {formatNumber(invoiceStats.mismatched)}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Tagihan Vendor Terbaru
                                </p>
                                {recentInvoices.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada tagihan masuk dari vendor.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {recentInvoices.slice(0, 3).map((inv) => (
                                            <Link
                                                key={inv.uuid}
                                                href={`/verifikasi-tagihan/${inv.uuid}`}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {inv.invoice_number}
                                                        </span>
                                                        <Badge
                                                            variant="outline"
                                                            className={`text-[10px] px-1.5 py-0 shrink-0 ${getMatchingBadgeClass(
                                                                inv.matching_status,
                                                            )}`}
                                                        >
                                                            {inv.matching_status_label}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {inv.vendor_name} • PO: {inv.po_number}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="font-semibold text-foreground">
                                                        {formatCompactCurrency(inv.amount)}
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

                {/* Kartu 3: Tim & Anggota Internal Perusahaan (UC-08) */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Anggota Internal Tenant
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
                            <Users className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {formatNumber(employeeStats.active)}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        / {formatNumber(employeeStats.total)} Akun
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Akun pegawai internal aktif
                                </p>
                            </div>

                            <div className="grid grid-cols-4 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Owner
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {formatNumber(employeeStats.owner_count)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Manajemen
                                    </span>
                                    <span className="font-semibold text-violet-600 dark:text-violet-400">
                                        {formatNumber(employeeStats.manajemen_count)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Purchasing
                                    </span>
                                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                                        {formatNumber(employeeStats.purchasing_count)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">QC</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {formatNumber(employeeStats.qc_gudang_count)}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Daftar Staf Internal
                                </p>
                                {internalTeam.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada anggota internal lain terdaftar.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {internalTeam.slice(0, 3).map((member) => (
                                            <Link
                                                key={member.uuid}
                                                href="/manajemen/pengguna"
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {member.name}
                                                        </span>
                                                        <span
                                                            className={`size-1.5 rounded-full shrink-0 ${
                                                                member.is_active
                                                                    ? 'bg-emerald-500'
                                                                    : 'bg-zinc-400'
                                                            }`}
                                                            title={
                                                                member.is_active
                                                                    ? 'Akun Aktif'
                                                                    : 'Nonaktif'
                                                            }
                                                        />
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {member.email}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <Badge
                                                        variant="outline"
                                                        className={`text-[10px] px-2 py-0 ${getRoleBadgeClass(
                                                            member.role,
                                                        )}`}
                                                    >
                                                        {member.role_label}
                                                    </Badge>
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
                                href="/manajemen/pengguna"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                {/* Kartu 4: Mitra Vendor, QC Gudang & Sengketa Aktif (UC-10, UC-15, UC-18) */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Mitra, QC &amp; Sengketa
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Handshake className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {formatNumber(governanceStats.partnerships_agreed)}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Mitra
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Mitra vendor aktif bekerja sama
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        QC Lolos
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {formatNumber(governanceStats.qc_accepted_items)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        QC Ditolak
                                    </span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {formatNumber(governanceStats.qc_rejected_items)}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Sengketa
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {formatNumber(activeDisputesCount)}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Sengketa Pengadaan Aktif
                                </p>
                                {activeDisputes.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Tidak ada sengketa terbuka (
                                        {formatNumber(governanceStats.disputes_resolved)} kasus
                                        telah selesai).
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {activeDisputes.slice(0, 3).map((d) => (
                                            <Link
                                                key={d.uuid}
                                                href={`/log-sengketa/${d.uuid}`}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <span className="font-semibold text-foreground truncate block">
                                                        {d.po_number} • {d.vendor_name}
                                                    </span>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {d.trigger_type_label}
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

            {/* Tren Eksekusi 6 Bulan & Identitas Perusahaan */}
            <Card className="border-border/80 shadow-xs">
                <CardHeader className="pb-3">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle className="text-base font-semibold">
                                Tren Eksekusi Pengadaan &amp; Tagihan (6 Bulan Terakhir)
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Perbandingan bulanan dokumen PO, berita acara inspeksi QC,
                                tagihan masuk, dan nilai transaksi PO.
                            </CardDescription>
                        </div>
                        <div className="flex items-center gap-3 text-xs pt-1 sm:pt-0">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-primary" />
                                PO
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-emerald-500" />
                                QC
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-sky-500" />
                                Invoice
                            </span>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid gap-3 md:grid-cols-2">
                        {monthlyTrend.map((bucket) => {
                            const poPct = Math.round(
                                (Number(bucket.purchase_orders_count || 0) / maxMonthlyCount) *
                                    100,
                            );
                            const qcPct = Math.round(
                                (Number(bucket.qc_inspections_count || 0) / maxMonthlyCount) *
                                    100,
                            );
                            const invPct = Math.round(
                                (Number(bucket.invoices_count || 0) / maxMonthlyCount) * 100,
                            );

                            return (
                                <div
                                    key={bucket.month_key}
                                    className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-2"
                                >
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold">{bucket.label}</span>
                                        <div className="flex flex-wrap items-center gap-2.5 text-muted-foreground">
                                            <span>
                                                <strong className="text-foreground">
                                                    {formatNumber(bucket.purchase_orders_count)}
                                                </strong>{' '}
                                                PO
                                            </span>
                                            <span>
                                                <strong className="text-emerald-600 dark:text-emerald-400">
                                                    {formatNumber(bucket.qc_inspections_count)}
                                                </strong>{' '}
                                                QC
                                            </span>
                                            <span>
                                                <strong className="text-sky-600 dark:text-sky-400">
                                                    {formatNumber(bucket.invoices_count)}
                                                </strong>{' '}
                                                Inv
                                            </span>
                                            <Badge
                                                variant="outline"
                                                className="text-[10px] font-mono px-1.5 py-0"
                                            >
                                                {formatCompactCurrency(bucket.po_value)}
                                            </Badge>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-primary transition-all"
                                                style={{
                                                    width: `${Math.max(
                                                        poPct,
                                                        bucket.purchase_orders_count > 0 ? 10 : 0,
                                                    )}%`,
                                                }}
                                            />
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-emerald-500 transition-all"
                                                style={{
                                                    width: `${Math.max(
                                                        qcPct,
                                                        bucket.qc_inspections_count > 0 ? 10 : 0,
                                                    )}%`,
                                                }}
                                            />
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-sky-500 transition-all"
                                                style={{
                                                    width: `${Math.max(
                                                        invPct,
                                                        bucket.invoices_count > 0 ? 10 : 0,
                                                    )}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                </CardContent>
            </Card>
        </div>
    );
}
