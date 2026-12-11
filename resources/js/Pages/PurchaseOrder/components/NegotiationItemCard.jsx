import { Check, MinusCircle, Send } from 'lucide-react';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { cn } from '@/lib/utils';
import { formatNumber, formatRupiah } from '@/lib/format';
import { evaluateUnitPriceVariance, formatPercentId } from '@/Pages/PurchaseOrder/constants';

const STATUS_VARIANT = {
    pending: 'secondary',
    countered: 'warning',
    agreed: 'green',
    removed: 'destructive',
};

function VarianceBadge({ value, ceiling }) {
    const variance = evaluateUnitPriceVariance(value, ceiling);
    if (!variance) return null;

    const signedPercent =
        variance.diffAmount > 0
            ? `+${formatPercentId(variance.absPercent)}%`
            : variance.diffAmount < 0
              ? `-${formatPercentId(variance.absPercent)}%`
              : '0,0%';

    const badgeTone =
        variance.level === 'safe'
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
            : variance.level === 'warning'
              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
              : 'bg-destructive/10 text-destructive';

    return (
        <span
            title={variance.caption}
            className={cn(
                'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums shrink-0',
                badgeTone
            )}
        >
            {signedPercent}
        </span>
    );
}

function PriceRow({ label, value, unit, emphasis = false, muted = false, ceiling = null }) {
    return (
        <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground shrink-0">{label}</span>
            <div className="flex items-center justify-end gap-1.5 min-w-0">
                {ceiling > 0 && value !== null && value !== undefined && (
                    <VarianceBadge value={value} ceiling={ceiling} />
                )}
                <span
                    className={cn(
                        'tabular-nums text-right',
                        emphasis && 'text-sm font-semibold text-foreground',
                        muted && 'text-muted-foreground'
                    )}
                >
                    {value !== null && value !== undefined ? `${formatRupiah(value)} per ${unit}` : '-'}
                </span>
            </div>
        </div>
    );
}

export function NegotiationItemCard({ item, isTenant, busy, removalReason = null, onOffer, onAccept, onRemove }) {
    const removed = item.status === 'removed';
    const agreed = item.status === 'agreed';
    const hasActions = item.can.offer || item.can.accept || item.can.remove;
    const actionCount = Number(item.can.accept) + Number(item.can.offer) + Number(item.can.remove);
    const offerLabel = isTenant ? (item.proposed_price !== null ? 'Ajukan ulang' : 'Ajukan harga') : 'Ajukan harga lain';
    const acceptPrice = isTenant ? item.vendor_offer_price : item.proposed_price;
    const tenantCeiling = isTenant ? item.ceiling_price : null;

    return (
        <li
            className={cn(
                'space-y-2.5 rounded-lg border p-3',
                removed && 'bg-muted/30 opacity-80',
                agreed && 'border-emerald-200 dark:border-emerald-900/60'
            )}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className={cn('text-sm font-medium', removed && 'line-through')}>{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                        {formatNumber(item.quantity)} {item.unit}
                    </p>
                </div>
                <Badge variant={STATUS_VARIANT[item.status] ?? 'secondary'} className="shrink-0">
                    {item.status_label}
                </Badge>
            </div>

            <div className="space-y-1">
                {isTenant && <PriceRow label="Estimasi anggaran" value={item.estimated_unit_price} unit={item.unit} muted />}
                {isTenant && item.ceiling_price !== undefined && <PriceRow label="Harga Pagu" value={item.ceiling_price} unit={item.unit} muted />}
                {agreed ? (
                    <PriceRow label="Harga disepakati" value={item.agreed_price} unit={item.unit} emphasis />
                ) : (
                    <>
                        <PriceRow
                            label={isTenant ? 'Ajuan Anda' : 'Ajuan Pembeli'}
                            value={item.proposed_price}
                            unit={item.unit}
                            emphasis={!isTenant}
                            ceiling={tenantCeiling}
                        />
                        <PriceRow
                            label={isTenant ? 'Tawaran Vendor' : 'Tawaran Anda'}
                            value={item.vendor_offer_price}
                            unit={item.unit}
                            emphasis={isTenant}
                            ceiling={tenantCeiling}
                        />
                    </>
                )}
                {item.subtotal !== null && !removed && (
                    <div className="flex justify-between border-t pt-1 text-xs">
                        <span className="text-muted-foreground">Subtotal</span>
                        <span className="tabular-nums font-medium">{formatRupiah(item.subtotal)}</span>
                    </div>
                )}
            </div>

            {removed && removalReason && (
                <p className="rounded-md border border-destructive/20 bg-destructive/5 px-2.5 py-1.5 text-xs text-destructive leading-snug">
                    Alasan: {removalReason}
                </p>
            )}

            {!isTenant && item.status === 'pending' && item.proposed_price === null && (
                <p className="text-xs text-muted-foreground">Menunggu pembeli mengajukan harga untuk item ini.</p>
            )}

            {hasActions && (
                <div className={cn('grid gap-2 pt-0.5', actionCount === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
                    {item.can.accept && (
                        <Button
                            type="button"
                            size="sm"
                            className={cn(
                                'h-8 w-full gap-1.5 px-2.5 text-xs min-w-0 cursor-pointer',
                                actionCount === 3 && 'col-span-2'
                            )}
                            disabled={busy}
                            onClick={() => onAccept(item)}
                        >
                            <Check className="size-3.5 shrink-0" />
                            <span className="truncate">Setujui {formatRupiah(acceptPrice)}</span>
                        </Button>
                    )}
                    {item.can.offer && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 w-full gap-1.5 px-2.5 text-xs min-w-0 cursor-pointer"
                            disabled={busy}
                            onClick={() => onOffer(item)}
                        >
                            <Send className="size-3.5 shrink-0" />
                            <span className="truncate">{offerLabel}</span>
                        </Button>
                    )}
                    {item.can.remove && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 w-full gap-1.5 px-2.5 text-xs min-w-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                            disabled={busy}
                            onClick={() => onRemove(item)}
                        >
                            <MinusCircle className="size-3.5 shrink-0" />
                            <span className="truncate">Keluarkan</span>
                        </Button>
                    )}
                </div>
            )}
        </li>
    );
}
