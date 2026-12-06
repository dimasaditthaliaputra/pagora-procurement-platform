import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    CheckCircle2,
    ClipboardCheck,
    PackageCheck,
    PackageX,
    Truck,
    XCircle,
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

function formatDate(isoString) {
    if (!isoString) return '-';
    try {
        return new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(new Date(isoString));
    } catch {
        return '-';
    }
}

function getPoStatusClass(status) {
    switch (status) {
        case 'dalam_pengiriman':
            return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
        case 'partially_received':
            return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
        case 'diterima_gudang':
            return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
        default:
            return 'bg-muted/50 text-muted-foreground border-border';
    }
}

export default function QcDashboard({ userName, dashboard }) {
    const summary = dashboard?.summary ?? {};

    const inspectionsStats = summary.inspections ?? {
        total_receipts: 0,
        pending_receipts: 0,
        completed_receipts: 0,
        in_transit_orders: 0,
        accepted_items: 0,
        rejected_items: 0,
        total_items_inspected: 0,
        acceptance_rate: 0,
    };

    const pendingDeliveries = Array.isArray(dashboard?.pending_deliveries)
        ? dashboard.pending_deliveries
        : [];
    const recentInspections = Array.isArray(dashboard?.recent_inspections)
        ? dashboard.recent_inspections
        : [];

    return (
        <div className="flex flex-col gap-6 pb-8">
            {/* Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Selamat Datang Kembali, {userName || 'Petugas QC Gudang'}!
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        Selamat bertugas memastikan mutu setiap komoditas yang tiba di gudang hari
                        ini. Pantau jadwal armada pengiriman yang sedang menuju lokasi, catat hasil
                        pemeriksaan fisik beserta dokumentasi foto, dan pastikan kuantitas barang
                        sesuai kesepakatan pesanan.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button asChild size="sm" className="h-9 gap-1.5">
                        <Link href="/inspeksi-qc/create">
                            <ClipboardCheck className="size-4" />
                            <span>Inspeksi Barang</span>
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Banner pengiriman menunggu inspeksi */}
            {inspectionsStats.pending_receipts > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="size-4" />
                    </div>
                    <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                        Terdapat{' '}
                        <strong>{inspectionsStats.pending_receipts} pengiriman barang</strong> di
                        gudang yang memerlukan tindak lanjut pemeriksaan kualitas.
                    </p>
                </div>
            )}

            {/* 4 KPI Utama (Grid 2x2) */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* KPI 1: PO Dalam Pengiriman */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Dalam Pengiriman
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <Truck className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {inspectionsStats.in_transit_orders}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Pengiriman
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    PO sedang dalam perjalanan atau menunggu inspeksi
                                </p>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Pengiriman Menunggu Inspeksi
                                </p>
                                {pendingDeliveries.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Tidak ada pengiriman aktif saat ini.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {pendingDeliveries.slice(0, 3).map((po) => (
                                            <Link
                                                key={po.uuid}
                                                href={'/inspeksi-qc/create?po=' + po.uuid}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="font-semibold text-foreground shrink-0">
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
                                                        {po.vendor_name}
                                                    </span>
                                                </div>
                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary shrink-0 whitespace-nowrap">
                                                    <span>Inspeksi</span>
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
                                href="/pengiriman"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                {/* KPI 2: Total Penerimaan */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Total Penerimaan
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                            <ClipboardCheck className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {inspectionsStats.total_receipts}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Berita Acara
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Dokumen berita acara penerimaan
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t text-[11px]">
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Selesai
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {inspectionsStats.completed_receipts}
                                    </span>
                                </div>
                                <div className="rounded-md bg-muted/50 px-2 py-1">
                                    <span className="text-muted-foreground block truncate">
                                        Menunggu
                                    </span>
                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                        {inspectionsStats.pending_receipts}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2 border-t space-y-1.5">
                                <p className="text-[11px] font-medium text-muted-foreground">
                                    Riwayat Inspeksi Terbaru
                                </p>
                                {recentInspections.length === 0 ? (
                                    <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                        Belum ada riwayat inspeksi.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {recentInspections.slice(0, 3).map((receipt) => (
                                            <Link
                                                key={receipt.uuid}
                                                href={'/inspeksi-qc/' + receipt.uuid}
                                                className="group flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="font-semibold text-foreground shrink-0">
                                                            {receipt.po_number}
                                                        </span>
                                                        {receipt.rejected_count > 0 ? (
                                                            <Badge className="text-[10px] px-1.5 py-0 shrink-0 bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30">
                                                                {receipt.rejected_count} Ditolak
                                                            </Badge>
                                                        ) : (
                                                            <Badge className="text-[10px] px-1.5 py-0 shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                                                                Semua Diterima
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {receipt.vendor_name} •{' '}
                                                        {receipt.inspector_name}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                                                        {formatDate(receipt.inspected_at)}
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
                                href="/inspeksi-qc"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                            >
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                {/* KPI 3: Item Diterima */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Item Diterima
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <PackageCheck className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {inspectionsStats.accepted_items}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Item
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    dari {inspectionsStats.total_items_inspected} item diperiksa
                                </p>
                            </div>

                            <div className="pt-2 border-t space-y-1.5 text-[11px]">
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground truncate">
                                        Kelulusan QC
                                    </span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                                        {inspectionsStats.acceptance_rate}%
                                    </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-emerald-500 transition-all"
                                        style={{
                                            width: `${Math.min(100, inspectionsStats.acceptance_rate)}%`,
                                        }}
                                    />
                                </div>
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

                {/* KPI 4: Item Ditolak */}
                <Card className="border-border/80 shadow-xs flex flex-col justify-between h-full">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Item Ditolak
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            <PackageX className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">
                                        {inspectionsStats.rejected_items}
                                    </span>
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Item
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    Item gagal lulus inspeksi QC
                                </p>
                            </div>

                            <div className="pt-2 border-t">
                                <div className="rounded-md bg-muted/50 px-2.5 py-1.5 text-[11px]">
                                    {inspectionsStats.rejected_items === 0 ? (
                                        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-medium">
                                            <CheckCircle2 className="size-3.5 shrink-0" />
                                            <span className="truncate">
                                                Seluruh item lolos inspeksi
                                            </span>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-medium">
                                            <XCircle className="size-3.5 shrink-0" />
                                            <span className="truncate">
                                                Diteruskan ke laporan kerusakan
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="pt-2 border-t mt-auto">
                            <Link
                                href="/inspeksi-qc/laporan-kerusakan"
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
