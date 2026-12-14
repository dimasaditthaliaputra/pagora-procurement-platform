import { useLayoutEffect, useRef } from 'react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    Bell,
    Building2,
    ChartLine,
    ChevronsUpDown,
    ClipboardCheck,
    FileText,
    LayoutDashboard,
    PanelLeft,
    Receipt,
    Scale,
    Search,
    Signal,
    Sun,
    Truck,
    Users,
    Wifi,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/Components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';

const PREVIEW_NAV_GROUPS = [
    {
        label: 'Menu Utama',
        items: [{ title: 'Dashboard', icon: LayoutDashboard, active: true }],
    },
    {
        label: 'Pengadaan & Operasional',
        items: [
            { title: 'Purchase Order', icon: FileText },
            { title: 'Pengiriman', icon: Truck },
            { title: 'Inspeksi QC', icon: ClipboardCheck },
            { title: 'Verifikasi Tagihan', icon: Receipt },
            { title: 'Log Sengketa', icon: Scale },
        ],
    },
    {
        label: 'Manajemen',
        items: [
            { title: 'Rekanan Vendor', icon: Building2 },
            { title: 'Pengguna', icon: Users },
        ],
    },
];

const PREVIEW_PURCHASE_ORDERS = [
    {
        number: 'PO-2026-0018',
        status: 'Draft',
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700',
        subtitle: 'CV Mitra Agro Sejahtera • 13 Des 2026',
        amount: 'Rp 977.250',
    },
    {
        number: 'PO-2026-0017',
        status: 'Negosiasi',
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700',
        subtitle: 'CV Mitra Agro Sejahtera • 13 Des 2026',
        amount: 'Rp 894.012',
    },
    {
        number: 'PO-2026-0016',
        status: 'Draft',
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700',
        subtitle: 'CV Mitra Agro Sejahtera • 13 Des 2026',
        amount: 'Rp 4,5 Jt',
    },
];

const PREVIEW_INVOICES = [
    {
        number: 'INV-2026-0017',
        status: 'Menunggu Verifikasi',
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700',
        subtitle: 'PT Sumber Pangan Utama • PO: PO-2026-0007',
        amount: 'Rp 12,9 Jt',
    },
    {
        number: 'INV-2026-0019',
        status: 'Tidak Sesuai',
        badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-700',
        subtitle: 'CV Mitra Agro Sejahtera • PO: PO-2026-0009',
        amount: 'Rp 3,5 Jt',
    },
    {
        number: 'INV-2026-0022',
        status: 'Sesuai',
        badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700',
        subtitle: 'CV Mitra Agro Sejahtera • PO: PO-2026-0012',
        amount: 'Rp 10,2 Jt',
    },
];

const LAPTOP_SCREEN = { width: 1280, viewportClassName: 'aspect-[1280/800]', canvasClassName: 'h-[800px] w-[1280px]' };
const PHONE_SCREEN = { width: 390, viewportClassName: 'aspect-[390/844]', canvasClassName: 'h-[844px] w-[390px]' };
const PREVIEW_USER = 'Budi Prasetyo';
const PREVIEW_COMPANY = 'PT Pagora Nusantara';

/**
 * Renders `children` at a real screen size and scales it to the available width,
 * so the app UI keeps its exact layout and stays sharp on every breakpoint.
 */
function ScaledScreen({ design, className, children }) {
    const viewportRef = useRef(null);
    const canvasRef = useRef(null);

    useLayoutEffect(() => {
        const viewport = viewportRef.current;
        const applyScale = () => {
            canvasRef.current.style.transform = `scale(${viewport.clientWidth / design.width})`;
        };

        applyScale();
        const observer = new ResizeObserver(applyScale);
        observer.observe(viewport);

        return () => observer.disconnect();
    }, [design.width]);

    return (
        <div ref={viewportRef} className={cn('relative w-full overflow-hidden', design.viewportClassName, className)}>
            <div ref={canvasRef} className={cn('app-screen-light absolute top-0 left-0 origin-top-left', design.canvasClassName)}>
                {children}
            </div>
        </div>
    );
}

/** Header bar mirroring DashboardLayout: sidebar trigger, separator and dashboard tab switcher. */
function AppHeader({ compact = false }) {
    return (
        <header className={cn('flex shrink-0 items-center gap-2 border-b border-border/40 px-4', compact ? 'h-13' : 'h-14')}>
            <PanelLeft className="size-4 shrink-0 text-foreground" />
            <span className="mx-1.5 h-4 w-px bg-border" />
            <div className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/50 p-1">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-background px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs whitespace-nowrap">
                    <LayoutDashboard className="size-3.5 shrink-0" />
                    <span>Dashboard</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground whitespace-nowrap">
                    <ChartLine className="size-3.5 shrink-0" />
                    <span>Dashboard Analitik</span>
                </span>
            </div>
        </header>
    );
}

/** Desktop sidebar mirroring AppSidebar: brand header, company badge, search, grouped menu, and user footer. */
function AppSidebarPreview({ appName, logoUrl }) {
    return (
        <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800/80 bg-zinc-950 text-zinc-100">
            <div className="border-b border-zinc-800/80 px-4 py-4">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex aspect-square size-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white p-1.5">
                            <img src={logoUrl} alt="" className="size-full object-contain" />
                        </span>
                        <div className="grid min-w-0 leading-tight">
                            <span className="truncate text-base font-bold tracking-tight text-white">{appName}</span>
                            <span className="truncate text-[11px] font-medium text-zinc-400">E-Procurement</span>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 text-zinc-400">
                        <span className="grid size-7 place-items-center rounded-md">
                            <Sun className="size-4 text-amber-400" />
                        </span>
                        <span className="relative grid size-7 place-items-center rounded-md">
                            <Bell className="size-4 text-zinc-300" />
                            <span className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-emerald-500 text-[9px] font-bold text-white">
                                6
                            </span>
                        </span>
                    </div>
                </div>

                <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-zinc-800/90 bg-zinc-900/70 px-2.5 py-2">
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
                        <Building2 className="size-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                        <p className="text-[10px] font-medium tracking-wider text-zinc-400 uppercase">Perusahaan</p>
                        <p className="truncate text-xs font-semibold text-zinc-100">{PREVIEW_COMPANY}</p>
                    </div>
                </div>

                <div className="relative mt-2.5">
                    <Search className="absolute top-2.5 left-3 size-4 text-zinc-500" />
                    <div className="flex h-9 items-center rounded-lg border border-zinc-800 bg-zinc-900/90 pl-9 text-xs text-zinc-500">
                        Cari menu...
                    </div>
                </div>
            </div>

            <div className="flex-1 space-y-4 overflow-hidden px-3 py-3">
                {PREVIEW_NAV_GROUPS.map((group) => (
                    <div key={group.label}>
                        <p className="px-2 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                            {group.label}
                        </p>
                        <ul className="mt-1.5 flex flex-col gap-0.5">
                            {group.items.map((item) => (
                                <li
                                    key={item.title}
                                    className={cn(
                                        'flex h-9 items-center gap-3 rounded-lg px-3 text-[13px]',
                                        item.active
                                            ? 'border border-white/10 bg-white/12 font-semibold text-white'
                                            : 'text-zinc-400',
                                    )}
                                >
                                    <item.icon className={cn('size-4 shrink-0', item.active ? 'text-white' : 'text-zinc-400')} />
                                    <span className="truncate">{item.title}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>

            <div className="border-t border-zinc-800/80 p-3">
                <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-zinc-700 bg-zinc-800 text-xs font-bold text-white">
                        BP
                    </span>
                    <div className="min-w-0 flex-1 leading-tight">
                        <p className="truncate text-xs font-semibold text-white">{PREVIEW_USER}</p>
                        <p className="truncate text-[11px] text-zinc-400">owner@pagoranusantara.id</p>
                    </div>
                    <ChevronsUpDown className="size-4 shrink-0 text-zinc-500" />
                </div>
            </div>
        </aside>
    );
}

/** Executive dashboard preview mirroring OwnerDashboard for both desktop and mobile device frames. */
function DashboardPreviewContent({ layout = 'desktop' }) {
    const isMobile = layout === 'mobile';
    const visiblePoItems = isMobile ? PREVIEW_PURCHASE_ORDERS.slice(0, 2) : PREVIEW_PURCHASE_ORDERS;
    const visibleInvoiceItems = isMobile ? PREVIEW_INVOICES.slice(0, 2) : PREVIEW_INVOICES;

    return (
        <div className={cn('flex flex-col', isMobile ? 'gap-3.5' : 'gap-5')}>
            <div className="min-w-0 space-y-1">
                <h2 className={cn('font-bold tracking-tight text-foreground', isMobile ? 'text-lg leading-snug' : 'text-2xl')}>
                    Selamat Datang Kembali, {PREVIEW_USER}!
                </h2>
                <p className={cn('leading-relaxed text-muted-foreground', isMobile ? 'text-xs line-clamp-3' : 'text-sm')}>
                    Semoga aktivitas bisnis Anda berjalan lancar hari ini. Melalui halaman ini, Anda dapat memantau kesehatan
                    pengadaan perusahaan secara menyeluruh, mulai dari memantau progres Purchase Order, meninjau kecocokan
                    verifikasi tagihan 3-Way Matching, hingga mengawasi mutu penerimaan gudang dan penyelesaian sengketa.
                </p>
            </div>

            <div className={cn('flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10', isMobile ? 'px-3 py-2.5' : 'px-4 py-3')}>
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700">
                    <AlertTriangle className="size-4" />
                </div>
                <p className={cn('leading-relaxed text-amber-950', isMobile ? 'text-[11px]' : 'text-sm')}>
                    Terdapat <strong>5 item operasional</strong> yang memerlukan tindak lanjut (verifikasi tagihan, tagihan selisih, antrean inspeksi, dan sengketa aktif).
                </p>
            </div>

            <div className={cn('grid gap-4', isMobile ? 'grid-cols-1' : 'grid-cols-2')}>
                {/* Kartu 1: Purchase Order & Nilai */}
                <Card className="flex flex-col justify-between border-border/80 shadow-xs">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="truncate text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                            Purchase Order &amp; Nilai
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <FileText className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">17</span>
                                    <span className="text-sm font-medium text-muted-foreground">Dokumen PO</span>
                                </div>
                                <p className="truncate text-xs text-muted-foreground">Total nilai disepakati Rp 91,9 Jt</p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 border-t pt-2 text-[11px]">
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="block truncate text-muted-foreground">Negosiasi</span>
                                    <span className="font-semibold text-amber-600">7</span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="block truncate text-muted-foreground">Berjalan</span>
                                    <span className="font-semibold text-sky-600">5</span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="block truncate text-muted-foreground">Lunas</span>
                                    <span className="font-semibold text-emerald-600">1</span>
                                </div>
                            </div>

                            <div className="space-y-1.5 border-t pt-2">
                                <p className="text-[11px] font-medium text-muted-foreground">Purchase Order Terbaru</p>
                                <div className="space-y-1.5">
                                    {visiblePoItems.map((po) => (
                                        <div
                                            key={po.number}
                                            className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs"
                                        >
                                            <div className="min-w-0 flex-1 space-y-0.5">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="truncate font-semibold text-foreground">{po.number}</span>
                                                    <Badge variant="outline" className={cn('shrink-0 px-1.5 py-0 text-[10px]', po.badgeClass)}>
                                                        {po.status}
                                                    </Badge>
                                                </div>
                                                <span className="block truncate text-[11px] text-muted-foreground">{po.subtitle}</span>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                <span className="font-semibold text-foreground tabular-nums">{po.amount}</span>
                                                <ArrowRight className="size-3.5 text-muted-foreground" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="mt-auto border-t pt-2">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </span>
                        </div>
                    </CardContent>
                </Card>

                {/* Kartu 2: Tagihan & 3-Way Matching */}
                <Card className="flex flex-col justify-between border-border/80 shadow-xs">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
                        <CardTitle className="truncate text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                            Tagihan &amp; 3-Way Matching
                        </CardTitle>
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600">
                            <Receipt className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col justify-between gap-2.5 pt-0">
                        <div className="flex flex-col gap-2.5">
                            <div className="space-y-0.5">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold tracking-tight">4</span>
                                    <span className="text-sm font-medium text-muted-foreground">Tagihan</span>
                                </div>
                                <p className="truncate text-xs text-muted-foreground">Total nilai tagihan Rp 33,1 Jt</p>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 border-t pt-2 text-[11px]">
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="block truncate text-muted-foreground">Menunggu</span>
                                    <span className="font-semibold text-amber-600">1</span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="block truncate text-muted-foreground">Sesuai</span>
                                    <span className="font-semibold text-emerald-600">2</span>
                                </div>
                                <div className="rounded-md bg-muted/60 px-2 py-1">
                                    <span className="block truncate text-muted-foreground">Selisih</span>
                                    <span className="font-semibold text-rose-600">1</span>
                                </div>
                            </div>

                            <div className="space-y-1.5 border-t pt-2">
                                <p className="text-[11px] font-medium text-muted-foreground">Tagihan Vendor Terbaru</p>
                                <div className="space-y-1.5">
                                    {visibleInvoiceItems.map((inv) => (
                                        <div
                                            key={inv.number}
                                            className="flex items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs"
                                        >
                                            <div className="min-w-0 flex-1 space-y-0.5">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="truncate font-semibold text-foreground">{inv.number}</span>
                                                    <Badge variant="outline" className={cn('shrink-0 px-1.5 py-0 text-[10px]', inv.badgeClass)}>
                                                        {inv.status}
                                                    </Badge>
                                                </div>
                                                <span className="block truncate text-[11px] text-muted-foreground">{inv.subtitle}</span>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                <span className="font-semibold text-foreground tabular-nums">{inv.amount}</span>
                                                <ArrowRight className="size-3.5 text-muted-foreground" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="mt-auto border-t pt-2">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                                <span>Lihat Selengkapnya</span>
                                <ArrowUpRight className="size-3.5" />
                            </span>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

function DesktopDashboardScreen({ appName, logoUrl }) {
    return (
        <div className="flex h-full bg-background text-foreground">
            <AppSidebarPreview appName={appName} logoUrl={logoUrl} />
            <div className="flex min-w-0 flex-1 flex-col">
                <AppHeader />
                <div className="flex-1 overflow-hidden p-5">
                    <DashboardPreviewContent layout="desktop" />
                </div>
            </div>
        </div>
    );
}

function MobileDashboardScreen() {
    return (
        <div className="flex h-full flex-col bg-background text-foreground">
            <div className="flex items-center justify-between px-7 pt-4 pb-1 text-[15px] font-semibold">
                <span>09.41</span>
                <span className="flex items-center gap-1.5">
                    <Signal className="size-4" />
                    <Wifi className="size-4" />
                    <span className="h-3 w-6 rounded-[4px] border border-foreground p-[1.5px]">
                        <span className="block h-full w-3/4 rounded-[2px] bg-foreground" />
                    </span>
                </span>
            </div>
            <div className="mt-4">
                <AppHeader compact />
            </div>
            <div className="flex-1 overflow-hidden p-3.5">
                <DashboardPreviewContent layout="mobile" />
            </div>
        </div>
    );
}

/** Laptop with a thin bezel, camera notch, hinge base and a soft contact shadow. */
export function LaptopFrame({ appName, logoUrl, className }) {
    return (
        <div className={cn('relative', className)}>
            <div className="relative rounded-t-[18px] bg-[#0f0f0c] p-[1.4%] pb-[2.2%] shadow-[0_0_0_1px_#2a2a24,inset_0_0_0_1px_#3a3a33,0_24px_48px_-24px_#14140f33]">
                <span className="absolute top-[0.55%] left-1/2 size-[5px] -translate-x-1/2 rounded-full bg-[#2c2c27]" aria-hidden="true" />
                <ScaledScreen design={LAPTOP_SCREEN} className="rounded-[6px]">
                    <DesktopDashboardScreen appName={appName} logoUrl={logoUrl} />
                </ScaledScreen>
            </div>
            <span
                aria-hidden="true"
                className="absolute inset-x-[4%] -bottom-5 h-10 rounded-[50%] bg-brand-offblack/20 blur-2xl desk:-bottom-7 desk:h-14"
            />
            <div className="relative -mx-[7%] h-[12px] rounded-b-[16px] bg-gradient-to-b from-[#e4e4de] via-[#c9c9c2] to-[#8f8f88] shadow-soft-md desk:h-[16px]">
                <span className="absolute top-0 left-1/2 h-[5px] w-[16%] -translate-x-1/2 rounded-b-[8px] bg-[#a9a9a2]" aria-hidden="true" />
            </div>
        </div>
    );
}

/** Smartphone with side buttons and a dynamic-island cutout, showing the mobile dashboard. */
export function PhoneFrame({ className }) {
    return (
        <div className={cn('relative', className)}>
            <span className="absolute top-[22%] -left-[3px] h-[8%] w-[3px] rounded-l bg-[#2a2a24]" aria-hidden="true" />
            <span className="absolute top-[32%] -left-[3px] h-[8%] w-[3px] rounded-l bg-[#2a2a24]" aria-hidden="true" />
            <span className="absolute top-[26%] -right-[3px] h-[12%] w-[3px] rounded-r bg-[#2a2a24]" aria-hidden="true" />
            <div className="rounded-[18%/8.5%] bg-[#0f0f0c] p-[3.5%] shadow-[0_0_0_1px_#2a2a24,inset_0_0_0_1px_#3a3a33,0_2px_4px_#14140f0f,0_20px_40px_-12px_#14140f33]">
                <div className="relative overflow-hidden rounded-[15%/7%]">
                    <span
                        className="absolute top-[1.6%] left-1/2 z-10 h-[4%] w-[30%] -translate-x-1/2 rounded-full bg-[#0f0f0c]"
                        aria-hidden="true"
                    />
                    <ScaledScreen design={PHONE_SCREEN}>
                        <MobileDashboardScreen />
                    </ScaledScreen>
                </div>
            </div>
        </div>
    );
}
