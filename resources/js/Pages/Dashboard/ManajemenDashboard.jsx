import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    Boxes,
    ClipboardCheck,
    Handshake,
    Scale,
} from 'lucide-react';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';
import { cn } from '@/lib/utils';

function formatDateTime(isoString) {
    if (!isoString) {
        return '-';
    }

    try {
        const date = new Date(isoString);
        return new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(date);
    } catch {
        return isoString;
    }
}

function formatQty(val, unit = 'kg') {
    const num = Number(val ?? 0);
    const formatted = new Intl.NumberFormat('id-ID', {
        maximumFractionDigits: 2,
    }).format(num);
    return `${formatted} ${unit}`;
}

export default function ManajemenDashboard({ userName, dashboard }) {
    const summary = dashboard?.summary ?? {};

    const disputesStats = summary.disputes ?? {
        total: 0,
        open: 0,
        in_mediation: 0,
        resolved: 0,
    };
    const partnershipsStats = summary.partnerships ?? {
        total: 0,
        agreed: 0,
        pending_incoming: 0,
        pending_outgoing: 0,
        blocked: 0,
        invitations_pending: 0,
    };
    const qcStats = summary.qc_inspections ?? {
        total_receipts: 0,
        in_transit_orders: 0,
        accepted_items: 0,
        rejected_items: 0,
    };
    const commoditiesStats = summary.commodities ?? {
        global_active_total: 0,
        tenant_active: 0,
        custom_tolerance_count: 0,
        active_purchase_orders: 0,
    };

    const activeDisputes = Array.isArray(dashboard?.active_disputes)
        ? dashboard.active_disputes
        : [];
    const vendorPartnerships = Array.isArray(dashboard?.vendor_partnerships)
        ? dashboard.vendor_partnerships
        : [];
    const recentQcRejections = Array.isArray(dashboard?.recent_qc_rejections)
        ? dashboard.recent_qc_rejections
        : [];
    const tenantCommodities = Array.isArray(dashboard?.tenant_commodities)
        ? dashboard.tenant_commodities
        : [];
    const monthlyTrend = Array.isArray(dashboard?.monthly_trend)
        ? dashboard.monthly_trend
        : [];

    const activeDisputesCount =
        (disputesStats.open ?? 0) + (disputesStats.in_mediation ?? 0);
    const disputeCategories = [
        (disputesStats.open ?? 0) > 0 && 'menunggu tinjauan awal',
        (disputesStats.in_mediation ?? 0) > 0 && 'dalam proses mediasi',
    ].filter(Boolean);
    const disputeSummaryLabel = disputeCategories.join(' dan ');
    const pendingPartnershipsCount =
        (partnershipsStats.pending_incoming ?? 0) +
        (partnershipsStats.pending_outgoing ?? 0);

    const maxMonthlyVal = Math.max(
        1,
        ...monthlyTrend.flatMap((m) => [
            m.purchase_orders_count ?? 0,
            m.qc_inspections_count ?? 0,
            m.disputes_count ?? 0,
        ])
    );

    return (
        <div className="flex flex-col gap-6 pb-8">
            {/* Header Manajemen */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Selamat Datang Kembali, {userName || 'Admin Manajemen'}!
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        Semoga hari Anda menyenangkan dalam menjaga kelancaran operasional dan
                        kemitraan perusahaan. Gunakan ringkasan ini untuk meninjau mediasi kendala
                        pada Log Sengketa, mengelola relasi kerja sama rekanan pemasok, serta
                        memantau batas toleransi susut komoditas di gudang.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button asChild size="sm" className="h-9 gap-1.5 whitespace-nowrap">
                        <Link href="/log-sengketa">
                            <Scale className="size-4 shrink-0" />
                            <span>Buka Log Sengketa</span>
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Banner Peringatan Sengketa Pengadaan Aktif */}
            {activeDisputesCount > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="size-4" />
                    </div>
                    <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                        Terdapat <strong>{activeDisputesCount} sengketa pengadaan aktif</strong>{' '}
                        yang memerlukan tindak lanjut ({disputeSummaryLabel}).
                    </p>
                </div>
            )}

            {/* 4 Kartu Ringkasan Utama Manajemen (2 Kolom x 2 Baris: KPI + Maks 3 Data Terbaru) */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* Kartu 1: Kendala & Log Sengketa (UC-18) */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Kendala &amp; Log Sengketa
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <Scale className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {disputesStats.total}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Kasus
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Total kasus sengketa tercatat
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Terbuka
                                    </span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {disputesStats.open}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Mediasi
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {disputesStats.in_mediation}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Selesai
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {disputesStats.resolved}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Antrean Sengketa Aktif
                                </p>
                                {activeDisputes.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Tidak ada sengketa pengadaan yang sedang terbuka.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {activeDisputes.slice(0, 3).map((dispute) => {
                                            const isOpen = dispute.status === 'terbuka';
                                            return (
                                                <Link
                                                    key={dispute.uuid}
                                                    href={`/log-sengketa/${dispute.uuid}`}
                                                    className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                                >
                                                    <div className="min-w-0 flex-1 space-y-0.5">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="font-semibold text-foreground shrink-0">
                                                                {dispute.po_number}
                                                            </span>
                                                            <Badge
                                                                className={cn(
                                                                    'text-[10px] px-1.5 py-0 shrink-0',
                                                                    isOpen
                                                                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                                                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
                                                                )}
                                                            >
                                                                {dispute.status_label}
                                                            </Badge>
                                                        </div>
                                                        <span className="text-[11px] text-muted-foreground truncate block">
                                                            {dispute.vendor_name} •{' '}
                                                            {dispute.trigger_type_label}
                                                        </span>
                                                    </div>
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary shrink-0 whitespace-nowrap">
                                                        <span>Tinjau</span>
                                                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                                                    </span>
                                                </Link>
                                            );
                                        })}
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

                {/* Kartu 2: Kemitraan & Rekanan Vendor (UC-10, UC-19, UC-20) */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Mitra Rekanan Vendor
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
                                        {partnershipsStats.total}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Mitra
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Relasi mitra • {partnershipsStats.invitations_pending} undangan
                                    aktif
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Sepakat
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {partnershipsStats.agreed}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Menunggu
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {pendingPartnershipsCount}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Diblokir
                                    </span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {partnershipsStats.blocked}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Rekanan Vendor Terbaru
                                </p>
                                {vendorPartnerships.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada relasi kemitraan vendor terdaftar.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {vendorPartnerships.slice(0, 3).map((partner) => {
                                            const isBlocked = partner.status === 'blocked';
                                            const isPending = partner.status === 'pending';
                                            const isAgreed = partner.status === 'agreed';

                                            return (
                                                <Link
                                                    key={partner.uuid}
                                                    href="/master/vendor"
                                                    className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                                >
                                                    <div className="min-w-0 flex-1 space-y-0.5">
                                                        <span className="font-semibold text-foreground truncate block">
                                                            {partner.vendor_name}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground truncate block">
                                                            {partner.vendor_email || '-'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <Badge
                                                            className={cn(
                                                                'text-[10px] px-1.5 py-0',
                                                                isAgreed &&
                                                                    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
                                                                isPending &&
                                                                    'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
                                                                isBlocked &&
                                                                    'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30',
                                                            )}
                                                        >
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

                {/* Kartu 3: Inspeksi QC Gudang & Laporan Kerusakan (UC-15) */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Inspeksi Fisik QC
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <ClipboardCheck className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {qcStats.total_receipts}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Berita Acara
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Total berita acara pemeriksaan QC
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Lolos
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {qcStats.accepted_items}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Ditolak
                                    </span>
                                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                                        {qcStats.rejected_items}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Transit
                                    </span>
                                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                                        {qcStats.in_transit_orders}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Penolakan Barang QC Terbaru
                                </p>
                                {recentQcRejections.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada penolakan barang hasil inspeksi QC.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {recentQcRejections.slice(0, 3).map((item) => (
                                            <Link
                                                key={item.uuid}
                                                href={`/inspeksi-qc/laporan-kerusakan/${item.uuid}`}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {item.commodity_name}
                                                        </span>
                                                        <Badge
                                                            variant="outline"
                                                            className="text-[10px] px-1.5 py-0 shrink-0"
                                                        >
                                                            {item.po_number}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {item.vendor_name} • Diterima{' '}
                                                        {formatQty(
                                                            item.received_quantity,
                                                            item.unit,
                                                        )}
                                                    </span>
                                                </div>
                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary shrink-0 whitespace-nowrap">
                                                    <span>Bukti</span>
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
                                href="/inspeksi-qc"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                {/* Kartu 4: Komoditas & Toleransi Susut Tenant (UC-09, FR-35) */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Komoditas &amp; Toleransi Susut
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
                            <Boxes className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {commoditiesStats.tenant_active}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Komoditas
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Komoditas aktif untuk pengadaan PO
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Katalog
                                    </span>
                                    <span className="font-semibold text-foreground">
                                        {commoditiesStats.global_active_total}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Khusus
                                    </span>
                                    <span className="font-semibold text-violet-600 dark:text-violet-400">
                                        {commoditiesStats.custom_tolerance_count}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Standar
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {Math.max(
                                            0,
                                            (commoditiesStats.tenant_active ?? 0) -
                                                (commoditiesStats.custom_tolerance_count ?? 0),
                                        )}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Konfigurasi Komoditas Tenant
                                </p>
                                {tenantCommodities.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada katalog komoditas global terdaftar.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {tenantCommodities.slice(0, 3).map((com) => {
                                            const skuText = com.sku ? String(com.sku).trim() : '';
                                            const toleranceVal = Number(
                                                com.effective_shrinkage_tolerance ?? 0,
                                            );

                                            return (
                                                <Link
                                                    key={com.uuid}
                                                    href="/master/komoditas"
                                                    className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                                >
                                                    <div className="min-w-0 flex-1 space-y-0.5">
                                                        <span className="font-semibold text-foreground truncate block">
                                                            {com.name}
                                                            {skuText ? ` (${skuText})` : ''}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground truncate block">
                                                            Toleransi susut: {toleranceVal}% •{' '}
                                                            {com.category_name}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <Badge
                                                            className={cn(
                                                                'text-[10px] px-1.5 py-0',
                                                                com.is_active_for_tenant
                                                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                                                    : 'bg-muted text-muted-foreground border-border',
                                                            )}
                                                        >
                                                            {com.is_active_for_tenant
                                                                ? 'Aktif'
                                                                : 'Nonaktif'}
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
                                href="/master/komoditas"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Grafik Tren Operasional 6 Bulan Terakhir */}
            <Card className="border-border/80 shadow-xs">
                <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2">
                    <div>
                        <CardTitle className="text-base">
                            Tren Pengadaan, Inspeksi QC &amp; Sengketa (6 Bulan Terakhir)
                        </CardTitle>
                        <CardDescription className="text-xs">
                            Volume aktivitas Purchase Order, pemeriksaan fisik gudang, dan
                            pembukaan sengketa perusahaan Anda per bulan.
                        </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1.5">
                            <span className="size-2.5 rounded-xs bg-emerald-500" />
                            <span className="text-muted-foreground">Purchase Order</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <span className="size-2.5 rounded-xs bg-sky-500" />
                            <span className="text-muted-foreground">Inspeksi QC</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <span className="size-2.5 rounded-xs bg-amber-500" />
                            <span className="text-muted-foreground">Sengketa</span>
                        </span>
                    </div>
                </CardHeader>
                <CardContent className="pt-4">
                    <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-[215px] pt-6 pb-3 px-3 rounded-xl border bg-muted/15">
                        {monthlyTrend.map((item) => {
                            const poPct = Math.round(
                                ((item.purchase_orders_count ?? 0) / maxMonthlyVal) * 100,
                            );
                            const qcPct = Math.round(
                                ((item.qc_inspections_count ?? 0) / maxMonthlyVal) * 100,
                            );
                            const disputePct = Math.round(
                                ((item.disputes_count ?? 0) / maxMonthlyVal) * 100,
                            );

                            return (
                                <div
                                    key={item.month_key}
                                    className="flex flex-col items-center h-full justify-end gap-2"
                                >
                                    <div className="flex items-end justify-center gap-1.5 sm:gap-2 w-full h-[145px]">
                                        <div className="flex flex-col items-center justify-end h-full w-3.5 sm:w-4">
                                            <span className="text-[10px] font-medium leading-none tabular-nums text-muted-foreground mb-1.5 shrink-0">
                                                {item.purchase_orders_count || 0}
                                            </span>
                                            <div className="w-full flex-1 flex items-end">
                                                <div
                                                    style={{
                                                        height: `${Math.max(6, poPct)}%`,
                                                    }}
                                                    title={`Purchase Order: ${item.purchase_orders_count}`}
                                                    className="w-full rounded-t-sm bg-emerald-500 transition-all"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex flex-col items-center justify-end h-full w-3.5 sm:w-4">
                                            <span className="text-[10px] font-medium leading-none tabular-nums text-muted-foreground mb-1.5 shrink-0">
                                                {item.qc_inspections_count || 0}
                                            </span>
                                            <div className="w-full flex-1 flex items-end">
                                                <div
                                                    style={{
                                                        height: `${Math.max(6, qcPct)}%`,
                                                    }}
                                                    title={`Inspeksi QC: ${item.qc_inspections_count}`}
                                                    className="w-full rounded-t-sm bg-sky-500 transition-all"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex flex-col items-center justify-end h-full w-3.5 sm:w-4">
                                            <span className="text-[10px] font-medium leading-none tabular-nums text-muted-foreground mb-1.5 shrink-0">
                                                {item.disputes_count || 0}
                                            </span>
                                            <div className="w-full flex-1 flex items-end">
                                                <div
                                                    style={{
                                                        height: `${Math.max(6, disputePct)}%`,
                                                    }}
                                                    title={`Sengketa: ${item.disputes_count}`}
                                                    className="w-full rounded-t-sm bg-amber-500 transition-all"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <span className="text-[11px] font-medium text-muted-foreground truncate">
                                        {item.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
