import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Edit, MoreHorizontal, Trash2 } from 'lucide-react';
import { DataTableColumnHeader } from '@/Components/data-table/data-table-column-header';
import { Button } from '@/Components/ui/button';
import { Badge } from '@/Components/ui/badge';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/Components/ui/alert-dialog';
import { LoadingButton } from '@/Components/loading-button';
import { notify } from '@/lib/notify';

export function getColumns({ onSortChange }) {
    return [
        {
            accessorKey: 'sku',
            meta: {
                headClassName: 'w-20',
                cellClassName: 'w-20 whitespace-nowrap',
            },
            header: ({ column }) => (
                <DataTableColumnHeader
                    column={column}
                    title="SKU"
                    onSortChange={onSortChange}
                />
            ),
            cell: ({ row }) => {
                const sku = row.getValue('sku');
                return sku ? (
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-muted">
                        {sku}
                    </span>
                ) : (
                    <span className="text-xs text-muted-foreground italic">-</span>
                );
            },
        },
        {
            accessorKey: 'name',
            meta: {
                headClassName: 'min-w-[180px]',
                cellClassName: 'min-w-[180px]',
            },
            header: ({ column }) => (
                <DataTableColumnHeader
                    column={column}
                    title="Nama Komoditas"
                    onSortChange={onSortChange}
                />
            ),
            cell: ({ row }) => {
                const komoditas = row.original;
                return (
                    <span className="font-medium text-foreground">{komoditas.name}</span>
                );
            },
        },
        {
            accessorKey: 'category_name',
            meta: {
                headClassName: 'w-44 whitespace-nowrap',
                cellClassName: 'w-44 whitespace-nowrap',
            },
            header: 'Kategori',
            cell: ({ row }) => {
                const kategori = row.getValue('category_name');
                return kategori ? (
                    <Badge variant="outline" className="font-normal">
                        {kategori}
                    </Badge>
                ) : (
                    <span className="text-xs text-muted-foreground italic">-</span>
                );
            },
        },
        {
            accessorKey: 'unit',
            meta: {
                headClassName: 'w-24 whitespace-nowrap',
                cellClassName: 'w-24 whitespace-nowrap',
            },
            header: ({ column }) => (
                <DataTableColumnHeader
                    column={column}
                    title="Satuan"
                    onSortChange={onSortChange}
                />
            ),
            cell: ({ row }) => (
                <span className="text-sm uppercase font-semibold text-muted-foreground">
                    {row.getValue('unit')}
                </span>
            ),
        },
        {
            accessorKey: 'is_active',
            meta: {
                headClassName: 'w-24 whitespace-nowrap',
                cellClassName: 'w-24 whitespace-nowrap',
            },
            header: ({ column }) => (
                <DataTableColumnHeader
                    column={column}
                    title="Status"
                    onSortChange={onSortChange}
                />
            ),
            cell: ({ row }) => {
                const isActive = row.getValue('is_active');
                return isActive ? (
                    <Badge variant='green'>
                        Aktif
                    </Badge>
                ) : (
                    <Badge variant="secondary" className="text-muted-foreground">
                        Non-aktif
                    </Badge>
                );
            },
        },
        {
            id: 'actions',
            meta: {
                headClassName: 'w-14 text-right',
                cellClassName: 'w-14 text-right',
            },
            header: () => <span className="sr-only">Aksi</span>,
            cell: ({ row }) => <ActionCell komoditas={row.original} />,
        },
    ];
}

function ActionCell({ komoditas }) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const handleDelete = () => {
        setDeleting(true);
        router.delete(`/master/komoditas/${komoditas.uuid}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDialogOpen(false);
            },
            onError: () => {
                notify.validationFailed();
            },
            onFinish: () => {
                setDeleting(false);
            },
        });
    };

    const canUpdate = komoditas.can?.update ?? false;
    const canDelete = komoditas.can?.delete ?? false;

    if (!canUpdate && !canDelete) {
        return null;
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
                    className="w-48"
                    onClick={(e) => e.stopPropagation()}
                >
                    <DropdownMenuLabel>Aksi Komoditas</DropdownMenuLabel>
                    {canUpdate && (
                        <DropdownMenuItem asChild className="cursor-pointer whitespace-nowrap">
                            <Link href={`/master/komoditas/${komoditas.uuid}/edit`}>
                                <Edit className="mr-2 size-4 shrink-0" />
                                Ubah Komoditas
                            </Link>
                        </DropdownMenuItem>
                    )}
                    {canUpdate && canDelete && <DropdownMenuSeparator />}
                    {canDelete && (
                        <DropdownMenuItem
                            onClick={() => setDialogOpen(true)}
                            className="text-destructive focus:text-destructive cursor-pointer whitespace-nowrap"
                        >
                            <Trash2 className="mr-2 size-4 shrink-0" />
                            Hapus Komoditas
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus Komoditas</AlertDialogTitle>
                        <AlertDialogDescription>
                            Apakah Anda yakin ingin menghapus komoditas{' '}
                            <strong>{komoditas.name}</strong>?
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
                        <LoadingButton
                            variant="destructive"
                            loading={deleting}
                            loadingText="Menghapus..."
                            onClick={handleDelete}
                        >
                            Ya, Hapus
                        </LoadingButton>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
