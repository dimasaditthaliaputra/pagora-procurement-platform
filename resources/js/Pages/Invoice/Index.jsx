import { useState, useEffect, useMemo, useRef } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { getCoreRowModel, useReactTable } from '@tanstack/react-table';
import {
    FileText,
    Plus,
    Search,
    FilterX,
    Receipt,
    Clock,
} from 'lucide-react';

import DashboardLayout from '@/Layouts/DashboardLayout';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';
import { DataTable } from '@/Components/data-table/data-table';
import { DataTablePagination } from '@/Components/data-table/data-table-pagination';
import { getColumns } from '@/Pages/Invoice/columns';

const formatRupiah = (value) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(value ?? 0));

export default function InvoiceIndex({
    invoices,
    filters: rawFilters = {},
}) {
    const filters = Array.isArray(rawFilters) ? {} : rawFilters;
    const data = invoices?.data ?? [];

    const meta = invoices?.meta ?? {
        current_page: 1,
        last_page: 1,
        per_page: 10,
        total: data.length,
        from: data.length ? 1 : 0,
        to: data.length,
    };

    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status_matching ?? 'all');
    const isInitialMount = useRef(true);

    const handleFilterChange = (params = {}) => {
        const query = {
            search: params.search ?? search,
            status_matching: params.status_matching ?? status,
            page: params.page ?? meta.current_page,
            per_page: meta.per_page,
        };

        if (!query.search) delete query.search;
        if (query.status_matching === 'all') delete query.status_matching;

        router.get('/invoice', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: ['invoices', 'filters'],
        });
    };

    useEffect(() => {
        if (isInitialMount.current) {
            isInitialMount.current = false;
            return;
        }

        const timer = setTimeout(() => {
            handleFilterChange({ page: 1 });
        }, 400);

        return () => clearTimeout(timer);
    }, [search]);

    const handleReset = () => {
        setSearch('');
        setStatus('all');

        router.get('/invoice', {}, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: ['invoices', 'filters'],
        });
    };

    const handleStatusChange = (value) => {
        setStatus(value);
        handleFilterChange({
            status_matching: value,
            page: 1,
        });
    };

    const totalTagihan = data.reduce(
        (total, invoice) => total + Number(invoice.jumlah_tagihan ?? 0),
        0
    );

    const pendingCount = data.filter(
        (invoice) => invoice.status_matching === 'pending'
    ).length;

    const matchedCount = data.filter(
        (invoice) => invoice.status_matching === 'matched'
    ).length;

    const hasFilter = Boolean(search.trim()) || status !== 'all';

    const columns = useMemo(() => getColumns(), []);

    const table = useReactTable({
        data,
        columns,
        getRowId: (row) => row.uuid,
        getCoreRowModel: getCoreRowModel(),
        manualPagination: true,
        pageCount: meta.last_page,
    });

    const breadcrumbs = [
        { label: 'Invoice Vendor', href: '/invoice' },
    ];

    return (
        <DashboardLayout breadcrumbs={breadcrumbs}>
            <Head title="Invoice Vendor - PAGORA" />

            <div className="flex flex-col gap-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                            <Receipt className="size-6 text-primary" />
                            Invoice Vendor
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Kelola dan terbitkan tagihan berdasarkan barang yang telah lolos pemeriksaan QC.
                        </p>
                    </div>

                    <Button asChild className="gap-2 shadow-sm">
                        <Link href="/invoice/create">
                            <Plus className="size-4" />
                            Terbitkan Tagihan
                        </Link>
                    </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-border/60 bg-card p-4 shadow-2xs">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-medium text-muted-foreground">
                                Total Invoice
                            </p>
                            <FileText className="size-5 text-primary" />
                        </div>
                        <p className="mt-3 text-2xl font-bold">
                            {meta.total ?? data.length}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Invoice diterbitkan
                        </p>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-card p-4 shadow-2xs">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-medium text-muted-foreground">
                                Menunggu Verifikasi
                            </p>
                            <Clock className="size-5 text-amber-600" />
                        </div>
                        <p className="mt-3 text-2xl font-bold">{pendingCount}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Invoice berstatus pending pada halaman ini
                        </p>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-card p-4 shadow-2xs">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-medium text-muted-foreground">
                                Nilai Tagihan Halaman Ini
                            </p>
                            <Receipt className="size-5 text-emerald-600" />
                        </div>
                        <p className="mt-3 truncate text-xl font-bold">
                            {formatRupiah(totalTagihan)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {matchedCount} invoice sudah sesuai
                        </p>
                    </div>
                </div>

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-lg border bg-card/60 backdrop-blur-xs">
                    <div className="grid flex-1 grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <div className="relative w-full min-w-0 sm:col-span-7 lg:col-span-8">
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                            <Input
                                placeholder="Cari nomor invoice atau nomor PO..."
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                className="pl-9 h-9 w-full bg-background"
                            />
                        </div>

                        <div className="w-full min-w-0 sm:col-span-5 lg:col-span-4">
                            <Select
                                value={status}
                                onValueChange={handleStatusChange}
                            >
                                <SelectTrigger className="h-9 text-sm w-full bg-background">
                                    <SelectValue placeholder="Semua Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Status</SelectItem>
                                    <SelectItem value="pending">Menunggu Verifikasi</SelectItem>
                                    <SelectItem value="matched">Sesuai</SelectItem>
                                    <SelectItem value="mismatched">Tidak Sesuai</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {hasFilter && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleReset}
                            className="h-9 gap-1 text-muted-foreground hover:text-foreground cursor-pointer shrink-0 self-start lg:self-auto whitespace-nowrap"
                        >
                            <FilterX className="size-4" />
                            Reset Filter
                        </Button>
                    )}
                </div>

                <div className="space-y-4">
                    <DataTable
                        table={table}
                        emptyMessage="Invoice yang sudah diterbitkan akan tampil di sini."
                        onRowClick={(invoice) => router.visit(`/invoice/${invoice.uuid}`)}
                    />

                    <DataTablePagination
                        meta={meta}
                        onPageChange={(page) => handleFilterChange({ page })}
                        onPerPageChange={(perPage) => {
                            router.get('/invoice', {
                                search,
                                status_matching: status === 'all' ? undefined : status,
                                per_page: perPage,
                                page: 1,
                            }, {
                                preserveState: true,
                                preserveScroll: true,
                                replace: true,
                                only: ['invoices', 'filters'],
                            });
                        }}
                    />
                </div>
            </div>
        </DashboardLayout>
    );
}
