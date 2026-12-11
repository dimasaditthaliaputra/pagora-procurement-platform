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
    Mail,
    MapPin,
    MoreHorizontal,
    Phone,
    Send,
    ShieldAlert,
    XCircle,
} from 'lucide-react';

export function CalonMitraPartnershipBadge({ partnership }) {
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

    if (partnership.status === 'agreed') {
        return (
            <Badge
                variant="outline"
                className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium inline-flex items-center gap-1.5"
            >
                <CheckCircle2 className="size-3.5" />
                Kemitraan Aktif
            </Badge>
        );
    }

    if (partnership.status === 'pending' && partnership.requested_by === 'tenant') {
        return (
            <Badge
                variant="outline"
                className="bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25 font-medium inline-flex items-center gap-1.5"
            >
                <Mail className="size-3.5" />
                Undangan Masuk
            </Badge>
        );
    }

    if (partnership.status === 'pending') {
        return (
            <Badge
                variant="outline"
                className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-medium inline-flex items-center gap-1.5"
            >
                <Clock className="size-3.5" />
                Pengajuan Menunggu
            </Badge>
        );
    }

    if (partnership.status === 'rejected') {
        return (
            <Badge
                variant="outline"
                className="bg-destructive/10 text-destructive border-destructive/20 font-medium inline-flex items-center gap-1.5"
            >
                <XCircle className="size-3.5" />
                Ditolak
            </Badge>
        );
    }

    if (partnership.status === 'blocked') {
        return (
            <Badge
                variant="outline"
                className="bg-destructive/10 text-destructive border-destructive/20 font-medium inline-flex items-center gap-1.5"
            >
                <ShieldAlert className="size-3.5" />
                Diblokir
            </Badge>
        );
    }

    return (
        <Badge
            variant="outline"
            className="bg-muted text-muted-foreground border-border font-medium inline-flex items-center gap-1.5"
        >
            <Send className="size-3.5" />
            Berakhir
        </Badge>
    );
}

export function getColumns({ onViewDetail }) {
    return [
        {
            accessorKey: 'company_name',
            header: 'Perusahaan',
            cell: ({ row }) => {
                const tenant = row.original;

                return (
                    <div className="flex items-center gap-2 py-0.5 min-w-0">
                        <Building2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-semibold text-foreground truncate">
                            {tenant.company_name}
                        </span>
                    </div>
                );
            },
        },
        {
            accessorKey: 'province',
            header: 'Lokasi',
            cell: ({ row }) => {
                const { city, province } = row.original;
                const locationText =
                    city && province
                        ? province.toLowerCase().includes(city.toLowerCase())
                            ? province
                            : `${city}, ${province}`
                        : province || city;

                if (!locationText) {
                    return <span className="text-xs text-muted-foreground">-</span>;
                }

                return (
                    <div className="flex items-center gap-1.5 text-sm text-foreground">
                        <MapPin className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">{locationText}</span>
                    </div>
                );
            },
        },
        {
            id: 'contact',
            header: 'Kontak',
            cell: ({ row }) => {
                const tenant = row.original;

                return (
                    <div className="flex flex-col gap-0.5 text-xs text-muted-foreground min-w-0">
                        <span className="text-foreground truncate">{tenant.contact_email || '-'}</span>
                        {tenant.phone && (
                            <span className="flex items-center gap-1">
                                <Phone className="size-3 text-muted-foreground shrink-0" />
                                {tenant.phone}
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            accessorKey: 'partnership',
            header: 'Status Kemitraan',
            cell: ({ row }) => (
                <CalonMitraPartnershipBadge partnership={row.original.partnership} />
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
                                <span className="sr-only">Aksi Calon Mitra</span>
                                <MoreHorizontal className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="w-48"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <DropdownMenuLabel>Aksi Mitra</DropdownMenuLabel>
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
