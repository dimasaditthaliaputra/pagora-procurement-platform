import { Link } from '@inertiajs/react';
import { Eye, FileText, MoreHorizontal } from 'lucide-react';
import { Button } from '@/Components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { formatDate, formatRupiah } from '@/lib/format';

const MATCHING_LABELS = {
    pending: 'Menunggu Verifikasi',
    matched: 'Sesuai',
    mismatched: 'Tidak Sesuai',
};

const MATCHING_STYLES = {
    pending: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    matched: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    mismatched: 'bg-destructive/10 text-destructive',
};

export function getColumns() {
    return [
        {
            accessorKey: 'nomor_invoice_vendor',
            header: 'Nomor Tagihan',
            cell: ({ row }) => {
                const invoice = row.original;
                return (
                    <Link
                        href={`/invoice/${invoice.uuid}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-mono text-xs font-semibold text-primary hover:underline"
                    >
                        {invoice.nomor_invoice_vendor}
                    </Link>
                );
            },
        },
        {
            id: 'nomor_po',
            header: 'Nomor PO',
            cell: ({ row }) => {
                const po = row.original.purchase_order;
                if (!po?.uuid) {
                    return <span className="text-sm text-muted-foreground">{po?.nomor_po ?? '-'}</span>;
                }

                return (
                    <Link
                        href={`/purchase-order/${po.uuid}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-mono text-xs font-medium hover:underline"
                    >
                        {po.nomor_po}
                    </Link>
                );
            },
        },
        {
            accessorKey: 'tanggal_invoice',
            header: 'Tanggal Tagihan',
            cell: ({ row }) => (
                <span className="text-sm tabular-nums">
                    {row.original.tanggal_invoice ? formatDate(row.original.tanggal_invoice) : '-'}
                </span>
            ),
        },
        {
            accessorKey: 'jumlah_tagihan',
            header: () => <div className="text-right">Total Tagihan</div>,
            cell: ({ row }) => (
                <div className="text-right text-sm font-semibold tabular-nums">
                    {formatRupiah(row.original.jumlah_tagihan)}
                </div>
            ),
        },
        {
            accessorKey: 'status_matching',
            header: 'Status Pencocokan',
            cell: ({ row }) => {
                const status = row.original.status_matching;
                return (
                    <span
                        className={`inline-flex rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap ${
                            MATCHING_STYLES[status] ?? 'bg-muted text-muted-foreground'
                        }`}
                    >
                        {MATCHING_LABELS[status] ?? status ?? '-'}
                    </span>
                );
            },
        },
        {
            id: 'actions',
            header: () => <span className="sr-only">Aksi</span>,
            cell: ({ row }) => {
                const invoice = row.original;

                return (
                    <div
                        className="flex items-center justify-end"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-8 p-0 cursor-pointer"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <span className="sr-only">Aksi Tagihan</span>
                                    <MoreHorizontal className="size-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="w-52"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <DropdownMenuLabel>Aksi Tagihan</DropdownMenuLabel>
                                <DropdownMenuItem asChild>
                                    <Link href={`/invoice/${invoice.uuid}`} className="cursor-pointer whitespace-nowrap">
                                        <Eye className="mr-2 size-4 shrink-0" />
                                        Lihat Detail
                                    </Link>
                                </DropdownMenuItem>
                                {invoice.purchase_order?.uuid && (
                                    <DropdownMenuItem asChild>
                                        <Link href={`/purchase-order/${invoice.purchase_order.uuid}`} className="cursor-pointer whitespace-nowrap">
                                            <FileText className="mr-2 size-4 shrink-0" />
                                            Lihat Dokumen PO
                                        </Link>
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                );
            },
        },
    ];
}
