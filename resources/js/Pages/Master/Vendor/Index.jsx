import { useState, useEffect, useMemo, useRef } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    useReactTable,
    getCoreRowModel,
} from '@tanstack/react-table';
import {
    Building2,
    CheckCircle2,
    Clock,
    FilterX,
    MailPlus,
    Search,
    Store,
    XCircle,
} from 'lucide-react';
import DashboardLayout from '@/Layouts/DashboardLayout';
import { DataTable } from '@/Components/data-table/data-table';
import { DataTablePagination } from '@/Components/data-table/data-table-pagination';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';
import { Card, CardContent } from '@/Components/ui/card';
import { Combobox } from '@/Components/combobox';
import { cn, sortCategoriesWithLainnyaLast } from '@/lib/utils';
import { getColumns } from './columns';
import { VendorDetailDialog } from './components/VendorDetailDialog';
import { UndangVendorDialog } from './components/UndangVendorDialog';

function extractPaginationMeta(resource, rows) {
    if (resource?.meta) {
        return {
            current_page: resource.meta.current_page ?? 1,
            last_page: resource.meta.last_page ?? 1,
            per_page: resource.meta.per_page ?? 10,
            total: resource.meta.total ?? rows.length,
            from: resource.meta.from ?? (rows.length > 0 ? 1 : 0),
            to: resource.meta.to ?? rows.length,
        };
    }

    return {
        current_page: resource?.current_page ?? 1,
        last_page: resource?.last_page ?? 1,
        per_page: resource?.per_page ?? 10,
        total: resource?.total ?? rows.length,
        from: resource?.from ?? (rows.length > 0 ? 1 : 0),
        to: resource?.to ?? rows.length,
    };
}

export default function VendorIndex({
    vendors,
    partner_stats = {},
    province_options = [],
    filters = {},
    can_manage = false,
    kategori_options = [],
}) {
    const data = vendors?.data ?? [];
    const meta = extractPaginationMeta(vendors, data);
    const sortedCategoryOptions = useMemo(
        () => sortCategoriesWithLainnyaLast(kategori_options),
        [kategori_options]
    );
    const locationOptions = useMemo(
        () => [
            { value: 'all', label: 'Semua Lokasi' },
            ...province_options.map((province) => ({ value: province, label: province })),
        ],
        [province_options]
    );

    const [search, setSearch] = useState(filters.search ?? '');
    const [lokasiFilter, setLokasiFilter] = useState(filters.lokasi || 'all');
    const [categoryFilter, setCategoryFilter] = useState(filters.category ?? 'all');
    const [partnershipStatus, setPartnershipStatus] = useState(filters.partnership_status ?? 'all');
    const [loading, setLoading] = useState(false);

    const [selectedVendor, setSelectedVendor] = useState(null);
    const [detailDialogOpen, setDetailDialogOpen] = useState(false);
    const [undangDialogOpen, setUndangDialogOpen] = useState(false);

    const isFirstRender = useRef(true);

    useEffect(() => {
        setSearch(filters.search ?? '');
        setLokasiFilter(filters.lokasi || 'all');
        setCategoryFilter(filters.category ?? 'all');
        setPartnershipStatus(filters.partnership_status ?? 'all');
    }, [filters.search, filters.lokasi, filters.category, filters.partnership_status]);

    const applyFilters = (overrides = {}) => {
        const nextParams = {
            search: search.trim() || undefined,
            lokasi: lokasiFilter !== 'all' ? lokasiFilter : undefined,
            category: categoryFilter !== 'all' ? categoryFilter : undefined,
            partnership_status: partnershipStatus !== 'all' ? partnershipStatus : undefined,
            per_page: meta.per_page,
            page: 1,
            ...overrides,
        };

        Object.keys(nextParams).forEach((key) => {
            if (nextParams[key] === undefined || nextParams[key] === '') {
                delete nextParams[key];
            }
        });

        router.get('/master/vendor', nextParams, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    };

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        const timer = setTimeout(() => {
            if (search !== (filters.search ?? '')) {
                applyFilters({ search: search.trim() || undefined });
            }
        }, 350);

        return () => clearTimeout(timer);
    }, [search]);

    const handleStatShortcut = (nextStatus) => {
        const resolved =
            nextStatus === 'all' || partnershipStatus === nextStatus ? 'all' : nextStatus;
        setPartnershipStatus(resolved);
        applyFilters({
            partnership_status: resolved !== 'all' ? resolved : undefined,
            page: 1,
        });
    };

    const handleResetFilters = () => {
        setSearch('');
        setLokasiFilter('all');
        setCategoryFilter('all');
        setPartnershipStatus('all');
        router.get('/master/vendor', {}, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    };

    const columns = useMemo(
        () =>
            getColumns({
                onViewDetail: (vendor) => {
                    setSelectedVendor(vendor);
                    setDetailDialogOpen(true);
                },
            }),
        []
    );

    const table = useReactTable({
        data,
        columns,
        getRowId: (row) => row.uuid,
        getCoreRowModel: getCoreRowModel(),
        manualPagination: true,
        pageCount: meta.last_page,
    });

    const hasActiveFilters =
        Boolean(search) || lokasiFilter !== 'all' || categoryFilter !== 'all' || partnershipStatus !== 'all';

    return (
        <DashboardLayout
            breadcrumbs={[
                { label: 'Rekanan Vendor', href: '/master/vendor' },
            ]}
        >
            <Head title="Rekanan Vendor - PAGORA" />

            <div className="flex flex-col gap-5 min-w-0 w-full">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                            <Building2 className="size-6 text-primary shrink-0" />
                            <span>Rekanan Vendor</span>
                        </h1>
                        <p className="text-sm text-muted-foreground mt-1">
                            Tinjau profil vendor aktif terverifikasi, dokumen legalitas, serta kelola status kemitraan pengadaan.
                        </p>
                    </div>
                    {can_manage && (
                        <div className="shrink-0">
                            <Button
                                onClick={() => setUndangDialogOpen(true)}
                                className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-sm"
                            >
                                <MailPlus className="size-4" />
                                Undang Vendor Baru
                            </Button>
                        </div>
                    )}
                </div>

                {/* 4 Compact Clickable Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <Card
                        role="button"
                        tabIndex={0}
                        onClick={() => handleStatShortcut('all')}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleStatShortcut('all');
                            }
                        }}
                        className={cn(
                            'shadow-2xs cursor-pointer transition-colors hover:border-primary/40',
                            partnershipStatus === 'all' && 'border-primary/60 bg-primary/[0.03]'
                        )}
                    >
                        <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground truncate">
                                    Total Rekanan
                                </p>
                                <p className="text-xl font-bold tracking-tight text-foreground mt-0.5 tabular-nums">
                                    {partner_stats.total ?? 0}
                                </p>
                            </div>
                            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                                <Store className="size-4" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        role="button"
                        tabIndex={0}
                        onClick={() => handleStatShortcut('agreed')}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleStatShortcut('agreed');
                            }
                        }}
                        className={cn(
                            'shadow-2xs cursor-pointer transition-colors hover:border-emerald-500/40',
                            partnershipStatus === 'agreed' && 'border-emerald-500/60 bg-emerald-500/[0.04]'
                        )}
                    >
                        <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground truncate">
                                    Kemitraan Aktif
                                </p>
                                <p className="text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                                    {partner_stats.agreed ?? 0}
                                </p>
                            </div>
                            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                                <CheckCircle2 className="size-4" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        role="button"
                        tabIndex={0}
                        onClick={() => handleStatShortcut('pending')}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleStatShortcut('pending');
                            }
                        }}
                        className={cn(
                            'shadow-2xs cursor-pointer transition-colors hover:border-amber-500/40',
                            partnershipStatus === 'pending' && 'border-amber-500/60 bg-amber-500/[0.04]'
                        )}
                    >
                        <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground truncate">
                                    Menunggu Respons
                                </p>
                                <p className="text-xl font-bold tracking-tight text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                                    {partner_stats.pending ?? 0}
                                </p>
                            </div>
                            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                                <Clock className="size-4" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        role="button"
                        tabIndex={0}
                        onClick={() => handleStatShortcut('terminated')}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleStatShortcut('terminated');
                            }
                        }}
                        className={cn(
                            'shadow-2xs cursor-pointer transition-colors hover:border-destructive/40',
                            partnershipStatus === 'terminated' && 'border-destructive/60 bg-destructive/[0.04]'
                        )}
                    >
                        <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-muted-foreground truncate">
                                    Ditolak / Berakhir
                                </p>
                                <p className="text-xl font-bold tracking-tight text-destructive mt-0.5 tabular-nums">
                                    {partner_stats.terminated ?? 0}
                                </p>
                            </div>
                            <div className="flex size-9 items-center justify-center rounded-lg bg-destructive/10 text-destructive shrink-0">
                                <XCircle className="size-4" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Responsive Filter Toolbar (w-full) */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-4 rounded-lg border bg-card/60 backdrop-blur-xs">
                    <div className="grid flex-1 grid-cols-1 sm:grid-cols-12 xl:flex xl:flex-row xl:items-center gap-2.5 min-w-0">
                        <div className="relative w-full min-w-0 sm:col-span-12 lg:col-span-4 xl:flex-1 xl:min-w-[180px]">
                            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground pointer-events-none" />
                            <Input
                                type="text"
                                placeholder="Cari nama perusahaan atau email..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-9 h-9 w-full bg-background"
                            />
                        </div>

                        <div className="w-full min-w-0 sm:col-span-4 lg:col-span-3 xl:w-44 xl:shrink-0">
                            <Combobox
                                options={locationOptions}
                                value={lokasiFilter}
                                onChange={(val) => {
                                    const nextLokasi = val || 'all';
                                    setLokasiFilter(nextLokasi);
                                    applyFilters({
                                        lokasi: nextLokasi !== 'all' ? nextLokasi : undefined,
                                        page: 1,
                                    });
                                }}
                                placeholder="Semua Lokasi"
                                searchPlaceholder="Cari nama provinsi..."
                                emptyMessage="Provinsi tidak ditemukan."
                                className="h-9 w-full bg-background"
                            />
                        </div>

                        <div className="w-full min-w-0 sm:col-span-4 lg:col-span-3 xl:w-44 xl:shrink-0">
                            <Select
                                value={categoryFilter}
                                onValueChange={(val) => {
                                    setCategoryFilter(val);
                                    applyFilters({
                                        category: val !== 'all' ? val : undefined,
                                        page: 1,
                                    });
                                }}
                            >
                                <SelectTrigger className="h-9 text-sm w-full bg-background">
                                    <SelectValue placeholder="Semua Kategori" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Kategori</SelectItem>
                                    {sortedCategoryOptions.map((kategori) => (
                                        <SelectItem key={kategori} value={kategori}>
                                            {kategori}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="w-full min-w-0 sm:col-span-4 lg:col-span-2 xl:w-44 xl:shrink-0">
                            <Select
                                value={partnershipStatus}
                                onValueChange={(val) => {
                                    setPartnershipStatus(val);
                                    applyFilters({
                                        partnership_status: val !== 'all' ? val : undefined,
                                        page: 1,
                                    });
                                }}
                            >
                                <SelectTrigger className="h-9 text-sm w-full bg-background">
                                    <SelectValue placeholder="Semua Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Status</SelectItem>
                                    <SelectItem value="agreed">Kemitraan Aktif</SelectItem>
                                    <SelectItem value="pending">Menunggu Respons</SelectItem>
                                    <SelectItem value="none">Belum Bermitra</SelectItem>
                                    <SelectItem value="terminated">Ditolak atau Berakhir</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {hasActiveFilters && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleResetFilters}
                            className="h-9 gap-1 text-muted-foreground hover:text-foreground cursor-pointer shrink-0 self-start xl:self-auto whitespace-nowrap"
                        >
                            <FilterX className="size-4" />
                            Reset Filter
                        </Button>
                    )}
                </div>

                {/* Data Table */}
                <div className="space-y-4 min-w-0">
                    <DataTable
                        table={table}
                        columns={columns}
                        loading={loading}
                        emptyMessage={
                            hasActiveFilters
                                ? 'Vendor tidak ditemukan dengan filter saat ini.'
                                : 'Belum ada vendor aktif terverifikasi yang tersedia.'
                        }
                        onRowClick={(vendor) => {
                            setSelectedVendor(vendor);
                            setDetailDialogOpen(true);
                        }}
                    />
                    <DataTablePagination
                        meta={meta}
                        onPageChange={(page) => applyFilters({ page })}
                        onPerPageChange={(perPage) => applyFilters({ per_page: perPage, page: 1 })}
                    />
                </div>
            </div>

            {/* Modals */}
            <VendorDetailDialog
                vendor={selectedVendor}
                open={detailDialogOpen}
                onOpenChange={setDetailDialogOpen}
                canManage={can_manage}
            />

            <UndangVendorDialog
                open={undangDialogOpen}
                onOpenChange={setUndangDialogOpen}
                kategoriOptions={sortedCategoryOptions}
            />
        </DashboardLayout>
    );
}
