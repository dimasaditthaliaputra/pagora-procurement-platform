import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import {
    AlertTriangle,
    Building2,
    CheckCircle2,
    Clock,
    Eye,
    Phone,
    ShieldAlert,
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

export function getColumns({ onViewDetail }) {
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
            header: () => <div className="text-right">Aksi</div>,
            cell: ({ row }) => (
                <div className="flex items-center justify-end">
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-xs font-normal cursor-pointer"
                        onClick={() => onViewDetail(row.original)}
                    >
                        <Eye className="size-3.5" />
                        <span>Tinjau</span>
                    </Button>
                </div>
            ),
        },
    ];
}
