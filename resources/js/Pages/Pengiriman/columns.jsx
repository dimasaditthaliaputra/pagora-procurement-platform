import { Link } from '@inertiajs/react';
import { Calendar, ChevronRight, ClipboardCheck, Eye, MoreHorizontal, PackageCheck, RefreshCw, Truck } from 'lucide-react';
import { DataTableColumnHeader } from '@/Components/data-table/data-table-column-header';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { formatDate } from '@/lib/format';

function getTodayLocalIso() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export const SHIPMENT_STATUS_VARIANT = {
    in_transit: 'sky',
    arrived: 'green',
};

export function ShipmentStatusBadge({ status, label }) {
    const variant = SHIPMENT_STATUS_VARIANT[status] ?? 'secondary';
    return (
        <Badge variant={variant} className="gap-1 whitespace-nowrap">
            <Truck className="size-3" />
            {label || status || '-'}
        </Badge>
    );
}

export function getColumns({ onSortChange, isVendor = false, onMarkArrived }) {
    const todayIso = getTodayLocalIso();

    return [
        {
            id: 'po_number',
            header: 'Nomor PO',
            cell: ({ row }) => {
                const shipment = row.original;
                const po = shipment.purchase_order;
                const poHref =
                    shipment.can?.view_purchase_order && po?.uuid
                        ? `/purchase-order/${po.uuid}`
                        : `/pengiriman/${shipment.uuid}`;

                return (
                    <div className="flex flex-col gap-0.5">
                        <Link
                            href={poHref}
                            className="font-mono text-xs font-semibold text-primary hover:underline"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {po?.po_number ?? '-'}
                        </Link>
                        {shipment.is_reshipment && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                <RefreshCw className="size-2.5" />
                                Pengiriman Ulang
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            id: 'partner',
            header: isVendor ? 'Tujuan Buyer' : 'Vendor Pengirim',
            cell: ({ row }) => {
                const po = row.original.purchase_order;
                const companyName = isVendor
                    ? po?.tenant?.company_name ?? 'Perusahaan Buyer'
                    : po?.vendor?.company_name ?? 'Vendor';
                return <span className="font-medium text-foreground text-sm">{companyName}</span>;
            },
        },
        {
            accessorKey: 'carrier_name',
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="Armada & Plat Nomor" onSortChange={onSortChange} />
            ),
            cell: ({ row }) => (
                <div className="flex flex-col gap-0.5">
                    <div className="text-sm font-medium text-foreground">
                        <span>{row.original.carrier_name}</span>
                        {row.original.vehicle_plate_number ? (
                            <span className="text-xs font-normal text-muted-foreground uppercase">
                                {' '}- {row.original.vehicle_plate_number}
                            </span>
                        ) : null}
                    </div>
                    <span className="text-xs text-muted-foreground">
                        Jalur {row.original.route || '-'}
                    </span>
                </div>
            ),
        },
        {
            accessorKey: 'estimated_arrival_date',
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="Perkiraan Tiba" onSortChange={onSortChange} />
            ),
            cell: ({ row }) => {
                const isOverdue =
                    row.original.status === 'in_transit' &&
                    Boolean(row.original.estimated_arrival_date) &&
                    row.original.estimated_arrival_date < todayIso;

                return (
                    <div className="flex flex-col gap-0.5">
                        <span
                            className={`inline-flex items-center gap-1.5 text-sm tabular-nums ${
                                isOverdue ? 'font-medium text-red-600 dark:text-red-400' : ''
                            }`}
                        >
                            <Calendar
                                className={`size-3.5 ${
                                    isOverdue ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'
                                }`}
                            />
                            {formatDate(row.original.estimated_arrival_date)}
                        </span>
                        {isOverdue && (
                            <span className="inline-flex w-fit items-center rounded-md bg-red-500/10 px-1.5 py-0.5 text-[10px] font-medium text-red-700 dark:text-red-400">
                                Terlambat
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            accessorKey: 'status',
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="Status Logistik" onSortChange={onSortChange} />
            ),
            cell: ({ row }) => (
                <ShipmentStatusBadge
                    status={row.original.status}
                    label={row.original.status_label}
                />
            ),
        },
        {
            accessorKey: 'created_at',
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="Dilaporkan" onSortChange={onSortChange} />
            ),
            cell: ({ row }) => (
                <span className="text-xs text-muted-foreground tabular-nums">
                    {formatDate(row.original.created_at)}
                </span>
            ),
        },
        {
            id: 'actions',
            header: () => <span className="sr-only">Aksi</span>,
            cell: ({ row }) => {
                const shipment = row.original;
                const canMarkArrived = Boolean(
                    shipment.status === 'in_transit' &&
                    shipment.can?.mark_arrived &&
                    onMarkArrived
                );
                const canInspect = Boolean(
                    shipment.status === 'arrived' &&
                    shipment.can?.inspect &&
                    shipment.purchase_order?.uuid
                );

                if (!canMarkArrived && !canInspect) {
                    return (
                        <div className="flex items-center justify-end">
                            <Link
                                href={`/pengiriman/${shipment.uuid}`}
                                aria-label="Lihat Detail Pengiriman"
                                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <ChevronRight className="size-4" />
                            </Link>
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
                                    <span className="sr-only">Buka menu</span>
                                    <MoreHorizontal className="size-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="min-w-[220px]"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <DropdownMenuLabel>Aksi Pengiriman</DropdownMenuLabel>
                                <DropdownMenuItem asChild>
                                    <Link href={`/pengiriman/${shipment.uuid}`} className="cursor-pointer whitespace-nowrap">
                                        <Eye className="mr-2 size-4 shrink-0" />
                                        Lihat Detail
                                    </Link>
                                </DropdownMenuItem>
                                {canMarkArrived && (
                                    <DropdownMenuItem
                                        className="cursor-pointer whitespace-nowrap"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onMarkArrived(shipment);
                                        }}
                                    >
                                        <PackageCheck className="mr-2 size-4 shrink-0 text-emerald-600" />
                                        Konfirmasi Tiba di Tujuan
                                    </DropdownMenuItem>
                                )}
                                {canInspect && (
                                    <DropdownMenuItem asChild>
                                        <Link href={`/inspeksi-qc/create?po=${shipment.purchase_order.uuid}`} className="cursor-pointer whitespace-nowrap">
                                            <ClipboardCheck className="mr-2 size-4 shrink-0" />
                                            Lakukan Inspeksi Barang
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

