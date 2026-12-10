import { Link } from '@inertiajs/react';
import { Ban, ChevronRight, Edit, Eye, MessagesSquare, MoreHorizontal, Send, Trash2, Truck } from 'lucide-react';
import { DataTableColumnHeader } from '@/Components/data-table/data-table-column-header';
import { Button } from '@/Components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { formatDate, formatRupiah } from '@/lib/format';
import { StatusBadge } from '@/Pages/PurchaseOrder/components/StatusBadge';
import { hasNegotiation, isEditable, totalPo } from '@/Pages/PurchaseOrder/constants';

export function getColumns({ onSortChange, onKonfirmasi, onHapus, onBatalkan }) {
    return [
        {
            accessorKey: 'nomor_po',
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="Nomor PO" onSortChange={onSortChange} />
            ),
            cell: ({ row }) => (
                <Link
                    href={`/purchase-order/${row.original.uuid}`}
                    className="font-mono text-xs font-semibold hover:underline"
                >
                    {row.original.nomor_po}
                </Link>
            ),
        },
        {
            id: 'vendor',
            header: 'Vendor',
            cell: ({ row }) => (
                <span className="font-medium text-foreground">{row.original.vendor.nama_perusahaan}</span>
            ),
        },
        {
            accessorKey: 'tanggal_po',
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="Tanggal PO" onSortChange={onSortChange} />
            ),
            cell: ({ row }) => <span className="text-sm">{formatDate(row.original.tanggal_po)}</span>,
        },
        {
            id: 'items',
            header: 'Komoditas',
            cell: ({ row }) => {
                const items = row.original.items;
                const first = items[0]?.nama_komoditas ?? '-';
                return (
                    <span className="text-sm text-muted-foreground">
                        {first}
                        {items.length > 1 && <span className="ml-1 text-xs">+{items.length - 1} lainnya</span>}
                    </span>
                );
            },
        },
        {
            accessorKey: 'total',
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="Total" onSortChange={onSortChange} />
            ),
            cell: ({ row }) => (
                <span className="text-sm font-semibold tabular-nums">{formatRupiah(totalPo(row.original.items))}</span>
            ),
        },
        {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }) => <StatusBadge po={row.original} showLock />,
        },
        {
            id: 'actions',
            header: () => <span className="sr-only">Aksi</span>,
            cell: ({ row }) => (
                <ActionCell
                    po={row.original}
                    onKonfirmasi={onKonfirmasi}
                    onHapus={onHapus}
                    onBatalkan={onBatalkan}
                />
            ),
        },
    ];
}

function ActionCell({ po, onKonfirmasi, onHapus, onBatalkan }) {
    const draft = isEditable(po);
    const canNegosiasi = po.status === 'negosiasi' || hasNegotiation(po);
    const canKirim = Boolean(po.can?.kirim);
    const canBatalkan = Boolean(po.can?.batalkan) && !draft;
    const hasSecondaryActions = draft || canNegosiasi || canKirim || canBatalkan;

    if (!hasSecondaryActions) {
        return (
            <div className="flex justify-end pr-1" aria-hidden="true">
                <ChevronRight className="size-4 text-muted-foreground/70" />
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
                        <span className="sr-only">Aksi Purchase Order</span>
                        <MoreHorizontal className="size-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    className="w-48"
                    onClick={(e) => e.stopPropagation()}
                >
                    <DropdownMenuLabel>Aksi Purchase Order</DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                        <Link href={`/purchase-order/${po.uuid}`} className="whitespace-nowrap">
                            <Eye className="mr-2 size-4 shrink-0" />
                            Lihat Detail
                        </Link>
                    </DropdownMenuItem>
                    {canNegosiasi && (
                        <DropdownMenuItem asChild>
                            <Link href={`/purchase-order/${po.uuid}/negosiasi`} className="whitespace-nowrap">
                                <MessagesSquare className="mr-2 size-4 shrink-0" />
                                {po.status === 'negosiasi' ? 'Buka Negosiasi' : 'Riwayat Negosiasi'}
                            </Link>
                        </DropdownMenuItem>
                    )}
                    {canKirim && (
                        <DropdownMenuItem asChild>
                            <Link href={`/pengiriman/create?po=${po.uuid}`} className="whitespace-nowrap">
                                <Truck className="mr-2 size-4 shrink-0" />
                                Laporkan Pengiriman
                            </Link>
                        </DropdownMenuItem>
                    )}
                    {draft && (
                        <>
                            <DropdownMenuItem asChild>
                                <Link href={`/purchase-order/${po.uuid}/edit`} className="whitespace-nowrap">
                                    <Edit className="mr-2 size-4 shrink-0" />
                                    Ubah Draf
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onKonfirmasi(po)} className="cursor-pointer whitespace-nowrap">
                                <Send className="mr-2 size-4 shrink-0" />
                                Konfirmasi PO
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => onHapus(po)}
                                className="text-destructive focus:text-destructive cursor-pointer whitespace-nowrap"
                            >
                                <Trash2 className="mr-2 size-4 shrink-0" />
                                Hapus Draf
                            </DropdownMenuItem>
                        </>
                    )}
                    {canBatalkan && (
                        <>
                            {(canNegosiasi || canKirim) && <DropdownMenuSeparator />}
                            <DropdownMenuItem
                                onClick={() => onBatalkan(po)}
                                className="text-destructive focus:text-destructive cursor-pointer whitespace-nowrap"
                            >
                                <Ban className="mr-2 size-4 shrink-0" />
                                Batalkan PO
                            </DropdownMenuItem>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
