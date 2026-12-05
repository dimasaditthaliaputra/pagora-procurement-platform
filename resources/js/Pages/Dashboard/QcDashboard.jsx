import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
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

const QUICK_MODULES = [
    {
        title: 'Inspeksi & Penerimaan QC',
        description: 'Catat & inspeksi fisik barang masuk dari vendor',
        href: '/inspeksi-qc',
        icon: ClipboardCheck,
        tone: 'text-sky-600 dark:text-sky-400 bg-sky-500/10',
    },
    {
        title: 'Laporan Kerusakan Barang',
        description: 'Riwayat item ditolak & bukti kerusakan QC',
        href: '/inspeksi-qc/laporan-kerusakan',
        icon: PackageX,
        tone: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
    },
    {
        title: 'Pengiriman Logistik',
        description: 'Pantau armada & jadwal kedatangan barang',
        href: '/pengiriman',
        icon: Truck,
        tone: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
    },
];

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
                        Selamat Datang Kembali, {userName || 'QC Gudang'}!
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground text-justify">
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

            {/* 4 KPI Utama */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* KPI 1: PO Dalam Pengiriman */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Dalam Pengiriman
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <Truck className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-2xl font-bold tracking-tight">
                                {inspectionsStats.in_transit_orders}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                PO sedang dalam perjalanan logistik
                            </p>
                        </div>

                        <div className="pt-2 border-t space-y-1.5">
                            <p className="text-[11px] font-medium text-muted-foreground">Pengiriman Menunggu Inspeksi</p>
                            {pendingDeliveries.length === 0 ? (
                                <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Tidak ada pengiriman aktif saat ini.</div>
                            ) : (
                                <div className="space-y-1.5">
                                    {pendingDeliveries.slice(0, 3).map((po) => (
                                        <Link
                                            key={po.uuid}
                                            href={'/inspeksi-qc/create?po=' + po.uuid}
                                            className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="font-semibold text-foreground truncate">{po.po_number}</span>
                                                    <Badge className={cn('text-[10px] px-1.5 py-0 border shrink-0', getPoStatusClass(po.status))}>
                                                        {po.status_label}
                                                    </Badge>
                                                </div>
                                                <span className="text-[11px] text-muted-foreground truncate block">{po.vendor_name}</span>
                                            </div>
                                            <span className="text-[11px] font-semibold text-primary shrink-0">Inspeksi →</span>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>

                        <Link
                            href="/inspeksi-qc/pesanan-in-transit"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Lihat Antrean In Transit</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* KPI 2: Total Penerimaan */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Total Penerimaan
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                            <ClipboardCheck className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-2xl font-bold tracking-tight">
                                {inspectionsStats.total_receipts}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                Dokumen berita acara penerimaan
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 pt-2 border-t text-[11px]">
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Selesai</span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                    {inspectionsStats.completed_receipts}
                                </span>
                            </div>
                            <div className="rounded-md bg-muted/50 px-2 py-1.5">
                                <span className="text-muted-foreground block truncate">Menunggu</span>
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                    {inspectionsStats.pending_receipts}
                                </span>
                            </div>
                        </div>

                        <div className="pt-2 border-t space-y-1.5">
                            <p className="text-[11px] font-medium text-muted-foreground">Riwayat Inspeksi Terbaru</p>
                            {recentInspections.length === 0 ? (
                                <div className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Belum ada riwayat inspeksi.</div>
                            ) : (
                                <div className="space-y-1.5">
                                    {recentInspections.slice(0, 3).map((receipt) => (
                                        <Link
                                            key={receipt.uuid}
                                            href={'/inspeksi-qc/' + receipt.uuid}
                                            className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs transition-colors hover:bg-muted/50"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="font-semibold text-foreground truncate">{receipt.po_number}</span>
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
                                                    {receipt.vendor_name} • {receipt.inspector_name}
                                                </span>
                                            </div>
                                            <span className="text-[11px] text-muted-foreground shrink-0">{formatDate(receipt.inspected_at)}</span>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                        <Link
                            href="/inspeksi-qc"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Riwayat Penerimaan</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* KPI 3: Item Diterima */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Item Diterima
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <PackageCheck className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-2xl font-bold tracking-tight">
                                {inspectionsStats.accepted_items}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                dari {inspectionsStats.total_items_inspected} item diperiksa
                            </p>
                        </div>

                        <div className="pt-2 border-t space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground truncate">Kelulusan QC</span>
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

                        <Link
                            href="/inspeksi-qc"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Detail Inspeksi</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>

                {/* KPI 4: Item Ditolak */}
                <Card className="border-border/80 shadow-xs flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Item Ditolak
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            <PackageX className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-2xl font-bold tracking-tight">
                                {inspectionsStats.rejected_items}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                Item gagal lulus inspeksi QC
                            </p>
                        </div>

                        <div className="pt-2 border-t">
                            <div className="rounded-md bg-muted/50 px-2.5 py-2 text-[11px]">
                                {inspectionsStats.rejected_items === 0 ? (
                                    <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-medium">
                                        <CheckCircle2 className="size-3.5 shrink-0" />
                                        <span className="truncate">Seluruh item lolos inspeksi</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-medium">
                                        <XCircle className="size-3.5 shrink-0" />
                                        <span className="truncate">Diteruskan ke laporan kerusakan</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <Link
                            href="/inspeksi-qc/laporan-kerusakan"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <span>Lihat Laporan Kerusakan</span>
                            <ArrowUpRight className="size-3.5" />
                        </Link>
                    </CardContent>
                </Card>
            </div>

            {/* Pintasan Modul */}
            <div className="grid gap-3 sm:grid-cols-3">
                {QUICK_MODULES.map((mod) => (
                    <Link
                        key={mod.href + mod.title}
                        href={mod.href}
                        className="group flex items-center gap-4 rounded-xl border border-border/80 bg-card p-4 shadow-2xs transition-all hover:border-primary/40 hover:shadow-sm"
                    >
                        <div
                            className={cn(
                                'flex size-10 shrink-0 items-center justify-center rounded-lg',
                                mod.tone,
                            )}
                        >
                            <mod.icon className="size-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-foreground">{mod.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{mod.description}</p>
                        </div>
                        <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
                    </Link>
                ))}
            </div>
        </div>
    );
}
