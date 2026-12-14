import { createContext, useContext } from 'react';
import {
    Building2,
    Camera,
    Check,
    CheckCircle2,
    CircleCheck,
    ClipboardCheck,
    FileCheck,
    FileText,
    Lock,
    MinusCircle,
    Scale,
    ShieldCheck,
    TrendingDown,
    Truck,
    UserRound,
    X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Illustrative product screens matching the actual PAGORA UI screens without screenshots.
 * Figures shown are sample values, not real data.
 */

const MockupVariantContext = createContext('window');

function MockupFrame({ title, subtitle, badge, children, className }) {
    const isWindow = useContext(MockupVariantContext) === 'window';

    return (
        <div
            className={cn(
                'flex h-full w-full flex-col overflow-hidden rounded-small border border-warm-80 bg-white text-brand-offblack',
                isWindow && 'shadow-soft-md',
                className,
            )}
        >
            <div className="flex items-center justify-between gap-2 border-b border-warm-80 px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                    {isWindow && (
                        <>
                            <span className="size-2 shrink-0 rounded-full bg-warm-80" />
                            <span className="size-2 shrink-0 rounded-full bg-warm-80" />
                            <span className="mr-1.5 size-2 shrink-0 rounded-full bg-warm-80" />
                        </>
                    )}
                    <div className="min-w-0">
                        <span className="block truncate text-[12px] font-semibold leading-tight">{title}</span>
                        {subtitle && <span className="block truncate text-[10px] text-warm-60">{subtitle}</span>}
                    </div>
                </div>
                {badge}
            </div>
            <div className="flex flex-1 flex-col gap-2.5 overflow-hidden p-3.5">{children}</div>
        </div>
    );
}

function StatusPill({ tone = 'neutral', children, className }) {
    const tones = {
        neutral: 'bg-brand-offwhite text-warm-50',
        positive: 'bg-positive-soft text-positive',
        negative: 'bg-negative-soft text-negative',
        caution: 'bg-caution-soft text-warm-50',
        sky: 'bg-sky-50 text-sky-700',
        lime: 'bg-brand-lime text-brand-offblack',
    };

    return (
        <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[10px] leading-none font-semibold whitespace-nowrap', tones[tone], className)}>
            {children}
        </span>
    );
}

/** Mirrors /analitik-harga (`AnalitikHarga/Index.jsx`): KPI StatCards + 90d history / 30d forecast chart. */
function PriceMockup() {
    const actual = '0,58 18,52 36,55 54,44 72,48 90,37 108,40 126,31';
    const forecast = '126,31 144,27 162,24 180,22';

    return (
        <MockupFrame
            title="Tren Harga & Harga Pagu"
            subtitle="PIHPS Bank Indonesia · Beras Medium (kg)"
            badge={<StatusPill tone="positive">Harga Pagu</StatusPill>}
        >
            <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xsmall border border-emerald-200 bg-emerald-50/70 px-2.5 py-2">
                    <p className="text-[10px] font-medium text-emerald-800">Harga Pagu</p>
                    <p className="mt-0.5 text-[13px] font-bold tracking-tight text-emerald-950 tabular-nums">Rp 13.450</p>
                    <p className="text-[9px] text-emerald-700">Prediksi + 5%</p>
                </div>
                <div className="rounded-xsmall border border-warm-80/70 bg-white px-2.5 py-2">
                    <p className="text-[10px] text-warm-60">Harga terakhir</p>
                    <p className="mt-0.5 text-[13px] font-bold tracking-tight tabular-nums">Rp 12.600</p>
                    <p className="text-[9px] text-warm-60">Per 12 Des 2026</p>
                </div>
                <div className="rounded-xsmall border border-warm-80/70 bg-white px-2.5 py-2">
                    <p className="text-[10px] text-warm-60">Prediksi 30 hari</p>
                    <p className="mt-0.5 text-[13px] font-bold tracking-tight tabular-nums">Rp 12.810</p>
                    <p className="text-[9px] text-warm-60">Regresi linier</p>
                </div>
            </div>

            <div className="flex flex-1 flex-col rounded-xsmall border border-warm-80/70 bg-brand-offwhite/50 p-2.5">
                <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold">Beras Medium</span>
                    <span className="text-warm-60">Riwayat 90 hari &amp; prediksi 30 hari</span>
                </div>
                <div className="relative mt-2 min-h-[82px] flex-1">
                    <svg
                        viewBox="0 0 180 72"
                        preserveAspectRatio="none"
                        className="absolute inset-0 size-full overflow-visible"
                        role="img"
                        aria-label="Grafik tren harga dan batas Harga Pagu"
                    >
                        <line x1="0" y1="16" x2="180" y2="16" stroke="#007d4b" strokeDasharray="4 4" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                        <polyline points={actual} fill="none" stroke="#14140f" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                        <polyline points={forecast} fill="none" stroke="#6e6e64" strokeWidth="2" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                    </svg>
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-[9px] text-warm-60">
                    <span className="flex items-center gap-1">
                        <span className="h-0.5 w-3 bg-brand-offblack" /> Harga BI
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="h-0.5 w-3 border-t border-dashed border-warm-60" /> Prediksi
                    </span>
                    <span className="flex items-center gap-1 text-positive">
                        <span className="h-0.5 w-3 border-t border-dashed border-positive" /> Batas Harga Pagu
                    </span>
                </div>
            </div>

            <p className="text-[10px] text-warm-60">
                Acuan internal Purchasing &amp; Owner saat menyusun dan menegosiasikan PO; tidak ditampilkan ke Vendor.
            </p>
        </MockupFrame>
    );
}

/** Mirrors /purchase-order/{id}/negosiasi (`Negosiasi.jsx` + `NegotiationMessage` + `NegotiationItemCard`). */
function NegotiationMockup() {
    const isWindow = useContext(MockupVariantContext) === 'window';

    if (!isWindow) {
        return (
            <MockupFrame title="Smart Negotiation Chat" badge={<StatusPill tone="caution">Negosiasi</StatusPill>}>
                <div className="flex flex-col gap-1.5 text-[11px]">
                    <div className="max-w-[85%] self-start rounded-small rounded-bl-[4px] bg-brand-offwhite px-2.5 py-1.5">
                        <p className="text-[10px] tracking-wide text-warm-60 uppercase">Tawaran Vendor · Gula Pasir</p>
                        <p className="font-medium tabular-nums">Rp 17.400 / kg</p>
                    </div>
                    <div className="max-w-[85%] self-end rounded-small rounded-br-[4px] bg-brand-offblack px-2.5 py-1.5 text-white">
                        <p className="text-[10px] tracking-wide text-white/70 uppercase">Ajuan Pembeli · Gula Pasir</p>
                        <p className="font-medium tabular-nums">Rp 17.000 / kg</p>
                        <p className="text-[10px] text-brand-lime">-1,2% dari Harga Pagu</p>
                    </div>
                </div>
                <div className="mt-auto flex flex-col gap-1.5 border-t border-warm-80 pt-2.5 text-[11px]">
                    {[
                        ['Gula Pasir', 'Disepakati', 'positive', false],
                        ['Minyak Goreng', 'Menunggu Vendor', 'caution', false],
                        ['Bawang Merah', 'Dikeluarkan', 'negative', true],
                    ].map(([item, status, tone, isRemoved]) => (
                        <div key={item} className="flex items-center justify-between gap-2">
                            <span className={cn(isRemoved && 'text-warm-60 line-through')}>{item}</span>
                            <StatusPill tone={tone}>{status}</StatusPill>
                        </div>
                    ))}
                </div>
            </MockupFrame>
        );
    }

    return (
        <MockupFrame
            title="Smart Negotiation Chat"
            subtitle="PO-2026-0017 · CV Mitra Agro Sejahtera · Sinkron otomatis"
            badge={<StatusPill tone="caution">Negosiasi</StatusPill>}
        >
            <div className="grid flex-1 grid-cols-[1.25fr_1fr] gap-2.5 overflow-hidden">
                {/* Panel Kiri: Riwayat Negosiasi Terstruktur */}
                <div className="flex flex-col gap-2 overflow-hidden rounded-xsmall border border-warm-80/70 bg-brand-offwhite/60 p-2.5">
                    <div className="border-b border-warm-80/60 pb-1.5">
                        <p className="text-[11px] font-semibold">Riwayat Negosiasi</p>
                        <p className="text-[9px] text-warm-60">Log pengajuan harga per item dan kesepakatan</p>
                    </div>

                    <div className="flex flex-1 flex-col gap-2 overflow-hidden text-[10px]">
                        <div className="flex items-start gap-1.5">
                            <span className="grid size-5 shrink-0 place-items-center rounded-full border border-sky-200 bg-sky-50 text-sky-700">
                                <Building2 className="size-3" />
                            </span>
                            <div className="rounded-xl rounded-tl-xs border border-warm-80/70 bg-white px-2.5 py-1.5">
                                <p className="text-[9px] text-warm-60 uppercase">Tawaran Vendor · Gula Pasir</p>
                                <p className="font-semibold tabular-nums">Rp 17.400 / kg</p>
                            </div>
                        </div>

                        <div className="ml-auto flex flex-row-reverse items-start gap-1.5">
                            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-offblack/10 text-brand-offblack">
                                <UserRound className="size-3" />
                            </span>
                            <div className="rounded-xl rounded-tr-xs bg-brand-offblack px-2.5 py-1.5 text-white">
                                <p className="text-[9px] text-white/70 uppercase">Ajuan Pembeli · Gula Pasir</p>
                                <p className="font-semibold tabular-nums">Rp 17.000 / kg</p>
                                <p className="flex items-center gap-1 text-[9px] text-brand-lime">
                                    <TrendingDown className="size-2.5" /> 1,2% di bawah Harga Pagu
                                </p>
                            </div>
                        </div>

                        <div className="mx-auto flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[9px] text-emerald-700">
                            <CheckCircle2 className="size-3 shrink-0" />
                            <span>Vendor menyetujui Rp 17.000 / kg untuk Gula Pasir · 09.24</span>
                        </div>

                        <div className="mx-auto flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[9px] text-rose-700">
                            <MinusCircle className="size-3 shrink-0" />
                            <span>Owner mengeluarkan Bawang Merah dari PO · 09.26</span>
                        </div>
                    </div>
                </div>

                {/* Panel Kanan: Item Pesanan */}
                <div className="flex flex-col gap-2 overflow-hidden rounded-xsmall border border-warm-80/70 bg-white p-2.5">
                    <div className="border-b border-warm-80/60 pb-1.5">
                        <p className="text-[11px] font-semibold">Item Pesanan</p>
                        <p className="text-[9px] text-warm-60">1 dari 2 item aktif disepakati</p>
                    </div>

                    <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/30 p-2 text-[10px]">
                        <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold">Gula Pasir</span>
                            <StatusPill tone="positive">Disepakati</StatusPill>
                        </div>
                        <div className="flex justify-between text-[9px] text-warm-60">
                            <span>Harga disepakati</span>
                            <span className="font-semibold text-brand-offblack tabular-nums">Rp 17.000 / kg</span>
                        </div>
                    </div>

                    <div className="space-y-1.5 rounded-lg border border-warm-80/80 p-2 text-[10px]">
                        <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold">Minyak Goreng</span>
                            <StatusPill tone="caution">Ditawar</StatusPill>
                        </div>
                        <div className="flex items-center justify-between text-[9px]">
                            <span className="text-warm-60">Ajuan Anda</span>
                            <span className="flex items-center gap-1 tabular-nums">
                                <span className="rounded bg-emerald-500/15 px-1 text-[8px] font-semibold text-emerald-700">-2,5%</span>
                                <span className="font-semibold">Rp 18.200</span>
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 pt-0.5 text-[9px] font-medium">
                            <span className="rounded border border-warm-80 py-1 text-center">Ajukan ulang</span>
                            <span className="rounded border border-rose-200 py-1 text-center text-rose-700">Keluarkan</span>
                        </div>
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-warm-80/60 pt-1.5 text-[10px] font-semibold">
                        <span>Total disepakati</span>
                        <span className="tabular-nums">Rp 8.500.000</span>
                    </div>
                </div>
            </div>
        </MockupFrame>
    );
}

/** Mirrors /pengiriman/{id} (`Pengiriman/Show.jsx`): 3-stage logistics stepper + Informasi Operasional Armada. */
function ShippingMockup() {
    const steps = [
        ['PO Disepakati', 'done'],
        ['Dalam Pengiriman', 'active'],
        ['Tiba di Tujuan', 'pending'],
    ];

    return (
        <MockupFrame
            title="Detail Pengiriman Logistik"
            subtitle="PO-2026-0014 · CV Mitra Agro Sejahtera"
            badge={<StatusPill tone="sky">Dalam Pengiriman</StatusPill>}
        >
            <div className="grid grid-cols-3 gap-1.5 rounded-xsmall bg-brand-offwhite p-2 text-[10px]">
                {steps.map(([label, state], idx) => (
                    <div key={label} className="flex items-center gap-1.5">
                        <span
                            className={cn(
                                'grid size-4 shrink-0 place-items-center rounded-full border text-[9px]',
                                state === 'done' && 'border-brand-offblack bg-brand-offblack text-white',
                                state === 'active' && 'border-sky-600 bg-sky-600 text-white',
                                state === 'pending' && 'border-warm-80 bg-white text-warm-60',
                            )}
                        >
                            {state === 'done' ? <Check className="size-2.5" /> : idx + 1}
                        </span>
                        <span className={cn('truncate', state === 'active' ? 'font-semibold text-brand-offblack' : 'text-warm-60')}>
                            {label}
                        </span>
                    </div>
                ))}
            </div>

            <div className="rounded-xsmall border border-warm-80/80 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold">
                    <Truck className="size-3.5 text-sky-600" />
                    Informasi Operasional Armada
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                    <div>
                        <span className="block text-[9px] text-warm-60">Jalur Pengiriman</span>
                        <span className="font-medium">Darat</span>
                    </div>
                    <div>
                        <span className="block text-[9px] text-warm-60">Perkiraan Tiba</span>
                        <span className="font-medium">18 Nov 2026</span>
                    </div>
                    <div>
                        <span className="block text-[9px] text-warm-60">Armada Ekspedisi</span>
                        <span className="font-medium">Wahana Express</span>
                    </div>
                    <div>
                        <span className="block text-[9px] text-warm-60">Nomor Plat Armada</span>
                        <span className="font-medium uppercase">L 5678 CD</span>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xsmall border border-warm-80/80 px-3 py-2 text-[11px]">
                <div className="flex items-center gap-2">
                    <Lock className="size-3.5 shrink-0 text-warm-60" />
                    <span className="text-warm-60">2 komoditas · Kuantitas PO terkunci</span>
                </div>
                <span className="rounded-md bg-brand-offblack px-2.5 py-1 text-[10px] font-medium text-white">
                    Konfirmasi Tiba
                </span>
            </div>
        </MockupFrame>
    );
}

/** Mirrors /inspeksi-qc/{id} (`InspeksiQc/Show.jsx`): plate check, accepted/rejected items, & photo evidence. */
function InspectionMockup() {
    return (
        <MockupFrame
            title="Hasil Inspeksi Penerimaan Barang"
            subtitle="PO-2026-0009 · CV Mitra Agro Sejahtera"
            badge={<StatusPill tone="negative">Terdapat Penolakan</StatusPill>}
        >
            <div className="grid grid-cols-2 gap-2 rounded-xsmall bg-brand-offwhite px-3 py-2 text-[10px]">
                <div>
                    <span className="block text-warm-60">Petugas Pemeriksa</span>
                    <span className="font-semibold">Siti Rahmawati</span>
                </div>
                <div>
                    <span className="block text-warm-60">Nomor Plat Dicocokkan</span>
                    <span className="inline-flex items-center gap-1 font-semibold uppercase">
                        L 5678 CD <CheckCircle2 className="size-3 text-positive" />
                    </span>
                </div>
            </div>

            <div className="space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-2 rounded-xsmall border border-warm-80/80 px-3 py-2">
                    <div className="min-w-0">
                        <p className="font-semibold leading-tight">Beras Premium</p>
                        <p className="text-[10px] text-warm-60 tabular-nums">Diterima: 500 dari 500 kg</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-[10px] font-medium text-positive">
                        <CircleCheck className="size-3.5" /> Disetujui
                    </span>
                </div>

                <div className="space-y-1 rounded-xsmall border border-rose-200 bg-rose-50/40 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <p className="font-semibold leading-tight">Cabai Merah</p>
                            <p className="text-[10px] text-warm-60 tabular-nums">Diterima: 150 dari 250 kg</p>
                        </div>
                        <span className="flex shrink-0 items-center gap-1 text-[10px] font-medium text-negative">
                            <X className="size-3.5" /> Ditolak
                        </span>
                    </div>
                    <p className="text-[10px] font-medium text-negative tabular-nums">
                        Selisih: 100 kg · Mutu Ditolak (kemasan lembap &amp; layu)
                    </p>
                </div>
            </div>

            <div className="mt-auto flex items-center justify-between gap-2 rounded-xsmall bg-negative-soft px-3 py-2 text-[10px] text-negative">
                <span className="flex items-center gap-1.5 font-medium">
                    <Camera className="size-3.5 shrink-0" />
                    Foto bukti QC tersimpan · Sengketa dibuka
                </span>
                <span className="flex items-center gap-1 rounded bg-white px-2 py-0.5 font-semibold text-brand-offblack">
                    <Scale className="size-2.5" /> Log Sengketa
                </span>
            </div>
        </MockupFrame>
    );
}

/** Mirrors /verifikasi-tagihan/{id} (`VerifikasiTagihan/Show.jsx`): PO + QC link + 3-document comparison table. */
function MatchingMockup() {
    return (
        <MockupFrame
            title="INV-2026-0022"
            subtitle="Pencocokan Tiga Dokumen · PO-2026-0012"
            badge={<StatusPill tone="positive">Sesuai</StatusPill>}
        >
            <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div className="rounded-xsmall border border-warm-80/70 bg-brand-offwhite/60 px-2.5 py-2">
                    <span className="block text-warm-60">Rincian Tagihan Vendor</span>
                    <span className="mt-0.5 block text-[12px] font-bold text-positive tabular-nums">Rp 10.200.000</span>
                </div>
                <div className="rounded-xsmall border border-warm-80/70 bg-brand-offwhite/60 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-1">
                        <span className="text-warm-60">Status PO</span>
                        <StatusPill tone="sky" className="px-1.5 py-0.5 text-[9px]">Siap Dibayar</StatusPill>
                    </div>
                    <span className="mt-1 inline-flex items-center gap-1 font-medium text-brand-offblack">
                        <ClipboardCheck className="size-3 text-positive" /> Lihat Hasil Inspeksi
                    </span>
                </div>
            </div>

            <div className="overflow-hidden rounded-xsmall border border-warm-80/80 text-[10px]">
                <div className="grid grid-cols-[1.15fr_1fr_1fr_1fr] border-b border-warm-80/70 bg-brand-offwhite px-2.5 py-1.5 font-semibold">
                    <span>Dokumen</span>
                    <span className="text-right">Kuantitas</span>
                    <span className="text-right">Subtotal</span>
                    <span className="text-right">Evaluasi</span>
                </div>
                {[
                    ['1. Purchase Order', '500 kg', 'Rp 10.200.000'],
                    ['2. QC Gudang', '500 kg', 'Rp 10.200.000'],
                    ['3. Tagihan Pemasok', '500 kg', 'Rp 10.200.000'],
                ].map(([doc, qty, subtotal]) => (
                    <div
                        key={doc}
                        className="grid grid-cols-[1.15fr_1fr_1fr_1fr] items-center border-b border-warm-80/50 px-2.5 py-1.5 last:border-b-0"
                    >
                        <span className="flex items-center gap-1 truncate font-medium">
                            <FileText className="size-3 shrink-0 text-warm-60" />
                            <span className="truncate">{doc}</span>
                        </span>
                        <span className="text-right tabular-nums text-warm-60">{qty}</span>
                        <span className="text-right font-semibold tabular-nums">{subtotal}</span>
                        <span className="flex justify-end">
                            <ShieldCheck className="size-3.5 text-positive" />
                        </span>
                    </div>
                ))}
            </div>

            <div className="mt-auto flex items-center justify-between gap-2 rounded-xsmall bg-brand-offblack px-3 py-2 text-[11px] text-white">
                <span className="flex items-center gap-1.5">
                    <FileCheck className="size-3.5 text-brand-lime" />
                    3 dokumen sesuai tanpa selisih
                </span>
                <span className="shrink-0 rounded-full bg-brand-lime px-2.5 py-1 text-[10px] font-semibold text-brand-offblack">
                    Bayar Sekarang
                </span>
            </div>
        </MockupFrame>
    );
}

const MOCKUPS = {
    price: PriceMockup,
    negotiation: NegotiationMockup,
    shipping: ShippingMockup,
    inspection: InspectionMockup,
    matching: MatchingMockup,
};

/**
 * @param {'window'|'card'} variant `window` draws window chrome; `card` is for screens inside a device frame.
 */
export default function ProductMockup({ type, variant = 'window', className }) {
    const Mockup = MOCKUPS[type];

    return (
        <MockupVariantContext.Provider value={variant}>
            <div className={cn('h-full w-full', className)}>
                <Mockup />
            </div>
        </MockupVariantContext.Provider>
    );
}
