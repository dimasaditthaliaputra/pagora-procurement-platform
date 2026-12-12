import { createContext, useContext } from 'react';
import { Camera, Check, CircleCheck, FileText, Lock, Truck, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Illustrative product screens drawn with HTML so the landing page needs no screenshots.
 * Figures shown are sample values, not real data.
 */

const MockupVariantContext = createContext('window');

function MockupFrame({ title, badge, children, className }) {
    const isWindow = useContext(MockupVariantContext) === 'window';

    return (
        <div
            className={cn(
                'flex h-full w-full flex-col overflow-hidden rounded-small border border-warm-80 bg-white text-brand-offblack',
                isWindow && 'shadow-soft-md',
                className,
            )}
        >
            <div className="flex items-center justify-between gap-3 border-b border-warm-80 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                    {isWindow && (
                        <>
                            <span className="size-2 shrink-0 rounded-full bg-warm-80" />
                            <span className="size-2 shrink-0 rounded-full bg-warm-80" />
                            <span className="mr-2 size-2 shrink-0 rounded-full bg-warm-80" />
                        </>
                    )}
                    <span className="truncate type-body-xs font-medium">{title}</span>
                </div>
                {badge}
            </div>
            <div className="flex flex-1 flex-col gap-3 p-4">{children}</div>
        </div>
    );
}

function StatusPill({ tone = 'neutral', children }) {
    const tones = {
        neutral: 'bg-brand-offwhite text-warm-50',
        positive: 'bg-positive-soft text-positive',
        negative: 'bg-negative-soft text-negative',
        caution: 'bg-caution-soft text-warm-50',
        lime: 'bg-brand-lime text-brand-offblack',
    };

    return <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[11px] leading-none font-medium whitespace-nowrap', tones[tone])}>{children}</span>;
}

function PriceMockup() {
    const actual = '0,62 18,55 36,58 54,44 72,48 90,36 108,40 126,30';
    const forecast = '126,30 144,26 162,22 180,20';

    return (
        <MockupFrame title="Tren harga · Beras" badge={<StatusPill tone="lime">Harga Pagu</StatusPill>}>
            <div className="flex items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] text-warm-60">Rekomendasi Harga Pagu</p>
                    <p className="text-2xl font-medium tracking-tight">Rp13.450/kg</p>
                </div>
                <p className="text-[11px] text-positive">Regresi linier · data BI</p>
            </div>
            <div className="relative min-h-[90px] flex-1">
                <svg
                    viewBox="0 0 180 80"
                    preserveAspectRatio="none"
                    className="absolute inset-0 size-full overflow-visible"
                    role="img"
                    aria-label="Grafik tren harga"
                >
                    <line x1="0" y1="18" x2="180" y2="18" stroke="#14140f" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                    <polyline points={actual} fill="none" stroke="#14140f" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    <polyline points={forecast} fill="none" stroke="#6e6e64" strokeWidth="2" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                </svg>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
                {[
                    ['Terendah', 'Rp12.100'],
                    ['Rata-rata', 'Rp12.780'],
                    ['Estimasi', 'Rp13.020'],
                ].map(([label, value]) => (
                    <div key={label} className="rounded-xsmall bg-brand-offwhite px-2 py-1.5">
                        <p className="text-warm-60">{label}</p>
                        <p className="font-medium">{value}</p>
                    </div>
                ))}
            </div>
        </MockupFrame>
    );
}

function NegotiationMockup() {
    return (
        <MockupFrame title="Smart Negotiation Chat" badge={<StatusPill tone="caution">Negosiasi</StatusPill>}>
            <div className="flex flex-col gap-1.5 text-[11px]">
                <div className="max-w-[85%] self-start rounded-small rounded-bl-[4px] bg-brand-offwhite px-2.5 py-1.5">
                    <p className="text-[10px] tracking-wide text-warm-60 uppercase">Tawaran Vendor · Gula Pasir</p>
                    <p className="font-medium tabular-nums">Rp17.400/kg</p>
                </div>
                <div className="max-w-[85%] self-end rounded-small rounded-br-[4px] bg-brand-offblack px-2.5 py-1.5 text-white">
                    <p className="text-[10px] tracking-wide text-white/70 uppercase">Ajuan Pembeli · Gula Pasir</p>
                    <p className="font-medium tabular-nums">Rp17.000/kg</p>
                    <p className="text-[10px] text-brand-lime">1,2% di bawah Harga Pagu</p>
                </div>
            </div>
            <div className="mt-auto flex flex-col gap-1.5 border-t border-warm-80 pt-2.5 text-[11px]">
                {[
                    ['Gula Pasir', 'Disepakati', 'positive', false],
                    ['Minyak Goreng', 'Ditawar Ulang', 'caution', false],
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

function ShippingMockup() {
    const steps = [
        ['PO Disepakati', 'done'],
        ['Dalam Pengiriman', 'active'],
        ['Tiba di Gudang Tujuan', 'pending'],
    ];

    return (
        <MockupFrame title="Pengiriman Logistik" badge={<StatusPill tone="lime">Dalam Pengiriman</StatusPill>}>
            <div className="flex items-center justify-between gap-3 rounded-xsmall bg-brand-offwhite p-3">
                <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-offblack text-brand-lime">
                        <Truck className="size-4" />
                    </span>
                    <div className="text-[12px]">
                        <p className="font-medium">B 9124 KXT · Jalur Darat</p>
                        <p className="text-warm-60">Perkiraan tiba: 14 Nov 2026</p>
                    </div>
                </div>
            </div>
            <ol className="flex flex-col gap-2.5 text-[12px]">
                {steps.map(([label, state]) => (
                    <li key={label} className="flex items-center gap-3">
                        <span
                            className={cn(
                                'grid size-5 shrink-0 place-items-center rounded-full border',
                                state === 'done' && 'border-brand-offblack bg-brand-offblack text-white',
                                state === 'active' && 'border-brand-offblack bg-brand-lime text-brand-offblack',
                                state === 'pending' && 'border-warm-80',
                            )}
                        >
                            {state === 'done' && <Check className="size-3" />}
                            {state === 'active' && <span className="size-1.5 rounded-full bg-brand-offblack" />}
                        </span>
                        <span className={cn(state === 'active' && 'font-medium', state === 'pending' && 'text-warm-60')}>{label}</span>
                    </li>
                ))}
            </ol>
            <p className="mt-auto flex items-center gap-2 rounded-xsmall border border-warm-80 px-3 py-2 text-[11px] text-warm-60">
                <Lock className="size-3.5 shrink-0 text-warm-50" />
                <span>Harga &amp; kuantitas PO terkunci permanen untuk acuan QC.</span>
            </p>
        </MockupFrame>
    );
}

function InspectionMockup() {
    return (
        <MockupFrame title="Inspeksi QC Gudang" badge={<StatusPill tone="negative">Terdapat Penolakan</StatusPill>}>
            <div className="flex items-center justify-between rounded-xsmall bg-brand-offwhite px-3 py-1.5 text-[11px]">
                <span className="text-warm-60">Nomor plat dicocokkan</span>
                <span className="font-medium uppercase tabular-nums">B 9124 KXT</span>
            </div>
            {[
                ['Beras', '500 / 500 kg', true],
                ['Telur Ayam', '120 / 120 kg', true],
                ['Cabai Merah', '0 / 80 kg · Mutu Ditolak', false],
            ].map(([item, detail, accepted]) => (
                <div key={item} className="flex items-center justify-between gap-3 rounded-xsmall border border-warm-80 px-3 py-1.5 text-[12px]">
                    <div className="min-w-0">
                        <p className="leading-tight font-medium">{item}</p>
                        <p className="truncate text-[11px] text-warm-60 tabular-nums">{detail}</p>
                    </div>
                    {accepted ? (
                        <span className="flex shrink-0 items-center gap-1 text-positive">
                            <CircleCheck className="size-4" /> Disetujui
                        </span>
                    ) : (
                        <span className="flex shrink-0 items-center gap-1 text-negative">
                            <X className="size-4" /> Ditolak
                        </span>
                    )}
                </div>
            ))}
            <div className="mt-auto flex items-center gap-2 rounded-xsmall bg-negative-soft px-3 py-1.5 text-[11px] text-negative">
                <Camera className="size-4 shrink-0" />
                <span>Foto bukti tersimpan, Log Sengketa dibuka otomatis.</span>
            </div>
        </MockupFrame>
    );
}

function MatchingMockup() {
    const documents = [
        ['1. Purchase Order', '1.000 kg · Harga sepakat', 'Rp42.500.000'],
        ['2. QC Gudang', '1.000 kg diterima', 'Rp42.500.000'],
        ['3. Tagihan Pemasok', '1.000 kg ditagih', 'Rp42.500.000'],
    ];

    return (
        <MockupFrame title="Verifikasi Tagihan" badge={<StatusPill tone="positive">Sesuai</StatusPill>}>
            {documents.map(([label, detail, amount]) => (
                <div key={label} className="flex items-center justify-between gap-3 rounded-xsmall bg-brand-offwhite px-3 py-1.5 text-[12px]">
                    <span className="flex min-w-0 items-center gap-2">
                        <FileText className="size-4 shrink-0 text-warm-60" />
                        <span className="min-w-0">
                            <span className="block truncate leading-tight font-medium">{label}</span>
                            <span className="block truncate text-[11px] text-warm-60 tabular-nums">{detail}</span>
                        </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-medium tabular-nums">
                        <span>{amount}</span>
                        <Check className="size-4 text-positive" />
                    </span>
                </div>
            ))}
            <div className="mt-auto flex items-center justify-between gap-2 rounded-xsmall bg-brand-offblack px-3 py-2 text-[12px] text-white">
                <span>3 dokumen cocok · Siap Dibayar</span>
                <span className="shrink-0 rounded-full bg-brand-lime px-2.5 py-1 text-[11px] font-medium text-brand-offblack">Bayar via Midtrans</span>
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
