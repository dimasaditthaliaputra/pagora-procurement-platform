import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import {
    AlertTriangle,
    Building2,
    CheckCircle2,
    Clock,
    Eye,
    Mail,
    MoreHorizontal,
    User,
    XCircle,
} from 'lucide-react';

export function VerificationStatusBadge({ status }) {
    switch (status) {
        case 'approved':
            return (
                <Badge
                    variant="outline"
                    className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium inline-flex items-center gap-1.5"
                >
                    <CheckCircle2 className="size-3.5" />
                    Disetujui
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
        default:
            return (
                <Badge
                    variant="outline"
                    className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-medium inline-flex items-center gap-1.5"
                >
                    <Clock className="size-3.5" />
                    Menunggu Verifikasi
                </Badge>
            );
    }
}

export function getColumns({ onViewDetail, onApprove, onReject } = {}) {
    return [
        {
            accessorKey: 'company_name',
            header: 'Tenant',
            cell: ({ row }) => {
                const tenant = row.original;

                return (
                    <div className="flex flex-wrap items-center gap-2 py-0.5 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                            <Building2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span className="font-semibold text-foreground truncate">
                                {tenant.company_name}
                            </span>
                        </div>
                        {tenant.has_duplicate_documents && (
                            <Badge
                                variant="outline"
                                className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400 gap-1 text-[10px] font-medium px-1.5 py-0.5 shrink-0"
                                title="Dokumen legalitas terdeteksi digunakan oleh entitas lain"
                            >
                                <AlertTriangle className="size-3 shrink-0" />
                                Duplikasi Dokumen
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        {
            id: 'owner',
            header: 'Kontak Pemilik',
            cell: ({ row }) => {
                const owner = row.original.owner;

                if (!owner) {
                    return <span className="text-xs text-muted-foreground">-</span>;
                }

                return (
                    <div className="flex flex-col gap-0.5 text-xs">
                        <div className="flex items-center gap-1.5 font-medium text-foreground">
                            <User className="size-3.5 text-muted-foreground shrink-0" />
                            <span>{owner.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Mail className="size-3 text-muted-foreground shrink-0" />
                            <span>{owner.email}</span>
                        </div>
                    </div>
                );
            },
        },
        {
            accessorKey: 'verification_status',
            header: 'Status',
            cell: ({ row }) => (
                <VerificationStatusBadge status={row.original.verification_status} />
            ),
        },
        {
            id: 'actions',
            header: () => <span className="sr-only">Aksi</span>,
            cell: ({ row }) => {
                const tenant = row.original;
                const canVerify =
                    tenant.verification_status === 'pending' && Boolean(onApprove) && Boolean(onReject);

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
                                    <span className="sr-only">Aksi Verifikasi Tenant</span>
                                    <MoreHorizontal className="size-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="w-48"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <DropdownMenuLabel>Aksi Verifikasi</DropdownMenuLabel>
                                <DropdownMenuItem
                                    onClick={() => onViewDetail(tenant)}
                                    className="cursor-pointer whitespace-nowrap"
                                >
                                    <Eye className="mr-2 size-4 shrink-0" />
                                    Lihat Detail
                                </DropdownMenuItem>
                                {canVerify && (
                                    <>
                                        <DropdownMenuItem
                                            onClick={() => onApprove(tenant)}
                                            className="cursor-pointer whitespace-nowrap"
                                        >
                                            <CheckCircle2 className="mr-2 size-4 shrink-0 text-emerald-600" />
                                            Setujui Tenant
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            onClick={() => onReject(tenant)}
                                            className="text-destructive focus:text-destructive cursor-pointer whitespace-nowrap"
                                        >
                                            <XCircle className="mr-2 size-4 shrink-0" />
                                            Tolak Tenant
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                );
            },
        },
    ];
}

