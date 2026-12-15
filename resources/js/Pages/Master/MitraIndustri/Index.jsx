import { useState, useEffect, useMemo, useRef } from 'react';
import { Head, router } from '@inertiajs/react';
import { useReactTable, getCoreRowModel } from '@tanstack/react-table';
import {
    Building2,
    CheckCircle2,
    Clock,
    FilterX,
    Handshake,
    Search,
    ShieldAlert,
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
import { Badge } from '@/Components/ui/badge';
import { cn } from '@/lib/utils';

// Import Tenant Dialogs & Columns
import { getColumns as getTenantColumns } from '@/Pages/Master/Tenant/VerifikasiDokumen/columns';
import { ApprovalDialog as TenantApprovalDialog } from '@/Pages/Master/Tenant/VerifikasiDokumen/components/ApprovalDialog';
import { RejectionDialog as TenantRejectionDialog } from '@/Pages/Master/Tenant/VerifikasiDokumen/components/RejectionDialog';
import { DetailDialog as TenantDetailDialog } from '@/Pages/Master/Tenant/VerifikasiDokumen/components/DetailDialog';

// Import Vendor Verification & Block/Unblock Dialogs & Columns
import { getColumns as getVendorDocColumns } from '@/Pages/Master/Vendor/VerifikasiDokumen/columns';
import { ApprovalDialog as VendorDocApprovalDialog } from '@/Pages/Master/Vendor/VerifikasiDokumen/components/ApprovalDialog';
import { RejectionDialog as VendorDocRejectionDialog } from '@/Pages/Master/Vendor/VerifikasiDokumen/components/RejectionDialog';
import { DetailDialog as VendorDocDetailDialog } from '@/Pages/Master/Vendor/VerifikasiDokumen/components/DetailDialog';
import { BlokirDialog as VendorBlokirDialog } from '@/Pages/Master/Vendor/components/BlokirDialog';
import { BukaBlokirDialog as VendorBukaBlokirDialog } from '@/Pages/Master/Vendor/components/BukaBlokirDialog';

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

export default function MitraIndustriIndex({
    active_tab = 'tenant',
    tenants,
    tenant_stats = {},
    vendor_stats = {},
    vendor_tab_stats = null,
    vendor_docs,
    filters = {},
}) {
    const isFirstRender = useRef(true);

    // Filter states
    const [search, setSearch] = useState(filters.search ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? 'all');
    const [loading, setLoading] = useState(false);

    // Sync filters when props change
    useEffect(() => {
        setSearch(filters.search ?? '');
        setStatusFilter(filters.status ?? 'all');
    }, [filters.search, filters.status]);

    // Dialog states for Tenant
    const [selectedTenant, setSelectedTenant] = useState(null);
    const [tenantApproveOpen, setTenantApproveOpen] = useState(false);
    const [tenantRejectOpen, setTenantRejectOpen] = useState(false);
    const [tenantDetailOpen, setTenantDetailOpen] = useState(false);

    // Dialog states for Vendor Doc
    const [selectedVendorDoc, setSelectedVendorDoc] = useState(null);
    const [selectedVendorForDoc, setSelectedVendorForDoc] = useState(null);
    const [vendorDocApproveOpen, setVendorDocApproveOpen] = useState(false);
    const [vendorDocRejectOpen, setVendorDocRejectOpen] = useState(false);
    const [vendorDocDetailOpen, setVendorDocDetailOpen] = useState(false);

    // Dialog states for Vendor Action (Block / Unblock)
    const [selectedVendorAction, setSelectedVendorAction] = useState(null);
    const [vendorBlokirOpen, setVendorBlokirOpen] = useState(false);
    const [vendorBukaBlokirOpen, setVendorBukaBlokirOpen] = useState(false);

    // Apply URL filter change
    const applyFilters = (overrides = {}) => {
        const nextParams = {
            tab: active_tab,
            search: search.trim() || undefined,
            status: statusFilter !== 'all' ? statusFilter : undefined,
            per_page: filters.per_page ?? 10,
            page: 1,
            ...overrides,
        };

        // Clean undefined
        Object.keys(nextParams).forEach((k) => {
            if (nextParams[k] === undefined) delete nextParams[k];
        });

        router.get('/manajemen/mitra-industri', nextParams, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    };

    // Debounced search
    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        const timer = setTimeout(() => {
            if (search !== (filters.search ?? '')) {
                applyFilters({ search: search.trim() || undefined, page: 1 });
            }
        }, 350);

        return () => clearTimeout(timer);
    }, [search]);

    const handleTabChange = (nextTab) => {
        setSearch('');
        setStatusFilter('all');
        router.get(
            '/manajemen/mitra-industri',
            {
                tab: nextTab,
                page: 1,
            },
            {
                preserveState: false,
                preserveScroll: true,
            }
        );
    };

    const handleResetFilter = () => {
        setSearch('');
        setStatusFilter('all');
        router.get(
            '/manajemen/mitra-industri',
            {
                tab: active_tab,
            },
            {
                preserveState: true,
                preserveScroll: true,
            }
        );
    };

    // Tenant Table Setup
    const tenantData = tenants?.data ?? [];
    const tenantMeta = extractPaginationMeta(tenants, tenantData);
    const tenantColumns = useMemo(
        () =>
            getTenantColumns({
                onViewDetail: (tenant) => {
                    setSelectedTenant(tenant);
                    setTenantDetailOpen(true);
                },
                onApprove: (tenant) => {
                    setSelectedTenant(tenant);
                    setTenantApproveOpen(true);
                },
                onReject: (tenant) => {
                    setSelectedTenant(tenant);
                    setTenantRejectOpen(true);
                },
            }),
        []
    );
    const tenantTable = useReactTable({
        data: tenantData,
        columns: tenantColumns,
        getRowId: (row) => row.uuid,
        getCoreRowModel: getCoreRowModel(),
        manualPagination: true,
        pageCount: tenantMeta.last_page,
    });

    // Vendor Doc Table Setup
    const vendorDocData = vendor_docs?.data ?? [];
    const vendorDocMeta = extractPaginationMeta(vendor_docs, vendorDocData);
    const vendorDocColumns = useMemo(
        () =>
            getVendorDocColumns({
                onViewDetail: (vendor) => {
                    setSelectedVendorForDoc(vendor);
                    setVendorDocDetailOpen(true);
                },
                onApprove: (vendor) => {
                    setSelectedVendorForDoc(vendor);
                    setVendorDocApproveOpen(true);
                },
                onReject: (vendor) => {
                    setSelectedVendorForDoc(vendor);
                    setVendorDocRejectOpen(true);
                },
                onBlock: (vendor) => {
                    setSelectedVendorAction(vendor);
                    setVendorBlokirOpen(true);
                },
                onUnblock: (vendor) => {
                    setSelectedVendorAction(vendor);
                    setVendorBukaBlokirOpen(true);
                },
            }),
        []
    );
    const vendorDocTable = useReactTable({
        data: vendorDocData,
        columns: vendorDocColumns,
        getRowId: (row) => row.uuid,
        getCoreRowModel: getCoreRowModel(),
        manualPagination: true,
        pageCount: vendorDocMeta.last_page,
    });

    const vendorStats = vendor_tab_stats ?? {
        total: vendor_stats.total_vendors ?? 0,
        approved: vendor_stats.active_vendors ?? 0,
        pending: vendor_stats.pending_review_vendors ?? 0,
        blocked: vendor_stats.blocked_vendors ?? 0,
    };

    const hasFilter = Boolean(search) || statusFilter !== 'all';

    const handleVendorStatFilter = (nextStatus) => {
        const resolved = nextStatus === 'all' || statusFilter === nextStatus ? 'all' : nextStatus;
        setStatusFilter(resolved);
        applyFilters({
            status: resolved !== 'all' ? resolved : undefined,
            page: 1,
        });
    };

    const handleTenantStatFilter = (nextStatus) => {
        const resolved = nextStatus === 'all' || statusFilter === nextStatus ? 'all' : nextStatus;
        setStatusFilter(resolved);
        applyFilters({
            status: resolved !== 'all' ? resolved : undefined,
            page: 1,
        });
    };

    return (
        <DashboardLayout
            breadcrumbs={[
                { label: 'Mitra Industri', href: '/manajemen/mitra-industri' },
            ]}
        >
            <Head title="Manajemen Mitra Industri - Superadmin - PAGORA" />

            <div className="flex flex-col gap-5 min-w-0 w-full">
                {/* Header */}
                <div className="flex flex-col gap-1.5 min-w-0">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                        <Handshake className="size-6 text-primary shrink-0" />
                        Manajemen Mitra Industri
                    </h1>
                    <p className="text-sm text-muted-foreground max-w-3xl">
                        Pusat kendali mitra platform: kelola verifikasi legalitas tenant perusahaan buyer
                        serta tata kelola vendor rekanan industri secara terpadu.
                    </p>
                </div>

                {/* Primary Tabs: Tenant vs Vendor */}
                <div className="flex items-center gap-2 border-b pb-3">
                    <button
                        type="button"
                        onClick={() => handleTabChange('tenant')}
                        className={cn(
                            'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer',
                            active_tab === 'tenant'
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                        )}
                    >
                        <Building2 className="size-4 shrink-0" />
                        <span>Tenant</span>
                        {typeof tenant_stats?.pending === 'number' && tenant_stats.pending > 0 && (
                            <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-[10px] leading-4">
                                {tenant_stats.pending}
                            </Badge>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => handleTabChange('vendor')}
                        className={cn(
                            'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer',
                            active_tab === 'vendor'
                                ? 'bg-primary text-primary-foreground shadow-xs'
                                : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                        )}
                    >
                        <Store className="size-4 shrink-0" />
                        <span>Vendor</span>
                        {typeof vendor_stats?.pending_review_vendors === 'number' && vendor_stats.pending_review_vendors > 0 && (
                            <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-[10px] leading-4">
                                {vendor_stats.pending_review_vendors}
                            </Badge>
                        )}
                    </button>
                </div>

                {/* TAB 1: TENANT */}
                {active_tab === 'tenant' && (
                    <div className="flex flex-col gap-5 min-w-0 w-full">
                        {/* 4 Compact Clickable Stat Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <Card
                                role="button"
                                tabIndex={0}
                                onClick={() => handleTenantStatFilter('all')}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleTenantStatFilter('all');
                                    }
                                }}
                                className={cn(
                                    'shadow-2xs cursor-pointer transition-colors hover:border-primary/40',
                                    statusFilter === 'all' && 'border-primary/60 bg-primary/[0.03]'
                                )}
                            >
                                <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-muted-foreground truncate">
                                            Total Tenant Terdaftar
                                        </p>
                                        <p className="text-xl font-bold tracking-tight text-foreground mt-0.5 tabular-nums">
                                            {tenant_stats.total ?? 0}
                                        </p>
                                    </div>
                                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                                        <Building2 className="size-4" />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card
                                role="button"
                                tabIndex={0}
                                onClick={() => handleTenantStatFilter('approved')}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleTenantStatFilter('approved');
                                    }
                                }}
                                className={cn(
                                    'shadow-2xs cursor-pointer transition-colors hover:border-emerald-500/40',
                                    statusFilter === 'approved' && 'border-emerald-500/60 bg-emerald-500/[0.04]'
                                )}
                            >
                                <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-muted-foreground truncate">
                                            Tenant Terverifikasi
                                        </p>
                                        <p className="text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                                            {tenant_stats.approved ?? 0}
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
                                onClick={() => handleTenantStatFilter('pending')}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleTenantStatFilter('pending');
                                    }
                                }}
                                className={cn(
                                    'shadow-2xs cursor-pointer transition-colors hover:border-amber-500/40',
                                    statusFilter === 'pending' && 'border-amber-500/60 bg-amber-500/[0.04]'
                                )}
                            >
                                <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-muted-foreground truncate">
                                            Menunggu Verifikasi
                                        </p>
                                        <p className="text-xl font-bold tracking-tight text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                                            {tenant_stats.pending ?? 0}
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
                                onClick={() => handleTenantStatFilter('rejected')}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleTenantStatFilter('rejected');
                                    }
                                }}
                                className={cn(
                                    'shadow-2xs cursor-pointer transition-colors hover:border-destructive/40',
                                    statusFilter === 'rejected' && 'border-destructive/60 bg-destructive/[0.04]'
                                )}
                            >
                                <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-muted-foreground truncate">
                                            Pendaftaran Ditolak
                                        </p>
                                        <p className="text-xl font-bold tracking-tight text-destructive mt-0.5 tabular-nums">
                                            {tenant_stats.rejected ?? 0}
                                        </p>
                                    </div>
                                    <div className="flex size-9 items-center justify-center rounded-lg bg-destructive/10 text-destructive shrink-0">
                                        <XCircle className="size-4" />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Filter Toolbar */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-lg border bg-card/60 backdrop-blur-xs">
                            <div className="grid flex-1 grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                                <div className="relative w-full min-w-0 sm:col-span-8 lg:col-span-9">
                                    <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground pointer-events-none" />
                                    <Input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Cari tenant, email, NPWP..."
                                        className="pl-9 h-9 w-full bg-background"
                                    />
                                </div>

                                <div className="w-full min-w-0 sm:col-span-4 lg:col-span-3">
                                    <Select
                                        value={statusFilter}
                                        onValueChange={(val) => {
                                            setStatusFilter(val);
                                            applyFilters({
                                                status: val !== 'all' ? val : undefined,
                                                page: 1,
                                            });
                                        }}
                                    >
                                        <SelectTrigger className="h-9 text-sm w-full bg-background">
                                            <SelectValue placeholder="Semua Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Semua Status</SelectItem>
                                            <SelectItem value="pending">Menunggu Verifikasi</SelectItem>
                                            <SelectItem value="approved">Terverifikasi</SelectItem>
                                            <SelectItem value="rejected">Ditolak</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {hasFilter && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleResetFilter}
                                    className="h-9 gap-1 text-muted-foreground hover:text-foreground cursor-pointer shrink-0 self-start lg:self-auto whitespace-nowrap"
                                >
                                    <FilterX className="size-4" />
                                    Reset Filter
                                </Button>
                            )}
                        </div>

                        {/* Tenant DataTable */}
                        <div className="space-y-4 min-w-0">
                            <DataTable
                                table={tenantTable}
                                loading={loading}
                                emptyMessage={hasFilter ? 'Tenant tidak ditemukan dengan filter saat ini.' : 'Belum ada pendaftaran tenant.'}
                                onRowClick={(tenant) => {
                                    setSelectedTenant(tenant);
                                    setTenantDetailOpen(true);
                                }}
                            />
                            <DataTablePagination
                                meta={tenantMeta}
                                onPageChange={(page) => applyFilters({ page })}
                                onPerPageChange={(perPage) => applyFilters({ per_page: perPage, page: 1 })}
                            />
                        </div>

                        {/* Tenant Dialogs */}
                        <TenantApprovalDialog
                            tenant={selectedTenant}
                            open={tenantApproveOpen}
                            onOpenChange={setTenantApproveOpen}
                            actionUrl={`/manajemen/mitra-industri/tenant/${selectedTenant?.uuid}/verifikasi`}
                        />
                        <TenantRejectionDialog
                            tenant={selectedTenant}
                            open={tenantRejectOpen}
                            onOpenChange={setTenantRejectOpen}
                            actionUrl={`/manajemen/mitra-industri/tenant/${selectedTenant?.uuid}/verifikasi`}
                        />
                        <TenantDetailDialog
                            tenant={selectedTenant}
                            open={tenantDetailOpen}
                            onOpenChange={setTenantDetailOpen}
                            onApprove={(tenant) => {
                                setSelectedTenant(tenant);
                                setTenantDetailOpen(false);
                                setTenantApproveOpen(true);
                            }}
                            onReject={(tenant) => {
                                setSelectedTenant(tenant);
                                setTenantDetailOpen(false);
                                setTenantRejectOpen(true);
                            }}
                        />
                    </div>
                )}

                {/* TAB 2: VENDOR */}
                {active_tab === 'vendor' && (
                    <div className="flex flex-col gap-5 min-w-0 w-full">
                        {/* 4 Compact Clickable Stat Cards for Vendor */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <Card
                                role="button"
                                tabIndex={0}
                                onClick={() => handleVendorStatFilter('all')}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleVendorStatFilter('all');
                                    }
                                }}
                                className={cn(
                                    'shadow-2xs cursor-pointer transition-colors hover:border-primary/40',
                                    statusFilter === 'all' && 'border-primary/60 bg-primary/[0.03]'
                                )}
                            >
                                <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-muted-foreground truncate">
                                            Total Vendor
                                        </p>
                                        <p className="text-xl font-bold tracking-tight text-foreground mt-0.5 tabular-nums">
                                            {vendorStats.total ?? 0}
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
                                onClick={() => handleVendorStatFilter('approved')}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleVendorStatFilter('approved');
                                    }
                                }}
                                className={cn(
                                    'shadow-2xs cursor-pointer transition-colors hover:border-emerald-500/40',
                                    statusFilter === 'approved' && 'border-emerald-500/60 bg-emerald-500/[0.04]'
                                )}
                            >
                                <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-muted-foreground truncate">
                                            Disetujui
                                        </p>
                                        <p className="text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                                            {vendorStats.approved ?? 0}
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
                                onClick={() => handleVendorStatFilter('pending')}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleVendorStatFilter('pending');
                                    }
                                }}
                                className={cn(
                                    'shadow-2xs cursor-pointer transition-colors hover:border-amber-500/40',
                                    statusFilter === 'pending' && 'border-amber-500/60 bg-amber-500/[0.04]'
                                )}
                            >
                                <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-muted-foreground truncate">
                                            Menunggu Verifikasi
                                        </p>
                                        <p className="text-xl font-bold tracking-tight text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                                            {vendorStats.pending ?? 0}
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
                                onClick={() => handleVendorStatFilter('blocked')}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleVendorStatFilter('blocked');
                                    }
                                }}
                                className={cn(
                                    'shadow-2xs cursor-pointer transition-colors hover:border-destructive/40',
                                    statusFilter === 'blocked' && 'border-destructive/60 bg-destructive/[0.04]'
                                )}
                            >
                                <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-muted-foreground truncate">
                                            Diblokir
                                        </p>
                                        <p className="text-xl font-bold tracking-tight text-destructive mt-0.5 tabular-nums">
                                            {vendorStats.blocked ?? 0}
                                        </p>
                                    </div>
                                    <div className="flex size-9 items-center justify-center rounded-lg bg-destructive/10 text-destructive shrink-0">
                                        <ShieldAlert className="size-4" />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Filter Toolbar */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-lg border bg-card/60 backdrop-blur-xs">
                            <div className="grid flex-1 grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                                <div className="relative w-full min-w-0 sm:col-span-8 lg:col-span-9">
                                    <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground pointer-events-none" />
                                    <Input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Cari vendor, email, telepon, atau komoditas..."
                                        className="pl-9 h-9 w-full bg-background"
                                    />
                                </div>

                                <div className="w-full min-w-0 sm:col-span-4 lg:col-span-3">
                                    <Select
                                        value={statusFilter}
                                        onValueChange={(val) => {
                                            setStatusFilter(val);
                                            applyFilters({
                                                status: val !== 'all' ? val : undefined,
                                                page: 1,
                                            });
                                        }}
                                    >
                                        <SelectTrigger className="h-9 text-sm w-full bg-background">
                                            <SelectValue placeholder="Semua Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Semua Status</SelectItem>
                                            <SelectItem value="pending">Menunggu Verifikasi</SelectItem>
                                            <SelectItem value="approved">Disetujui</SelectItem>
                                            <SelectItem value="rejected">Ditolak</SelectItem>
                                            <SelectItem value="blocked">Diblokir</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {hasFilter && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleResetFilter}
                                    className="h-9 gap-1 text-muted-foreground hover:text-foreground cursor-pointer shrink-0 self-start lg:self-auto whitespace-nowrap"
                                >
                                    <FilterX className="size-4" />
                                    Reset Filter
                                </Button>
                            )}
                        </div>

                        {/* Unified Vendor DataTable */}
                        <div className="space-y-4 min-w-0">
                            <DataTable
                                table={vendorDocTable}
                                loading={loading}
                                emptyMessage={hasFilter ? 'Vendor tidak ditemukan dengan filter saat ini.' : 'Belum ada data vendor terdaftar.'}
                                onRowClick={(vendor) => {
                                    setSelectedVendorForDoc(vendor);
                                    setVendorDocDetailOpen(true);
                                }}
                            />
                            <DataTablePagination
                                meta={vendorDocMeta}
                                onPageChange={(page) => applyFilters({ page })}
                                onPerPageChange={(perPage) => applyFilters({ per_page: perPage, page: 1 })}
                            />
                        </div>

                        {/* Vendor Dialogs */}
                        <VendorDocApprovalDialog
                            vendor={selectedVendorForDoc}
                            open={vendorDocApproveOpen}
                            onOpenChange={setVendorDocApproveOpen}
                            actionUrl={
                                selectedVendorForDoc?.uuid
                                    ? `/manajemen/mitra-industri/vendor/${selectedVendorForDoc.uuid}/verifikasi-semua`
                                    : undefined
                            }
                        />
                        <VendorDocRejectionDialog
                            vendor={selectedVendorForDoc}
                            open={vendorDocRejectOpen}
                            onOpenChange={setVendorDocRejectOpen}
                            actionUrl={
                                selectedVendorForDoc?.uuid
                                    ? `/manajemen/mitra-industri/vendor/${selectedVendorForDoc.uuid}/verifikasi-semua`
                                    : undefined
                            }
                        />
                        <VendorDocDetailDialog
                            vendor={
                                vendor_docs?.data?.find((v) => v.uuid === selectedVendorForDoc?.uuid) ??
                                selectedVendorForDoc
                            }
                            open={vendorDocDetailOpen}
                            onOpenChange={setVendorDocDetailOpen}
                            bulkVerifyUrl={
                                selectedVendorForDoc?.uuid
                                    ? `/manajemen/mitra-industri/vendor/${selectedVendorForDoc.uuid}/verifikasi-semua`
                                    : undefined
                            }
                            onBlock={(vendor) => {
                                setSelectedVendorAction(vendor);
                                setVendorBlokirOpen(true);
                            }}
                            onUnblock={(vendor) => {
                                setSelectedVendorAction(vendor);
                                setVendorBukaBlokirOpen(true);
                            }}
                        />
                        <VendorBlokirDialog
                            vendor={selectedVendorAction}
                            open={vendorBlokirOpen}
                            onOpenChange={setVendorBlokirOpen}
                            actionUrl={`/manajemen/mitra-industri/vendor/${selectedVendorAction?.uuid}/blokir`}
                        />
                        <VendorBukaBlokirDialog
                            vendor={selectedVendorAction}
                            open={vendorBukaBlokirOpen}
                            onOpenChange={setVendorBukaBlokirOpen}
                            actionUrl={`/manajemen/mitra-industri/vendor/${selectedVendorAction?.uuid}/buka-blokir`}
                        />
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}