import { formatRupiah } from '@/lib/format';

// Mirrors App\Enums\StatusPurchaseOrder. Keep both in sync.
export const STATUS_PO = {
    draft: { label: 'Draft', variant: 'secondary' },
    menunggu_tanggapan: { label: 'Menunggu Tanggapan', variant: 'sky' },
    negosiasi: { label: 'Negosiasi', variant: 'warning' },
    disepakati: { label: 'Disepakati', variant: 'green' },
    dalam_pengiriman: { label: 'Dalam Pengiriman', variant: 'sky' },
    partially_received: { label: 'Diterima Sebagian', variant: 'warning' },
    diterima_gudang: { label: 'Diterima Lengkap', variant: 'sky' },
    ditagih: { label: 'Ditagih', variant: 'warning' },
    ready_to_pay: { label: 'Siap Dibayar', variant: 'sky' },
    lunas: { label: 'Lunas', variant: 'green' },
    dibatalkan: { label: 'Dibatalkan', variant: 'destructive' },
    sengketa: { label: 'Sengketa', variant: 'destructive' },
};

export const STATUS_FILTER_OPTIONS = [
    { value: 'all', label: 'Semua Status' },
    ...Object.entries(STATUS_PO).map(([value, { label }]) => ({ value, label })),
];

// Only drafts can be edited or deleted; agreement locks the PO (PRD §7).
export const isEditable = (po) => po?.status === 'draft';

export const isLocked = (po) =>
    !['draft', 'menunggu_tanggapan', 'negosiasi'].includes(po?.status);

export const hasNegotiation = (po) =>
    ['negosiasi', 'disepakati', 'dalam_pengiriman', 'partially_received', 'diterima_gudang', 'ditagih', 'lunas', 'dibatalkan', 'sengketa'].includes(po?.status)
    && (po?.chat?.length ?? 0) > 0;

const percentFormatter = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
});

export const roundRupiah = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.round(number) : 0;
};

export const formatPercentId = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? percentFormatter.format(number) : '0,0';
};

export const itemSubtotal = (item) =>
    roundRupiah(Number(item?.jumlah_pesanan || 0) * roundRupiah(item?.harga_satuan_po || 0));

export const itemPaguSubtotal = (item) =>
    roundRupiah(Number(item?.jumlah_pesanan || 0) * roundRupiah(item?.harga_pagu || 0));

// Items dropped during negotiation (`removed`) are not part of the order total.
export const totalPo = (items = []) =>
    (items ?? [])
        .filter((item) => item.status_item !== 'removed')
        .reduce((sum, item) => sum + itemSubtotal(item), 0);

export const totalPagu = (items = []) =>
    (items ?? [])
        .filter((item) => item.status_item !== 'removed' && item.harga_pagu !== null && item.harga_pagu !== undefined)
        .reduce((sum, item) => sum + itemPaguSubtotal(item), 0);

/**
 * Evaluate variance between input unit price and reference ceiling price (Harga Pagu).
 * Tolerances: <= 5% safe (green), > 5% to 15% consideration (amber), > 15% outside norm (red).
 */
export function evaluateUnitPriceVariance(rawInputPrice, rawCeilingPrice) {
    const pagu = roundRupiah(rawCeilingPrice);
    const input = roundRupiah(rawInputPrice);

    if (!(pagu > 0) || !(input > 0)) return null;

    const diffAmount = input - pagu;
    const absDiff = Math.abs(diffAmount);
    const absPercent = (absDiff / pagu) * 100;
    const formattedPct = formatPercentId(absPercent);

    let level = 'danger';
    let statusText = 'Di luar kewajaran';
    let textClass = 'text-destructive';
    let inputClass = 'border-destructive/80 focus-visible:ring-destructive/30';

    if (absDiff * 100 <= pagu * 5) {
        level = 'safe';
        statusText = diffAmount === 0 ? 'Sesuai acuan pagu' : 'Masih dalam batas toleransi';
        textClass = 'text-emerald-600 dark:text-emerald-400';
        inputClass = 'border-emerald-500/70 focus-visible:ring-emerald-500/30';
    } else if (absDiff * 100 <= pagu * 15) {
        level = 'warning';
        statusText = 'Perlu pertimbangan';
        textClass = 'text-amber-600 dark:text-amber-400';
        inputClass = 'border-amber-500/80 focus-visible:ring-amber-500/30';
    }

    const signedNominal =
        diffAmount > 0
            ? `+${formatRupiah(diffAmount)}`
            : diffAmount < 0
                ? `-${formatRupiah(absDiff)}`
                : 'Rp 0';
    const signedPercent =
        diffAmount > 0
            ? `+${formattedPct}%`
            : diffAmount < 0
                ? `-${formattedPct}%`
                : '0,0%';

    return {
        level,
        diffAmount,
        absPercent,
        textClass,
        inputClass,
        caption: `${signedNominal} (${signedPercent}) dari pagu - ${statusText}`,
    };
}

/**
 * Evaluate overall budget difference between total PO and total Harga Pagu.
 */
export function evaluateBudgetVariance(rawTotal, rawCeilingTotal) {
    const total = roundRupiah(rawTotal);
    const pagu = roundRupiah(rawCeilingTotal);

    if (!(pagu > 0)) return null;

    const diffAmount = total - pagu;
    const absDiff = Math.abs(diffAmount);
    const absPercent = (absDiff / pagu) * 100;
    const formattedPct = formatPercentId(absPercent);

    if (diffAmount < 0) {
        return {
            diffAmount,
            textClass: 'text-emerald-600 dark:text-emerald-400',
            label: `Hemat ${formatRupiah(absDiff)} (-${formattedPct}%) dari pagu`,
        };
    }

    if (diffAmount === 0) {
        return {
            diffAmount: 0,
            textClass: 'text-emerald-600 dark:text-emerald-400',
            label: 'Rp 0 (0,0%) - Sesuai Harga Pagu',
        };
    }

    const isSevere = absDiff * 100 > pagu * 15;

    return {
        diffAmount,
        textClass: isSevere ? 'text-destructive' : 'text-amber-600 dark:text-amber-400',
        label: `Melebihi ${formatRupiah(absDiff)} (+${formattedPct}%) dari pagu`,
    };
}
