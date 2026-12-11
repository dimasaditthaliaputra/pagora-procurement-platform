import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import {
    Building2,
    CheckCircle2,
    Clock,
    Eye,
    Handshake,
    MoreHorizontal,
    Phone,
    ShieldAlert,
    Tag,
    XCircle,
} from 'lucide-react';

export function PartnershipStatusBadge({ partnership }) {
    if (!partnership) {
        return (
            <Badge
                variant="outline"
                className="text-muted-foreground border-border font-medium inline-flex items-center gap-1.5"
            >
                <Handshake className="size-3.5" />
                Belum Bermitra
            </Badge>
        );
    }

    switch (partnership.status) {
        case 'agreed':
            return (
                <Badge
                    variant="outline"
                    className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium inline-flex items-center gap-1.5"
                >
                    <CheckCircle2 className="size-3.5" />
                    Kemitraan Aktif
                </Badge>
            );
        case 'pending':
            return (
                <Badge
                    variant="outline"
                    className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-medium inline-flex items-center gap-1.5"
                >
                    <Clock className="size-3.5" />
                    Menunggu Respons
                </Badge>
            );
        case 'rejected':
            return (
                <Badge
                    variant="outline"
                    className="bg-destructive/10 text-destructive border-destructive/20 font-medium inline-flex items-center gap-1.5"
                >
                    <XCircle className="size-3.5" />
                    Ditolak
                </Badge>
            );
        case 'blocked':
            return (
                <Badge
                    variant="outline"
                    className="bg-destructive/10 text-destructive border-destructive/20 font-medium inline-flex items-center gap-1.5"
                >
                    <ShieldAlert className="size-3.5" />
                    Diblokir
                </Badge>
            );
        case 'cancelled':
        default:
            return (
                <Badge
                    variant="outline"
                    className="bg-muted text-muted-foreground border-border font-medium inline-flex items-center gap-1.5"
                >
                    <XCircle className="size-3.5" />
                    Berakhir
                </Badge>
            );
    }
}

export function getColumns({ onViewDetail }) {
    return [
        {
            accessorKey: 'company_name',
            header: 'Vendor',
            cell: ({ row }) => {
                const vendor = row.original;

                return (
                    <div className="flex flex-col gap-1 py-0.5 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                            <Building2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span className="font-semibold text-foreground truncate">
                                {vendor.company_name}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                            <span className="truncate">{vendor.contact_email || '-'}</span>
                            {vendor.phone && (
                                <span className="flex items-center gap-1 shrink-0">
                                    <Phone className="size-3 text-muted-foreground" />
                                    {vendor.phone}
                                </span>
                            )}
                        </div>
                    </div>
                );
            },
        },
        {
            accessorKey: 'kategori_komoditas',
            header: 'Kategori Komoditas',
            cell: ({ row }) => {
                const categories = Array.isArray(row.original.commodity_categories) && row.original.commodity_categories.length > 0
                    ? row.original.commodity_categories
                    : row.original.kategori_komoditas
                      ? String(row.original.kategori_komoditas)
                            .split(',')
                            .map((item) => item.trim())
                            .filter(Boolean)
                      : [];

                if (categories.length === 0) {
                    return <span className="text-xs text-muted-foreground">-</span>;
                }

                return (
                    <div className="flex flex-wrap items-center gap-1.5">
                        {categories.map((cat) => (
                            <Badge
                                key={cat}
                                variant="secondary"
                                className="text-[11px] font-medium gap-1 px-2 py-0.5"
                            >
                                <Tag className="size-3 shrink-0" />
                                {cat}
                            </Badge>
                        ))}
                    </div>
                );
            },
        },
        {
            accessorKey: 'partnership',
            header: 'Status Kemitraan',
            cell: ({ row }) => (
                <PartnershipStatusBadge partnership={row.original.partnership} />
            ),
        },
        {
            id: 'actions',
            header: () => <span className="sr-only">Aksi</span>,
            cell: ({ row }) => (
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
                                <span className="sr-only">Aksi Vendor</span>
                                <MoreHorizontal className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="w-48"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <DropdownMenuLabel>Aksi Vendor</DropdownMenuLabel>
                            <DropdownMenuItem
                                onClick={() => onViewDetail(row.original)}
                                className="cursor-pointer whitespace-nowrap"
                            >
                                <Eye className="mr-2 size-4 shrink-0 text-muted-foreground" />
                                Lihat Detail
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            ),
        },
    ];
}
