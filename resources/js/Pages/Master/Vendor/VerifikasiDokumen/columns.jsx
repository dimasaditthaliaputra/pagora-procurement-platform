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
    Ban,
    Building2,
    CheckCircle2,
    Clock,
    Eye,
    MoreHorizontal,
    Phone,
    ShieldAlert,
    ShieldCheck,
    XCircle,
} from 'lucide-react';

export function VerificationStatusBadge({ status, isActive = true }) {
    if (isActive === false) {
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

export function getColumns({ onViewDetail, onApprove, onReject, onBlock, onUnblock } = {}) {
    return [
        {
            accessorKey: 'company_name',
            header: 'Vendor',
            cell: ({ row }) => {
                const vendor = row.original;

                return (
                    <div className="flex flex-col gap-1 py-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <Building2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <span className="font-semibold text-foreground truncate">
                                    {vendor.company_name}
                                </span>
                            </div>
                            {vendor.has_duplicate_documents && (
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
            id: 'progress',
            header: 'Progres',
            cell: ({ row }) => {
                const documents = row.original.documents ?? [];
                const processed = documents.filter((doc) => doc.verification_status !== 'pending').length;

                return (
                    <span className="text-sm text-muted-foreground whitespace-nowrap">
                        <span className="font-semibold text-foreground">{processed}</span> dari{' '}
                        <span className="font-semibold text-foreground">{documents.length}</span> diverifikasi
                    </span>
                );
            },
        },
        {
            accessorKey: 'verification_status',
            header: 'Status',
            cell: ({ row }) => (
                <VerificationStatusBadge
                    status={row.original.verification_status}
                    isActive={row.original.is_active ?? true}
                />
            ),
        },
        {
            id: 'actions',
            header: () => <span className="sr-only">Aksi</span>,
            cell: ({ row }) => {
                const vendor = row.original;
                const pendingDocsCount = (vendor.documents ?? []).filter(
                    (doc) => doc.verification_status === 'pending'
                ).length;
                const canVerify = Boolean(
                    onApprove && onReject && pendingDocsCount > 0 && vendor.is_active !== false
                );
                const canBlock = Boolean(
                    onBlock && vendor.verification_status === 'approved' && vendor.is_active !== false
                );
                const canUnblock = Boolean(onUnblock && vendor.is_active === false);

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
                                    onClick={() => onViewDetail(vendor)}
                                    className="cursor-pointer whitespace-nowrap"
                                >
                                    <Eye className="mr-2 size-4 shrink-0" />
                                    Lihat Detail
                                </DropdownMenuItem>
                                {canVerify && (
                                    <>
                                        <DropdownMenuItem
                                            onClick={() => onApprove(vendor)}
                                            className="cursor-pointer whitespace-nowrap"
                                        >
                                            <CheckCircle2 className="mr-2 size-4 shrink-0 text-emerald-600" />
                                            Setujui Vendor
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            onClick={() => onReject(vendor)}
                                            className="text-destructive focus:text-destructive cursor-pointer whitespace-nowrap"
                                        >
                                            <XCircle className="mr-2 size-4 shrink-0" />
                                            Tolak Vendor
                                        </DropdownMenuItem>
                                    </>
                                )}
                                {canBlock && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            onClick={() => onBlock(vendor)}
                                            className="text-destructive focus:text-destructive cursor-pointer whitespace-nowrap"
                                        >
                                            <Ban className="mr-2 size-4 shrink-0" />
                                            Blokir Vendor
                                        </DropdownMenuItem>
                                    </>
                                )}
                                {canUnblock && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            onClick={() => onUnblock(vendor)}
                                            className="cursor-pointer whitespace-nowrap"
                                        >
                                            <ShieldCheck className="mr-2 size-4 shrink-0 text-emerald-600" />
                                            Buka Blokir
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
