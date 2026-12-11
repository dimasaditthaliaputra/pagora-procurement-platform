import { Link } from '@inertiajs/react';
import {
    Building2,
    ChevronRight,
    Eye,
    FileCheck,
    FileText,
    MoreHorizontal,
    Receipt,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { formatDate, formatRupiah } from '@/lib/format';
import { STATUS_PO } from '@/Pages/PurchaseOrder/constants';

export function getColumns() {
    return [
        {
            accessorKey: 'nomor_invoice_vendor',
            header: 'Tagihan & Tanggal',
            cell: ({ row }) => {
                const invoice = row.original;

                return (
                    <div className="flex flex-col gap-1 py-1">
                        <div className="flex items-center gap-2">
                            <Receipt className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <Link
                                href={`/verifikasi-tagihan/${invoice.uuid}`}
                                className="font-semibold text-foreground hover:underline whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                            >
                                {invoice.nomor_invoice_vendor}
                            </Link>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDate(invoice.tanggal_invoice)}
                        </span>
                    </div>
                );
            },
        },
        {
            accessorKey: 'vendor',
            header: 'Vendor Rekanan',
            cell: ({ row }) => {
                const vendor = row.original.vendor;

                return (
                    <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 font-medium text-foreground">
                            <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate max-w-[200px]" title={vendor?.company_name || '-'}>
                                {vendor?.company_name || '-'}
                            </span>
                        </div>
                        {vendor?.contact_email && (
                            <span className="text-xs text-muted-foreground truncate max-w-[200px]" title={vendor.contact_email}>
                                {vendor.contact_email}
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            accessorKey: 'purchase_order',
            header: 'Purchase Order',
            cell: ({ row }) => {
                const po = row.original.purchase_order;

                if (!po) {
                    return <span className="text-xs text-muted-foreground">-</span>;
                }

                const poStatusLabel =
                    po.status_label ||
                    STATUS_PO[po.status]?.label ||
                    po.status ||
                    '-';

                return (
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-foreground whitespace-nowrap">
                            <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                            <Link
                                href={`/purchase-order/${po.uuid}`}
                                className="hover:underline"
                                onClick={(e) => e.stopPropagation()}
                            >
                                {po.nomor_po}
                            </Link>
                        </div>
                        {po.status && (
                            <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                                Status: {poStatusLabel}
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            accessorKey: 'jumlah_tagihan',
            header: () => <div className="text-right whitespace-nowrap">Nominal Tagihan</div>,
            meta: {
                headClassName: 'text-right whitespace-nowrap',
                cellClassName: 'text-right whitespace-nowrap',
            },
            cell: ({ row }) => {
                return (
                    <div className="text-right font-semibold tabular-nums text-foreground whitespace-nowrap">
                        {formatRupiah(row.original.jumlah_tagihan)}
                    </div>
                );
            },
        },
        {
            accessorKey: 'status_matching',
            header: 'Hasil Evaluasi',
            meta: {
                headClassName: 'whitespace-nowrap',
                cellClassName: 'whitespace-nowrap',
            },
            cell: ({ row }) => {
                const status = row.original.status_matching;

                if (status === 'matched' || status === 'cocok') {
                    return (
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1 w-fit whitespace-nowrap">
                            <ShieldCheck className="size-3 shrink-0" />
                            Sesuai
                        </Badge>
                    );
                }

                if (status === 'mismatched' || status === 'gagal') {
                    return (
                        <Badge variant="destructive" className="flex items-center gap-1 w-fit whitespace-nowrap">
                            <ShieldAlert className="size-3 shrink-0" />
                            Tidak Sesuai
                        </Badge>
                    );
                }

                return (
                    <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-950/40 flex items-center gap-1 w-fit whitespace-nowrap">
                        <FileCheck className="size-3 shrink-0" />
                        Menunggu Verifikasi
                    </Badge>
                );
            },
        },
        {
            id: 'actions',
            header: () => <span className="sr-only">Aksi</span>,
            meta: {
                headClassName: 'w-12 pr-4',
                cellClassName: 'w-12 pr-4',
            },
            cell: ({ row }) => {
                const invoice = row.original;
                const canVerify = Boolean(invoice.can_verify);
                const isMismatched =
                    invoice.status_matching === 'mismatched' ||
                    invoice.status_matching === 'gagal';

                if (!canVerify) {
                    return (
                        <div className="flex items-center justify-end text-muted-foreground/70">
                            <ChevronRight className="size-4" />
                        </div>
                    );
                }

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
                                    <span className="sr-only">Aksi Verifikasi Tagihan</span>
                                    <MoreHorizontal className="size-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="min-w-[200px]"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <DropdownMenuLabel>Aksi Tagihan</DropdownMenuLabel>
                                <DropdownMenuItem asChild>
                                    <Link
                                        href={`/verifikasi-tagihan/${invoice.uuid}`}
                                        className="cursor-pointer whitespace-nowrap"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <Eye className="mr-2 size-4 shrink-0" />
                                        Lihat Detail
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link
                                        href={`/verifikasi-tagihan/${invoice.uuid}`}
                                        className="cursor-pointer whitespace-nowrap"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <FileCheck className="mr-2 size-4 shrink-0" />
                                        {isMismatched ? 'Verifikasi Ulang Tagihan' : 'Verifikasi Tagihan'}
                                    </Link>
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                );
            },
        },
    ];
}

