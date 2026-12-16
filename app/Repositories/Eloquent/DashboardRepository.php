<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\NegotiationStatus;
use App\Enums\RoleName;
use App\Enums\StatusItemPenerimaan;
use App\Enums\StatusKerjaSama;
use App\Enums\StatusMatching;
use App\Enums\StatusPengiriman;
use App\Enums\StatusPurchaseOrder;
use App\Enums\StatusSengketa;
use App\Enums\StatusUndanganVendor;
use App\Enums\VerificationStatus;
use App\Helpers\LocationHelper;
use App\Models\CommodityCategory;
use App\Models\DokumenLegalitasVendor;
use App\Models\Invoice;
use App\Models\KerjaSama;
use App\Models\Komoditas;
use App\Models\PenerimaanBarang;
use App\Models\PenerimaanBarangItem;
use App\Models\Pengiriman;
use App\Models\PerusahaanBuyer;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\Sengketa;
use App\Models\TenantCommodity;
use App\Models\UndanganVendor;
use App\Models\User;
use App\Models\Vendor;
use App\Repositories\Contracts\DashboardRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class DashboardRepository implements DashboardRepositoryInterface
{
    private const INDONESIAN_SHORT_MONTHS = [
        1 => 'Jan',
        2 => 'Feb',
        3 => 'Mar',
        4 => 'Apr',
        5 => 'Mei',
        6 => 'Jun',
        7 => 'Jul',
        8 => 'Agu',
        9 => 'Sep',
        10 => 'Okt',
        11 => 'Nov',
        12 => 'Des',
    ];

    /**
     * Safely execute a count query, returning 0 if the underlying table is not yet migrated or was renamed.
     *
     * @param  callable(): int  $callback
     */
    private function safeCount(callable $callback): int
    {
        try {
            return (int) $callback();
        } catch (Throwable) {
            return 0;
        }
    }

    /**
     * Safely execute an aggregate query that returns a single row/object.
     *
     * @param  callable(): mixed  $callback
     */
    private function safeFirst(callable $callback): ?object
    {
        try {
            $result = $callback();

            return is_object($result) ? $result : null;
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * Build a conditional COUNT expression: COUNT(*) FILTER (WHERE condition) in pgsql/sqlite,
     * or COUNT(CASE WHEN condition THEN 1 END) in other drivers.
     */
    private function countFilter(string $condition): string
    {
        $driver = DB::connection()->getDriverName();

        if (in_array($driver, ['pgsql', 'sqlite'], true)) {
            return "COUNT(*) FILTER (WHERE {$condition})";
        }

        return "COUNT(CASE WHEN {$condition} THEN 1 END)";
    }

    /**
     * Build a conditional SUM expression: SUM(column) FILTER (WHERE condition) in pgsql/sqlite,
     * or SUM(CASE WHEN condition THEN column ELSE 0 END) in other drivers.
     */
    private function sumFilter(string $column, string $condition): string
    {
        $driver = DB::connection()->getDriverName();

        if (in_array($driver, ['pgsql', 'sqlite'], true)) {
            return "COALESCE(SUM({$column}) FILTER (WHERE {$condition}), 0)";
        }

        return "COALESCE(SUM(CASE WHEN {$condition} THEN {$column} ELSE 0 END), 0)";
    }

    /**
     * Get SQL expression for formatting date column to 'YYYY-MM' according to DB driver.
     */
    private function monthKeyExpression(string $column = 'created_at'): string
    {
        $driver = DB::connection()->getDriverName();

        return match ($driver) {
            'pgsql' => "to_char({$column}, 'YYYY-MM')",
            'sqlite' => "strftime('%Y-%m', {$column})",
            default => "DATE_FORMAT({$column}, '%Y-%m')",
        };
    }

    /**
     * Safely execute a grouped monthly count query, returning an array of ['YYYY-MM' => int].
     *
     * @param  callable(): array<string, int|numeric>  $callback
     * @return array<string, int>
     */
    private function safeMonthlyCounts(callable $callback): array
    {
        try {
            return (array) $callback();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * Safely execute a grouped monthly metrics query, returning an iterable of rows.
     *
     * @param  callable(): mixed  $callback
     * @return iterable<mixed>
     */
    private function safeMonthlyMetrics(callable $callback): iterable
    {
        try {
            return $callback();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getSuperadminSummaryMetrics(): array
    {
        $buyerAgg = $this->safeFirst(fn () => PerusahaanBuyer::query()
            ->selectRaw("
                COUNT(*) as total,
                {$this->countFilter("verification_status = 'pending'")} as pending,
                {$this->countFilter("verification_status = 'approved'")} as approved,
                {$this->countFilter("verification_status = 'rejected'")} as rejected,
                {$this->countFilter("verification_status = 'approved' AND is_active = true")} as active
            ")
            ->first()
        );

        $vendorAgg = $this->safeFirst(fn () => Vendor::query()
            ->selectRaw("
                COUNT(*) as total,
                {$this->countFilter("verification_status = 'pending' AND is_active = true AND blocked_at IS NULL")} as pending,
                {$this->countFilter("verification_status = 'approved' AND is_active = true AND blocked_at IS NULL")} as approved,
                {$this->countFilter("verification_status = 'rejected' AND is_active = true AND blocked_at IS NULL")} as rejected,
                {$this->countFilter('is_active = false OR blocked_at IS NOT NULL')} as blocked,
                {$this->countFilter("verification_status = 'approved' AND is_active = true AND blocked_at IS NULL")} as active
            ")
            ->first()
        );

        $vendorPendingDocuments = $this->safeCount(
            static fn (): int => DokumenLegalitasVendor::query()
                ->where('verification_status', VerificationStatus::Pending->value)
                ->whereHas('vendor')
                ->count()
        );

        $commodityAgg = $this->safeFirst(fn () => Komoditas::query()
            ->selectRaw("
                COUNT(*) as total,
                {$this->countFilter('is_active = true')} as active,
                {$this->countFilter("api_reference_code IS NOT NULL AND api_reference_code != ''")} as with_api_code
            ")
            ->first()
        );

        $categoryAgg = $this->safeFirst(fn () => CommodityCategory::query()
            ->selectRaw("
                COUNT(*) as total,
                {$this->countFilter('is_active = true')} as active
            ")
            ->first()
        );

        $userAgg = $this->safeFirst(fn () => User::query()
            ->selectRaw("
                COUNT(*) as total,
                {$this->countFilter('is_active = true')} as active
            ")
            ->first()
        );

        $partnershipAgg = $this->safeFirst(fn () => KerjaSama::query()
            ->selectRaw("
                COUNT(*) as total,
                {$this->countFilter("status = 'agreed'")} as agreed,
                {$this->countFilter("status = 'pending'")} as pending
            ")
            ->first()
        );

        $purchaseOrdersTotal = $this->safeCount(static function (): int {
            try {
                return PurchaseOrder::query()->count();
            } catch (Throwable) {
                return DB::table('purchase_order')->whereNull('deleted_at')->count();
            }
        });

        $disputesOpen = $this->safeCount(static function (): int {
            return Sengketa::query()
                ->whereIn('status', [
                    StatusSengketa::Open->value,
                    StatusSengketa::AwaitingResponse->value,
                    StatusSengketa::InMediation->value,
                ])
                ->count();
        });

        $commoditiesTotal = (int) ($commodityAgg->total ?? 0);
        $commoditiesActive = (int) ($commodityAgg->active ?? 0);
        $usersTotal = (int) ($userAgg->total ?? 0);
        $usersActive = (int) ($userAgg->active ?? 0);

        return [
            'tenants' => [
                'total' => (int) ($buyerAgg->total ?? 0),
                'pending' => (int) ($buyerAgg->pending ?? 0),
                'approved' => (int) ($buyerAgg->approved ?? 0),
                'rejected' => (int) ($buyerAgg->rejected ?? 0),
                'active' => (int) ($buyerAgg->active ?? 0),
            ],
            'vendors' => [
                'total' => (int) ($vendorAgg->total ?? 0),
                'pending' => (int) ($vendorAgg->pending ?? 0),
                'approved' => (int) ($vendorAgg->approved ?? 0),
                'rejected' => (int) ($vendorAgg->rejected ?? 0),
                'active' => (int) ($vendorAgg->active ?? 0),
                'blocked' => (int) ($vendorAgg->blocked ?? 0),
                'pending_documents' => $vendorPendingDocuments,
            ],
            'commodities' => [
                'total' => $commoditiesTotal,
                'active' => $commoditiesActive,
                'inactive' => max(0, $commoditiesTotal - $commoditiesActive),
                'with_api_code' => (int) ($commodityAgg->with_api_code ?? 0),
                'categories_total' => (int) ($categoryAgg->total ?? 0),
                'categories_active' => (int) ($categoryAgg->active ?? 0),
            ],
            'users' => [
                'total' => $usersTotal,
                'active' => $usersActive,
                'inactive' => max(0, $usersTotal - $usersActive),
            ],
            'ecosystem' => [
                'partnerships_total' => (int) ($partnershipAgg->total ?? 0),
                'partnerships_agreed' => (int) ($partnershipAgg->agreed ?? 0),
                'partnerships_pending' => (int) ($partnershipAgg->pending ?? 0),
                'purchase_orders_total' => $purchaseOrdersTotal,
                'disputes_open' => $disputesOpen,
            ],
        ];
    }

    /**
     * {@inheritDoc}
     */
    public function getPendingTenants(int $limit = 5): array
    {
        try {
            return PerusahaanBuyer::query()
                ->where('verification_status', VerificationStatus::Pending->value)
                ->with([
                    'users' => static function ($query): void {
                        $query->with('role')->orderBy('id');
                    },
                ])
                ->withCount('legalDocuments')
                ->orderByDesc('created_at')
                ->limit($limit)
                ->get()
                ->map(static function (PerusahaanBuyer $tenant): array {
                    $owner = $tenant->users->first(
                        static fn (User $u): bool => $u->roleName() === RoleName::Owner
                    ) ?? $tenant->users->first();

                    $docsCount = (int) ($tenant->legal_documents_count ?? 0);
                    if ($docsCount === 0 && ! empty($tenant->legal_document_path)) {
                        $docsCount = 1;
                    }

                    return [
                        'uuid' => $tenant->uuid,
                        'company_name' => $tenant->company_name,
                        'tax_number' => $tenant->tax_number,
                        'phone' => $tenant->phone,
                        'address' => $tenant->address,
                        'owner_name' => $owner?->name,
                        'owner_email' => $owner?->email,
                        'documents_count' => $docsCount,
                        'created_at' => $tenant->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getPendingVendors(int $limit = 5): array
    {
        try {
            return Vendor::query()
                ->where(function ($query): void {
                    $query->where('verification_status', VerificationStatus::Pending->value)
                        ->orWhereHas('legalDocuments', static function ($docQuery): void {
                            $docQuery->where('verification_status', VerificationStatus::Pending->value);
                        });
                })
                ->with(['commodityCategories:id,uuid,name'])
                ->withCount([
                    'legalDocuments as total_documents_count',
                    'legalDocuments as pending_documents_count' => static function ($docQuery): void {
                        $docQuery->where('verification_status', VerificationStatus::Pending->value);
                    },
                ])
                ->orderByDesc('created_at')
                ->limit($limit)
                ->get()
                ->map(static function (Vendor $vendor): array {
                    $categoryNames = $vendor->commodityCategories
                        ->pluck('name')
                        ->filter()
                        ->values()
                        ->all();

                    if (empty($categoryNames) && ! empty($vendor->kategori_komoditas)) {
                        $categoryNames = array_values(array_filter(
                            array_map('trim', explode(',', (string) $vendor->kategori_komoditas))
                        ));
                    }

                    return [
                        'uuid' => $vendor->uuid,
                        'company_name' => $vendor->company_name,
                        'business_entity' => $vendor->business_entity,
                        'contact_email' => $vendor->contact_email,
                        'phone' => $vendor->phone,
                        'is_pkp' => (bool) $vendor->is_pkp,
                        'commodity_categories' => $categoryNames,
                        'pending_documents_count' => (int) ($vendor->pending_documents_count ?? 0),
                        'total_documents_count' => (int) ($vendor->total_documents_count ?? 0),
                        'created_at' => $vendor->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getBlockedVendors(int $limit = 5): array
    {
        try {
            return Vendor::query()
                ->where(function ($query): void {
                    $query->where('is_active', false)
                        ->orWhereNotNull('blocked_at');
                })
                ->with('blockedByUser:id,uuid,name')
                ->orderByDesc('blocked_at')
                ->orderByDesc('updated_at')
                ->limit($limit)
                ->get()
                ->map(static function (Vendor $vendor): array {
                    return [
                        'uuid' => $vendor->uuid,
                        'company_name' => $vendor->company_name,
                        'contact_email' => $vendor->contact_email,
                        'block_reason' => $vendor->block_reason ?: 'Dinonaktifkan secara global oleh Superadmin.',
                        'blocked_by_name' => $vendor->blockedByUser?->name ?? 'Superadmin',
                        'blocked_at' => ($vendor->blocked_at ?? $vendor->updated_at)?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getUserRoleDistribution(): array
    {
        try {
            $roles = Role::query()
                ->withCount([
                    'users as total_users_count',
                    'users as active_users_count' => static function ($query): void {
                        $query->where('is_active', true);
                    },
                ])
                ->get()
                ->keyBy('name');
        } catch (Throwable) {
            $roles = collect();
        }

        $distribution = [];

        foreach (RoleName::cases() as $roleCase) {
            /** @var Role|null $roleModel */
            $roleModel = $roles->get($roleCase->value);

            $distribution[] = [
                'role' => $roleCase->value,
                'label' => $roleCase->label(),
                'total' => (int) ($roleModel?->total_users_count ?? 0),
                'active' => (int) ($roleModel?->active_users_count ?? 0),
            ];
        }

        return $distribution;
    }

    /**
     * {@inheritDoc}
     */
    public function getCommodityCategoryDistribution(int $limit = 6): array
    {
        try {
            return CommodityCategory::query()
                ->withCount(['commodities', 'vendors'])
                ->orderByDesc('commodities_count')
                ->orderBy('name')
                ->limit($limit)
                ->get()
                ->map(static function (CommodityCategory $category): array {
                    return [
                        'uuid' => $category->uuid,
                        'name' => $category->name,
                        'is_active' => (bool) $category->is_active,
                        'commodities_count' => (int) ($category->commodities_count ?? 0),
                        'vendors_count' => (int) ($category->vendors_count ?? 0),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getMonthlyPlatformGrowth(int $months = 6): array
    {
        $safeMonths = max(1, min($months, 12));
        $startDate = Carbon::now()->startOfMonth()->subMonths($safeMonths - 1);

        $monthExpr = $this->monthKeyExpression('created_at');

        $tenantCounts = $this->safeMonthlyCounts(
            fn (): array => PerusahaanBuyer::query()
                ->where('created_at', '>=', $startDate)
                ->selectRaw("{$monthExpr} as month_key, COUNT(*) as aggregate")
                ->groupByRaw($monthExpr)
                ->pluck('aggregate', 'month_key')
                ->all()
        );

        $vendorCounts = $this->safeMonthlyCounts(
            fn (): array => Vendor::query()
                ->where('created_at', '>=', $startDate)
                ->selectRaw("{$monthExpr} as month_key, COUNT(*) as aggregate")
                ->groupByRaw($monthExpr)
                ->pluck('aggregate', 'month_key')
                ->all()
        );

        $poCounts = $this->safeMonthlyCounts(
            fn (): array => PurchaseOrder::query()
                ->where('created_at', '>=', $startDate)
                ->selectRaw("{$monthExpr} as month_key, COUNT(*) as aggregate")
                ->groupByRaw($monthExpr)
                ->pluck('aggregate', 'month_key')
                ->all()
        );

        $buckets = [];
        for ($i = 0; $i < $safeMonths; $i++) {
            $monthCursor = $startDate->copy()->addMonths($i);
            $key = $monthCursor->format('Y-m');
            $monthNum = (int) $monthCursor->format('n');
            $monthName = self::INDONESIAN_SHORT_MONTHS[$monthNum] ?? $monthCursor->format('M');

            $buckets[$key] = [
                'month_key' => $key,
                'label' => $monthName.' '.$monthCursor->format('Y'),
                'tenants_count' => (int) ($tenantCounts[$key] ?? 0),
                'vendors_count' => (int) ($vendorCounts[$key] ?? 0),
                'purchase_orders_count' => (int) ($poCounts[$key] ?? 0),
            ];
        }

        return array_values($buckets);
    }

    /**
     * {@inheritDoc}
     */
    public function getRecentGovernanceActivities(int $limit = 8): array
    {
        $events = collect();

        try {
            $recentTenants = PerusahaanBuyer::query()
                ->orderByDesc('updated_at')
                ->limit(4)
                ->get();

            foreach ($recentTenants as $tenant) {
                $status = $tenant->verification_status;
                if ($status === VerificationStatus::Approved) {
                    $title = "Tenant Disetujui: {$tenant->company_name}";
                    $desc = 'Verifikasi akun dan dokumen legalitas perusahaan buyer telah disetujui.';
                    $tone = 'success';
                } elseif ($status === VerificationStatus::Rejected) {
                    $title = "Tenant Ditolak: {$tenant->company_name}";
                    $desc = $tenant->verification_note ?: 'Pengajuan registrasi tenant ditolak.';
                    $tone = 'danger';
                } else {
                    $title = "Registrasi Tenant Baru: {$tenant->company_name}";
                    $desc = 'Menunggu verifikasi profil perusahaan dan dokumen legalitas oleh Superadmin.';
                    $tone = 'warning';
                }

                $events->push([
                    'uuid' => 'tenant-'.$tenant->uuid,
                    'category' => 'Verifikasi Tenant',
                    'title' => $title,
                    'description' => $desc,
                    'status' => $tone,
                    'action_url' => '/master/tenant/verifikasi-dokumen',
                    'occurred_at' => ($tenant->verified_at ?? $tenant->updated_at ?? $tenant->created_at)?->toISOString(),
                ]);
            }
        } catch (Throwable) {
            // Skip if table is unavailable
        }

        try {
            $recentVendors = Vendor::query()
                ->orderByDesc('updated_at')
                ->limit(4)
                ->get();

            foreach ($recentVendors as $vendor) {
                if (! $vendor->is_active || $vendor->blocked_at !== null) {
                    $title = "Vendor Diblokir Global: {$vendor->company_name}";
                    $desc = $vendor->block_reason ?: 'Akses vendor dicabut secara global oleh Superadmin.';
                    $tone = 'danger';
                    $url = '/master/vendor';
                } elseif ($vendor->verification_status === VerificationStatus::Approved) {
                    $title = "Legalitas Vendor Terverifikasi: {$vendor->company_name}";
                    $desc = 'Perusahaan pemasok telah disetujui dan aktif bertransaksi di platform.';
                    $tone = 'success';
                    $url = '/master/vendor/verifikasi-dokumen';
                } elseif ($vendor->verification_status === VerificationStatus::Rejected) {
                    $title = "Verifikasi Vendor Ditolak: {$vendor->company_name}";
                    $desc = 'Pengajuan dokumen legalitas pemasok ditolak.';
                    $tone = 'danger';
                    $url = '/master/vendor/verifikasi-dokumen';
                } else {
                    $title = "Pendaftaran Vendor Baru: {$vendor->company_name}";
                    $desc = 'Calon rekanan vendor mengunggah dokumen legalitas dan menunggu verifikasi.';
                    $tone = 'warning';
                    $url = '/master/vendor/verifikasi-dokumen';
                }

                $events->push([
                    'uuid' => 'vendor-'.$vendor->uuid,
                    'category' => 'Tata Kelola Vendor',
                    'title' => $title,
                    'description' => $desc,
                    'status' => $tone,
                    'action_url' => $url,
                    'occurred_at' => ($vendor->blocked_at ?? $vendor->updated_at ?? $vendor->created_at)?->toISOString(),
                ]);
            }
        } catch (Throwable) {
            // Skip if table is unavailable
        }

        try {
            $recentCommodities = Komoditas::query()
                ->with('category:id,uuid,name')
                ->orderByDesc('updated_at')
                ->limit(3)
                ->get();

            foreach ($recentCommodities as $commodity) {
                $categoryName = $commodity->category?->name ?? 'Tanpa Kategori';
                $events->push([
                    'uuid' => 'commodity-'.$commodity->uuid,
                    'category' => 'Master Komoditas',
                    'title' => "Komoditas Global: {$commodity->name} ({$commodity->sku})",
                    'description' => "Kategori {$categoryName} • Satuan {$commodity->unit} • Toleransi susut {$commodity->default_shrinkage_tolerance}%",
                    'status' => $commodity->is_active ? 'info' : 'neutral',
                    'action_url' => '/master/komoditas',
                    'occurred_at' => ($commodity->updated_at ?? $commodity->created_at)?->toISOString(),
                ]);
            }
        } catch (Throwable) {
            // Skip if table is unavailable
        }

        return $events
            ->sortByDesc(static fn (array $item): string => (string) ($item['occurred_at'] ?? ''))
            ->take($limit)
            ->values()
            ->all();
    }

    /**
     * {@inheritDoc}
     */
    public function getTenantProfileForManajemen(int $tenantId): ?array
    {
        try {
            $tenant = PerusahaanBuyer::query()->withCount('legalDocuments')->find($tenantId);
            if ($tenant === null) {
                return null;
            }

            $docsCount = (int) ($tenant->legal_documents_count ?? 0);
            if ($docsCount === 0 && ! empty($tenant->legal_document_path)) {
                $docsCount = 1;
            }

            return [
                'uuid' => $tenant->uuid,
                'company_name' => $tenant->company_name,
                'tax_number' => $tenant->tax_number,
                'phone' => $tenant->phone,
                'address' => $tenant->address,
                'verification_status' => $tenant->verification_status?->value ?? 'approved',
                'is_active' => (bool) $tenant->is_active,
                'verified_at' => $tenant->verified_at?->toISOString(),
                'documents_count' => $docsCount,
            ];
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * Count disputes for a specific tenant, falling back to `disputes` table if `sengketa` was renamed.
     *
     * @param  list<string>|null  $statuses
     */
    private function countTenantDisputes(int $tenantId, ?array $statuses = null): int
    {
        return $this->safeCount(static function () use ($tenantId, $statuses): int {
            try {
                $query = Sengketa::query()
                    ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId));

                if ($statuses !== null) {
                    $query->whereIn('status', $statuses);
                }

                return $query->count();
            } catch (Throwable) {
                $query = DB::table('disputes')
                    ->join('purchase_order', 'disputes.purchase_order_id', '=', 'purchase_order.id')
                    ->where('purchase_order.perusahaan_buyer_id', $tenantId);

                if ($statuses !== null) {
                    $query->whereIn('disputes.status', $statuses);
                }

                return $query->count();
            }
        });
    }

    /**
     * {@inheritDoc}
     */
    public function getManajemenSummaryMetrics(int $tenantId): array
    {
        $disputeAgg = $this->safeFirst(fn () => Sengketa::query()
            ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->selectRaw("
            COUNT(*) as total,
            {$this->countFilter("status IN ('open', 'terbuka')")} as open,
            {$this->countFilter("status IN ('in_mediation', 'awaiting_response', 'dalam_mediasi')")} as in_mediation,
            {$this->countFilter("status IN ('resolved', 'selesai')")} as resolved
        ")
            ->first()
        );

        $partnershipAgg = $this->safeFirst(fn () => KerjaSama::query()
            ->where('tenant_id', $tenantId)
            ->selectRaw("
            COUNT(*) as total,
            {$this->countFilter("status = 'agreed'")} as agreed,
            {$this->countFilter("status = 'pending' AND requested_by = 'vendor'")} as pending_incoming,
            {$this->countFilter("status = 'pending' AND requested_by = 'tenant'")} as pending_outgoing,
            {$this->countFilter("status = 'blocked'")} as blocked
        ")
            ->first()
        );

        $invitationsPending = $this->safeCount(static fn (): int => UndanganVendor::query()
            ->where('tenant_id', $tenantId)
            ->where('status', StatusUndanganVendor::Pending->value)
            ->where(static function ($q): void {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->count());

        $totalReceipts = $this->safeCount(static fn (): int => PenerimaanBarang::query()
            ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->count());

        $purchaseOrderAgg = $this->safeFirst(fn () => PurchaseOrder::query()
            ->where('perusahaan_buyer_id', $tenantId)
            ->selectRaw("
            COUNT(*) as total,
            {$this->countFilter("status = '".StatusPurchaseOrder::DalamPengiriman->value."'")} as in_transit
        ")
            ->first()
        );

        $qcItemsAgg = $this->safeFirst(fn () => PenerimaanBarangItem::query()
            ->whereHas('poItem', static fn (Builder $q) => PoItem::filterActive($q))
            ->whereHas('penerimaanBarang.purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->selectRaw("
            {$this->countFilter("status = 'accepted'")} as accepted_items,
            {$this->countFilter("status = 'rejected'")} as rejected_items
        ")
            ->first()
        );

        $globalActiveCommodities = $this->safeCount(static fn (): int => Komoditas::query()
            ->where('is_active', true)
            ->count());

        $tenantCommodityAgg = $this->safeFirst(fn () => TenantCommodity::query()
            ->where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->selectRaw("
            COUNT(*) as tenant_active,
            {$this->countFilter('shrinkage_tolerance IS NOT NULL')} as custom_tolerance_count
        ")
            ->first()
        );

        return [
            'disputes' => [
                'total' => (int) ($disputeAgg->total ?? 0),
                'open' => (int) ($disputeAgg->open ?? 0),
                'in_mediation' => (int) ($disputeAgg->in_mediation ?? 0),
                'resolved' => (int) ($disputeAgg->resolved ?? 0),
            ],
            'partnerships' => [
                'total' => (int) ($partnershipAgg->total ?? 0),
                'agreed' => (int) ($partnershipAgg->agreed ?? 0),
                'pending_incoming' => (int) ($partnershipAgg->pending_incoming ?? 0),
                'pending_outgoing' => (int) ($partnershipAgg->pending_outgoing ?? 0),
                'blocked' => (int) ($partnershipAgg->blocked ?? 0),
                'invitations_pending' => $invitationsPending,
            ],
            'qc_inspections' => [
                'total_receipts' => $totalReceipts,
                'in_transit_orders' => (int) ($purchaseOrderAgg->in_transit ?? 0),
                'accepted_items' => (int) ($qcItemsAgg->accepted_items ?? 0),
                'rejected_items' => (int) ($qcItemsAgg->rejected_items ?? 0),
            ],
            'commodities' => [
                'global_active_total' => $globalActiveCommodities,
                'tenant_active' => (int) ($tenantCommodityAgg->tenant_active ?? 0),
                'custom_tolerance_count' => (int) ($tenantCommodityAgg->custom_tolerance_count ?? 0),
                'active_purchase_orders' => (int) ($purchaseOrderAgg->total ?? 0),
            ],
        ];
    }

    public function getManajemenActiveDisputes(int $tenantId, int $limit = 5): array
    {
        try {
            return Sengketa::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->whereIn('status', [
                    StatusSengketa::Open->value,
                    StatusSengketa::AwaitingResponse->value,
                    StatusSengketa::InMediation->value,
                ])
                ->with([
                    'purchaseOrder.vendor:id,uuid,company_name',
                    'poItem.komoditas:id,uuid,name,unit',
                ])
                ->orderByDesc('opened_at')
                ->orderByDesc('id')
                ->limit($limit)
                ->get()
                ->map(static function (Sengketa $sengketa): array {
                    $po = $sengketa->purchaseOrder;
                    $vendor = $po?->vendor;
                    $commodity = $sengketa->poItem?->komoditas;

                    return [
                        'uuid' => $sengketa->uuid,
                        'short_code' => '#'.Str::upper(substr($sengketa->uuid, 0, 8)),
                        'status' => $sengketa->status->value,
                        'status_label' => $sengketa->status->label(),
                        'trigger_type_label' => $sengketa->triggerLabel(),
                        'reason' => $sengketa->reason,
                        'po_number' => $po?->nomor_po ?? '-',
                        'vendor_name' => $vendor?->company_name ?? '-',
                        'commodity_name' => $commodity?->name,
                        'opened_at' => ($sengketa->opened_at ?? $sengketa->created_at)?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getManajemenVendorPartnerships(int $tenantId, int $limit = 5): array
    {
        try {
            return KerjaSama::query()
                ->where('tenant_id', $tenantId)
                ->with('vendor:id,uuid,company_name,business_entity,contact_email,phone')
                ->orderByRaw("CASE WHEN status = 'pending' THEN 0 WHEN status = 'blocked' THEN 1 ELSE 2 END")
                ->orderByDesc('updated_at')
                ->limit($limit)
                ->get()
                ->map(static function (KerjaSama $partnership): array {
                    $vendor = $partnership->vendor;

                    return [
                        'uuid' => $partnership->uuid,
                        'vendor_uuid' => $vendor?->uuid,
                        'vendor_name' => $vendor?->company_name ?? 'Vendor',
                        'vendor_entity' => $vendor?->business_entity,
                        'vendor_email' => $vendor?->contact_email,
                        'requested_by' => $partnership->requested_by,
                        'status' => $partnership->status->value,
                        'status_label' => $partnership->status->label(),
                        'block_reason' => $partnership->block_reason,
                        'updated_at' => ($partnership->blocked_at ?? $partnership->updated_at ?? $partnership->created_at)?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getManajemenRecentQcRejections(int $tenantId, int $limit = 5): array
    {
        try {
            return PenerimaanBarangItem::query()
                ->where('status', StatusItemPenerimaan::Rejected->value)
                ->whereHas('poItem', static fn (Builder $q) => PoItem::filterActive($q))
                ->whereHas('penerimaanBarang.purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->with([
                    'penerimaanBarang.purchaseOrder.vendor:id,uuid,company_name',
                    'poItem.komoditas:id,uuid,name,unit',
                ])
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit($limit)
                ->get()
                ->map(static function (PenerimaanBarangItem $item): array {
                    $receipt = $item->penerimaanBarang;
                    $po = $receipt?->purchaseOrder;
                    $vendor = $po?->vendor;
                    $poItem = $item->poItem;
                    $commodity = $poItem?->komoditas;
                    $photos = is_array($item->rejection_photos) ? $item->rejection_photos : [];

                    return [
                        'uuid' => $item->uuid,
                        'receipt_uuid' => $receipt?->uuid,
                        'po_number' => $po?->nomor_po ?? '-',
                        'vendor_name' => $vendor?->company_name ?? '-',
                        'commodity_name' => $commodity?->name ?? 'Komoditas',
                        'unit' => $commodity?->unit ?? 'kg',
                        'ordered_quantity' => (float) ($poItem?->jumlah_pesanan ?? 0),
                        'received_quantity' => (float) ($item->received_quantity ?? 0),
                        'notes' => $item->notes,
                        'photos_count' => count($photos),
                        'inspected_at' => ($receipt?->inspected_at ?? $item->created_at)?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getManajemenTenantCommodities(int $tenantId, int $limit = 6): array
    {
        try {
            $tenantConfigs = TenantCommodity::query()
                ->where('tenant_id', $tenantId)
                ->get()
                ->keyBy('commodity_id');

            return Komoditas::query()
                ->where('is_active', true)
                ->with('category:id,uuid,name')
                ->orderBy('name')
                ->limit($limit)
                ->get()
                ->map(static function (Komoditas $commodity) use ($tenantConfigs): array {
                    /** @var TenantCommodity|null $tc */
                    $tc = $tenantConfigs->get($commodity->id);
                    $defaultTol = (float) ($commodity->default_shrinkage_tolerance ?? 0);
                    $effectiveTol = $tc !== null && $tc->shrinkage_tolerance !== null
                        ? (float) $tc->shrinkage_tolerance
                        : $defaultTol;

                    return [
                        'uuid' => $commodity->uuid,
                        'name' => $commodity->name,
                        'sku' => $commodity->sku,
                        'category_name' => $commodity->category?->name ?? 'Umum',
                        'unit' => $commodity->unit,
                        'is_active_for_tenant' => $tc !== null ? (bool) $tc->is_active : false,
                        'default_shrinkage_tolerance' => $defaultTol,
                        'effective_shrinkage_tolerance' => $effectiveTol,
                        'has_custom_tolerance' => $tc !== null && $tc->shrinkage_tolerance !== null,
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getManajemenMonthlyTrend(int $tenantId, int $months = 6): array
    {
        $safeMonths = max(1, min($months, 12));
        $startDate = Carbon::now()->startOfMonth()->subMonths($safeMonths - 1);

        $poMonthExpr = $this->monthKeyExpression('created_at');
        $poCounts = $this->safeMonthlyCounts(
            fn (): array => PurchaseOrder::query()
                ->where('perusahaan_buyer_id', $tenantId)
                ->where('created_at', '>=', $startDate)
                ->selectRaw("{$poMonthExpr} as month_key, COUNT(*) as aggregate")
                ->groupByRaw($poMonthExpr)
                ->pluck('aggregate', 'month_key')
                ->all()
        );

        $qcMonthExpr = $this->monthKeyExpression('goods_receipts.created_at');
        $qcCounts = $this->safeMonthlyCounts(
            fn (): array => PenerimaanBarang::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->where('goods_receipts.created_at', '>=', $startDate)
                ->selectRaw("{$qcMonthExpr} as month_key, COUNT(*) as aggregate")
                ->groupByRaw($qcMonthExpr)
                ->pluck('aggregate', 'month_key')
                ->all()
        );

        $disputeMonthExpr = $this->monthKeyExpression('disputes.created_at');
        $disputeCounts = $this->safeMonthlyCounts(
            fn (): array => Sengketa::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->where('disputes.created_at', '>=', $startDate)
                ->selectRaw("{$disputeMonthExpr} as month_key, COUNT(*) as aggregate")
                ->groupByRaw($disputeMonthExpr)
                ->pluck('aggregate', 'month_key')
                ->all()
        );

        $buckets = [];
        for ($i = 0; $i < $safeMonths; $i++) {
            $monthCursor = $startDate->copy()->addMonths($i);
            $key = $monthCursor->format('Y-m');
            $monthNum = (int) $monthCursor->format('n');
            $monthName = self::INDONESIAN_SHORT_MONTHS[$monthNum] ?? $monthCursor->format('M');

            $buckets[$key] = [
                'month_key' => $key,
                'label' => $monthName.' '.$monthCursor->format('Y'),
                'purchase_orders_count' => (int) ($poCounts[$key] ?? 0),
                'qc_inspections_count' => (int) ($qcCounts[$key] ?? 0),
                'disputes_count' => (int) ($disputeCounts[$key] ?? 0),
            ];
        }

        return array_values($buckets);
    }

    /**
     * {@inheritDoc}
     */
    public function getOwnerSummaryMetrics(int $tenantId): array
    {
        // Agregasi statistik Purchase Order
        $purchaseOrderAgg = $this->safeFirst(fn () => PurchaseOrder::query()
            ->where('perusahaan_buyer_id', $tenantId)
            ->selectRaw("
            COUNT(*) as total,
            {$this->countFilter("status IN ('".StatusPurchaseOrder::Draft->value."', '".StatusPurchaseOrder::MenungguTanggapan->value."', '".StatusPurchaseOrder::Negosiasi->value."')")} as draft_and_negotiation,
            {$this->countFilter("status IN ('".StatusPurchaseOrder::Disepakati->value."', '".StatusPurchaseOrder::DalamPengiriman->value."', '".StatusPurchaseOrder::PartiallyReceived->value."', '".StatusPurchaseOrder::DiterimaGudang->value."')")} as in_execution,
            {$this->countFilter("status IN ('".StatusPurchaseOrder::Ditagih->value."', '".StatusPurchaseOrder::ReadyToPay->value."')")} as invoiced_and_ready_to_pay,
            {$this->countFilter("status = '".StatusPurchaseOrder::Lunas->value."'")} as completed_paid,
            {$this->countFilter("status = '".StatusPurchaseOrder::Sengketa->value."'")} as disputed_orders,
            {$this->countFilter("status = '".StatusPurchaseOrder::Dibatalkan->value."'")} as cancelled_orders
        ")
            ->first()
        );

        $totalOrders = (int) ($purchaseOrderAgg->total ?? 0);
        $draftAndNegotiation = (int) ($purchaseOrderAgg->draft_and_negotiation ?? 0);
        $inExecution = (int) ($purchaseOrderAgg->in_execution ?? 0);
        $invoicedAndReadyToPay = (int) ($purchaseOrderAgg->invoiced_and_ready_to_pay ?? 0);
        $completedPaid = (int) ($purchaseOrderAgg->completed_paid ?? 0);
        $disputedOrders = (int) ($purchaseOrderAgg->disputed_orders ?? 0);
        $cancelledOrders = (int) ($purchaseOrderAgg->cancelled_orders ?? 0);

        // Agregasi nilai seluruh item PO yang sudah disepakati
        $totalAgreedValue = 0.0;

        try {
            $agreedStatuses = [
                StatusPurchaseOrder::Disepakati->value,
                StatusPurchaseOrder::DalamPengiriman->value,
                StatusPurchaseOrder::PartiallyReceived->value,
                StatusPurchaseOrder::DiterimaGudang->value,
                StatusPurchaseOrder::Ditagih->value,
                StatusPurchaseOrder::ReadyToPay->value,
                StatusPurchaseOrder::Lunas->value,
            ];

            $agreedValueQuery = PoItem::query();
            PoItem::filterActive($agreedValueQuery);

            $agreedValueAgg = $agreedValueQuery
                ->whereHas('purchaseOrder', static fn ($q) => $q
                    ->where('perusahaan_buyer_id', $tenantId)
                    ->whereIn('status', $agreedStatuses))
                ->selectRaw('
                COALESCE(
                    SUM(
                        CASE
                            WHEN subtotal > 0 THEN subtotal
                            ELSE COALESCE(jumlah_pesanan, 0)
                                * COALESCE(harga_satuan_po, estimated_unit_price, 0)
                        END
                    ),
                    0
                ) as total_agreed_value
            ')
                ->first();

            $totalAgreedValue = (float) ($agreedValueAgg->total_agreed_value ?? 0);
        } catch (Throwable) {
            $totalAgreedValue = 0.0;
        }

        // Agregasi invoice dan 3-Way Matching
        $invoiceAgg = $this->safeFirst(fn () => Invoice::query()
            ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->selectRaw("
            COUNT(*) as total,
            {$this->countFilter("status_matching = '".StatusMatching::Pending->value."'")} as pending,
            {$this->countFilter("status_matching = '".StatusMatching::Matched->value."'")} as matched,
            {$this->countFilter("status_matching = '".StatusMatching::Mismatched->value."'")} as mismatched,
            COALESCE(SUM(jumlah_tagihan), 0) as total_invoiced_amount,
            COALESCE(SUM(CASE WHEN status_matching = '".StatusMatching::Matched->value."' THEN jumlah_tagihan ELSE 0 END), 0) as matched_amount
        ")
            ->first()
        );

        $invoicesTotal = (int) ($invoiceAgg->total ?? 0);
        $invoicesPending = (int) ($invoiceAgg->pending ?? 0);
        $invoicesMatched = (int) ($invoiceAgg->matched ?? 0);
        $invoicesMismatched = (int) ($invoiceAgg->mismatched ?? 0);
        $totalInvoicedAmount = (float) ($invoiceAgg->total_invoiced_amount ?? 0);
        $matchedAmount = (float) ($invoiceAgg->matched_amount ?? 0);

        // Internal Employees (UC-08)
        $employeesTotal = $this->safeCount(static fn (): int => User::query()
            ->where('tenant_id', $tenantId)
            ->count());

        $employeesActive = $this->safeCount(static fn (): int => User::query()
            ->where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->count());

        $ownerCount = $this->safeCount(static fn (): int => User::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('role', static fn ($q) => $q->where('name', RoleName::Owner->value))
            ->count());

        $manajemenCount = $this->safeCount(static fn (): int => User::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('role', static fn ($q) => $q->where('name', RoleName::Manajemen->value))
            ->count());

        $purchasingCount = $this->safeCount(static fn (): int => User::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('role', static fn ($q) => $q->where('name', RoleName::Purchasing->value))
            ->count());

        $qcGudangCount = $this->safeCount(static fn (): int => User::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('role', static fn ($q) => $q->where('name', RoleName::QcGudang->value))
            ->count());

        // Reuse governance counts from Manajemen summary
        $manajemenSummary = $this->getManajemenSummaryMetrics($tenantId);

        $disputesOpen = (int) ($manajemenSummary['disputes']['open'] ?? 0);
        $disputesMediation = (int) ($manajemenSummary['disputes']['in_mediation'] ?? 0);
        $disputesResolved = (int) ($manajemenSummary['disputes']['resolved'] ?? 0);

        return [
            'procurement' => [
                'total_orders' => $totalOrders,
                'draft_and_negotiation' => $draftAndNegotiation,
                'in_execution' => $inExecution,
                'invoiced_and_ready_to_pay' => $invoicedAndReadyToPay,
                'completed_paid' => $completedPaid,
                'disputed_orders' => $disputedOrders,
                'cancelled_orders' => $cancelledOrders,
                'total_agreed_value' => round($totalAgreedValue, 2),
            ],
            'invoices' => [
                'total' => $invoicesTotal,
                'pending' => $invoicesPending,
                'matched' => $invoicesMatched,
                'mismatched' => $invoicesMismatched,
                'ready_to_pay_orders' => $invoicedAndReadyToPay,
                'total_invoiced_amount' => round($totalInvoicedAmount, 2),
                'matched_amount' => round($matchedAmount, 2),
            ],
            'employees' => [
                'total' => $employeesTotal,
                'active' => $employeesActive,
                'inactive' => max(0, $employeesTotal - $employeesActive),
                'owner_count' => $ownerCount,
                'manajemen_count' => $manajemenCount,
                'purchasing_count' => $purchasingCount,
                'qc_gudang_count' => $qcGudangCount,
            ],
            'governance' => [
                'partnerships_total' => (int) ($manajemenSummary['partnerships']['total'] ?? 0),
                'partnerships_agreed' => (int) ($manajemenSummary['partnerships']['agreed'] ?? 0),
                'partnerships_pending' => (int) (($manajemenSummary['partnerships']['pending_incoming'] ?? 0) + ($manajemenSummary['partnerships']['pending_outgoing'] ?? 0)),
                'partnerships_blocked' => (int) ($manajemenSummary['partnerships']['blocked'] ?? 0),
                'invitations_pending' => (int) ($manajemenSummary['partnerships']['invitations_pending'] ?? 0),
                'disputes_total' => (int) ($manajemenSummary['disputes']['total'] ?? 0),
                'disputes_open' => $disputesOpen,
                'disputes_in_mediation' => $disputesMediation,
                'disputes_active' => $disputesOpen + $disputesMediation,
                'disputes_resolved' => $disputesResolved,
                'qc_total_receipts' => (int) ($manajemenSummary['qc_inspections']['total_receipts'] ?? 0),
                'qc_in_transit' => (int) ($manajemenSummary['qc_inspections']['in_transit_orders'] ?? 0),
                'qc_accepted_items' => (int) ($manajemenSummary['qc_inspections']['accepted_items'] ?? 0),
                'qc_rejected_items' => (int) ($manajemenSummary['qc_inspections']['rejected_items'] ?? 0),
                'tenant_active_commodities' => (int) ($manajemenSummary['commodities']['tenant_active'] ?? 0),
                'global_active_commodities' => (int) ($manajemenSummary['commodities']['global_active_total'] ?? 0),
            ],
        ];
    }

    public function getOwnerRecentPurchaseOrders(int $tenantId, int $limit = 5): array
    {
        try {
            return PurchaseOrder::query()
                ->where('perusahaan_buyer_id', $tenantId)
                ->with([
                    'vendor:id,uuid,company_name,business_entity',
                    'pembuat:id,uuid,name',
                    'poItems:id,purchase_order_id,jumlah_pesanan,harga_satuan_po,estimated_unit_price,subtotal,status_item',
                ])
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit($limit)
                ->get()
                ->map(static function (PurchaseOrder $po): array {
                    $activeItems = $po->resolveActivePoItems();
                    $totalAmount = 0.0;
                    foreach ($activeItems as $item) {
                        $sub = (float) ($item->subtotal ?? 0);
                        if ($sub > 0) {
                            $totalAmount += $sub;
                        } else {
                            $qty = (float) ($item->jumlah_pesanan ?? 0);
                            $unitPrice = (float) ($item->harga_satuan_po ?? $item->estimated_unit_price ?? 0);
                            $totalAmount += $qty * $unitPrice;
                        }
                    }

                    $statusEnum = $po->status instanceof StatusPurchaseOrder
                        ? $po->status
                        : StatusPurchaseOrder::tryFrom((string) $po->status);

                    return [
                        'uuid' => $po->uuid,
                        'po_number' => $po->nomor_po,
                        'vendor_name' => $po->vendor?->company_name ?? 'Vendor',
                        'vendor_entity' => $po->vendor?->business_entity,
                        'created_by_name' => $po->pembuat?->name ?? 'Internal Tenant',
                        'status' => $statusEnum?->value ?? (string) $po->status,
                        'status_label' => $statusEnum?->label() ?? (string) $po->status,
                        'items_count' => $activeItems->count(),
                        'total_amount' => round($totalAmount, 2),
                        'tanggal_po' => $po->tanggal_po?->toDateString(),
                        'created_at' => $po->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getOwnerRecentInvoices(int $tenantId, int $limit = 5): array
    {
        try {
            return Invoice::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->with([
                    'purchaseOrder:id,uuid,nomor_po,vendor_id,status',
                    'purchaseOrder.vendor:id,uuid,company_name',
                    'vendor:id,uuid,company_name',
                    'verifikator:id,uuid,name',
                ])
                ->orderByRaw("CASE WHEN status_matching = 'pending' THEN 0 WHEN status_matching = 'mismatched' THEN 1 ELSE 2 END")
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit($limit)
                ->get()
                ->map(static function (Invoice $invoice): array {
                    $po = $invoice->purchaseOrder;
                    $vendor = $invoice->vendor ?? $po?->vendor;
                    $matchingEnum = $invoice->statusMatchingEnum();

                    return [
                        'uuid' => $invoice->uuid,
                        'invoice_number' => $invoice->nomor_invoice_vendor,
                        'po_uuid' => $po?->uuid,
                        'po_number' => $po?->nomor_po ?? '-',
                        'vendor_name' => $vendor?->company_name ?? 'Vendor',
                        'amount' => round((float) ($invoice->jumlah_tagihan ?? 0), 2),
                        'matching_status' => $matchingEnum?->value ?? (string) ($invoice->status_matching ?? 'pending'),
                        'matching_status_label' => $matchingEnum?->label() ?? 'Menunggu Verifikasi',
                        'verified_by_name' => $invoice->verifikator?->name,
                        'verified_at' => $invoice->diverifikasi_pada?->toISOString(),
                        'invoice_date' => $invoice->tanggal_invoice?->toDateString(),
                        'created_at' => $invoice->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getOwnerInternalTeam(int $tenantId, int $limit = 6): array
    {
        try {
            return User::query()
                ->where('tenant_id', $tenantId)
                ->with('role:id,name')
                ->orderByDesc('is_active')
                ->orderBy('id')
                ->limit($limit)
                ->get()
                ->map(static function (User $member): array {
                    $roleEnum = $member->roleName();

                    return [
                        'uuid' => $member->uuid,
                        'name' => $member->name,
                        'email' => $member->email,
                        'role' => $roleEnum?->value ?? ($member->role?->name ?? 'purchasing'),
                        'role_label' => $roleEnum?->label() ?? 'Pegawai Internal',
                        'is_active' => (bool) $member->is_active,
                        'email_verified' => $member->email_verified_at !== null,
                        'created_at' => $member->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getOwnerMonthlyExecutionTrend(int $tenantId, int $months = 6): array
    {
        $safeMonths = max(1, min($months, 12));
        $startDate = Carbon::now()->startOfMonth()->subMonths($safeMonths - 1);

        $buckets = [];
        for ($i = 0; $i < $safeMonths; $i++) {
            $monthCursor = $startDate->copy()->addMonths($i);
            $key = $monthCursor->format('Y-m');
            $monthNum = (int) $monthCursor->format('n');
            $monthName = self::INDONESIAN_SHORT_MONTHS[$monthNum] ?? $monthCursor->format('M');

            $buckets[$key] = [
                'month_key' => $key,
                'label' => $monthName.' '.$monthCursor->format('Y'),
                'purchase_orders_count' => 0,
                'invoices_count' => 0,
                'qc_inspections_count' => 0,
                'po_value' => 0.0,
            ];
        }

        $poMonthExpr = $this->monthKeyExpression('purchase_order.created_at');
        $agreedStatusesSql = implode("', '", [
            StatusPurchaseOrder::Disepakati->value,
            StatusPurchaseOrder::DalamPengiriman->value,
            StatusPurchaseOrder::PartiallyReceived->value,
            StatusPurchaseOrder::DiterimaGudang->value,
            StatusPurchaseOrder::Ditagih->value,
            StatusPurchaseOrder::ReadyToPay->value,
            StatusPurchaseOrder::Lunas->value,
        ]);
        $removedStatus = NegotiationStatus::Removed->value;
        $itemValueExpr = 'CASE WHEN po_item.subtotal IS NOT NULL AND po_item.subtotal > 0 THEN po_item.subtotal ELSE (COALESCE(po_item.jumlah_pesanan, 0) * COALESCE(po_item.harga_satuan_po, po_item.estimated_unit_price, 0)) END';
        $agreedItemValueExpr = "CASE WHEN purchase_order.status IN ('{$agreedStatusesSql}') AND COALESCE(po_item.status_item, '') != '{$removedStatus}' THEN ({$itemValueExpr}) ELSE 0 END";

        $poTrends = $this->safeMonthlyMetrics(
            fn () => PurchaseOrder::query()
                ->leftJoin('po_item', 'po_item.purchase_order_id', '=', 'purchase_order.id')
                ->where('purchase_order.perusahaan_buyer_id', $tenantId)
                ->where('purchase_order.created_at', '>=', $startDate)
                ->selectRaw("{$poMonthExpr} as month_key, COUNT(DISTINCT purchase_order.id) as orders_count, COALESCE(SUM({$agreedItemValueExpr}), 0) as po_value")
                ->groupByRaw($poMonthExpr)
                ->get()
        );

        foreach ($poTrends as $row) {
            $key = (string) $row->month_key;
            if (isset($buckets[$key])) {
                $buckets[$key]['purchase_orders_count'] = (int) $row->orders_count;
                $buckets[$key]['po_value'] = round((float) $row->po_value, 2);
            }
        }

        $invoiceMonthExpr = $this->monthKeyExpression('invoice.created_at');
        $invoiceCounts = $this->safeMonthlyCounts(
            fn (): array => Invoice::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->where('invoice.created_at', '>=', $startDate)
                ->selectRaw("{$invoiceMonthExpr} as month_key, COUNT(*) as aggregate")
                ->groupByRaw($invoiceMonthExpr)
                ->pluck('aggregate', 'month_key')
                ->all()
        );

        foreach ($invoiceCounts as $monthKey => $count) {
            if (isset($buckets[$monthKey])) {
                $buckets[$monthKey]['invoices_count'] = (int) $count;
            }
        }

        $qcMonthExpr = $this->monthKeyExpression('goods_receipts.created_at');
        $qcCounts = $this->safeMonthlyCounts(
            fn (): array => PenerimaanBarang::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->where('goods_receipts.created_at', '>=', $startDate)
                ->selectRaw("{$qcMonthExpr} as month_key, COUNT(*) as aggregate")
                ->groupByRaw($qcMonthExpr)
                ->pluck('aggregate', 'month_key')
                ->all()
        );

        foreach ($qcCounts as $monthKey => $count) {
            if (isset($buckets[$monthKey])) {
                $buckets[$monthKey]['qc_inspections_count'] = (int) $count;
            }
        }

        return array_values($buckets);
    }

    // =========================================================================
    // Buyer (Purchasing / Finance) Dashboard
    // =========================================================================

    /**
     * {@inheritDoc}
     */
    public function getBuyerSummaryMetrics(int $tenantId): array
    {
        // Agregasi statistik Purchase Order
        $purchaseOrderAgg = $this->safeFirst(fn () => PurchaseOrder::query()
            ->where('perusahaan_buyer_id', $tenantId)
            ->selectRaw("
            COUNT(*) as total,
            {$this->countFilter("status IN ('".StatusPurchaseOrder::Draft->value."', '".StatusPurchaseOrder::MenungguTanggapan->value."', '".StatusPurchaseOrder::Negosiasi->value."')")} as draft_negotiation,
            {$this->countFilter("status IN ('".StatusPurchaseOrder::Disepakati->value."', '".StatusPurchaseOrder::DalamPengiriman->value."', '".StatusPurchaseOrder::PartiallyReceived->value."', '".StatusPurchaseOrder::DiterimaGudang->value."')")} as in_execution,
            {$this->countFilter("status IN ('".StatusPurchaseOrder::Ditagih->value."', '".StatusPurchaseOrder::ReadyToPay->value."')")} as pending_payment,
            {$this->countFilter("status = '".StatusPurchaseOrder::Lunas->value."'")} as completed_paid,
            {$this->countFilter("status = '".StatusPurchaseOrder::Sengketa->value."'")} as disputed
        ")
            ->first()
        );

        // Agregasi invoice dan 3-Way Matching
        $invoiceAgg = $this->safeFirst(fn () => Invoice::query()
            ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->selectRaw("
            {$this->countFilter("status_matching = '".StatusMatching::Pending->value."'")} as pending,
            {$this->countFilter("status_matching = '".StatusMatching::Matched->value."'")} as matched,
            {$this->countFilter("status_matching = '".StatusMatching::Mismatched->value."'")} as mismatched,
            COALESCE(SUM(jumlah_tagihan), 0) as total_invoiced_amount
        ")
            ->first()
        );

        // Disputes breakdown
        $disputeAgg = $this->safeFirst(fn () => Sengketa::query()
            ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->selectRaw("
            {$this->countFilter("status IN ('".StatusSengketa::Open->value."', '".StatusSengketa::AwaitingResponse->value."')")} as awaiting_response,
            {$this->countFilter("status = '".StatusSengketa::InMediation->value."'")} as in_mediation,
            {$this->countFilter("status = '".StatusSengketa::Resolved->value."'")} as resolved
        ")
            ->first()
        );

        $awaitingResponseDisputes = (int) ($disputeAgg->awaiting_response ?? 0);
        $inMediationDisputes = (int) ($disputeAgg->in_mediation ?? 0);
        $resolvedDisputes = (int) ($disputeAgg->resolved ?? 0);
        $activeDisputes = $awaitingResponseDisputes + $inMediationDisputes;

        // Vendor partnerships breakdown
        $partnershipAgg = $this->safeFirst(fn () => KerjaSama::query()
            ->where('tenant_id', $tenantId)
            ->selectRaw("
            {$this->countFilter("status = '".StatusKerjaSama::Agreed->value."'")} as active,
            {$this->countFilter("status = '".StatusKerjaSama::Pending->value."'")} as pending,
            {$this->countFilter("status = '".StatusKerjaSama::Blocked->value."'")} as blocked
        ")
            ->first()
        );

        return [
            'orders' => [
                'total' => (int) ($purchaseOrderAgg->total ?? 0),
                'draft_negotiation' => (int) ($purchaseOrderAgg->draft_negotiation ?? 0),
                'in_execution' => (int) ($purchaseOrderAgg->in_execution ?? 0),
                'pending_payment' => (int) ($purchaseOrderAgg->pending_payment ?? 0),
                'completed_paid' => (int) ($purchaseOrderAgg->completed_paid ?? 0),
                'disputed' => (int) ($purchaseOrderAgg->disputed ?? 0),
            ],
            'invoices' => [
                'pending' => (int) ($invoiceAgg->pending ?? 0),
                'matched' => (int) ($invoiceAgg->matched ?? 0),
                'mismatched' => (int) ($invoiceAgg->mismatched ?? 0),
                'total_invoiced_amount' => round((float) ($invoiceAgg->total_invoiced_amount ?? 0), 2),
            ],
            'disputes' => [
                'active' => $activeDisputes,
                'awaiting_response' => $awaitingResponseDisputes,
                'in_mediation' => $inMediationDisputes,
                'resolved' => $resolvedDisputes,
            ],
            'partnerships' => [
                'active' => (int) ($partnershipAgg->active ?? 0),
                'pending' => (int) ($partnershipAgg->pending ?? 0),
                'blocked' => (int) ($partnershipAgg->blocked ?? 0),
            ],
        ];
    }

    /**
     * {@inheritDoc}
     */
    public function getBuyerRecentPurchaseOrders(int $tenantId, int $limit = 5): array
    {
        try {
            return PurchaseOrder::query()
                ->where('perusahaan_buyer_id', $tenantId)
                ->with([
                    'vendor:id,uuid,company_name,business_entity',
                    'pembuat:id,uuid,name',
                    'poItems:id,purchase_order_id,jumlah_pesanan,harga_satuan_po,estimated_unit_price,subtotal,status_item',
                ])
                ->orderByDesc('created_at')
                ->limit($limit)
                ->get()
                ->map(static function (PurchaseOrder $po): array {
                    $activeItems = $po->resolveActivePoItems();
                    $totalAmount = 0.0;
                    foreach ($activeItems as $item) {
                        $sub = (float) ($item->subtotal ?? 0);
                        if ($sub > 0) {
                            $totalAmount += $sub;
                        } else {
                            $qty = (float) ($item->jumlah_pesanan ?? 0);
                            $unitPrice = (float) ($item->harga_satuan_po ?? $item->estimated_unit_price ?? 0);
                            $totalAmount += $qty * $unitPrice;
                        }
                    }

                    $statusEnum = $po->status instanceof StatusPurchaseOrder
                        ? $po->status
                        : StatusPurchaseOrder::tryFrom((string) $po->status);

                    return [
                        'uuid' => $po->uuid,
                        'po_number' => $po->nomor_po,
                        'vendor_name' => $po->vendor?->company_name ?? 'Vendor',
                        'vendor_entity' => $po->vendor?->business_entity,
                        'created_by_name' => $po->pembuat?->name ?? 'Internal',
                        'status' => $statusEnum?->value ?? (string) $po->status,
                        'status_label' => $statusEnum?->label() ?? (string) $po->status,
                        'items_count' => $activeItems->count(),
                        'total_amount' => round($totalAmount, 2),
                        'tanggal_po' => $po->tanggal_po?->toDateString(),
                        'created_at' => $po->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getBuyerPendingInvoices(int $tenantId, int $limit = 5): array
    {
        try {
            return Invoice::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->whereIn('status_matching', [
                    StatusMatching::Pending->value,
                    StatusMatching::Mismatched->value,
                ])
                ->with([
                    'purchaseOrder:id,uuid,nomor_po,vendor_id',
                    'purchaseOrder.vendor:id,uuid,company_name',
                    'vendor:id,uuid,company_name',
                ])
                ->orderByRaw("CASE WHEN status_matching = 'mismatched' THEN 0 ELSE 1 END")
                ->orderByDesc('created_at')
                ->limit($limit)
                ->get()
                ->map(static function (Invoice $invoice): array {
                    $po = $invoice->purchaseOrder;
                    $vendor = $invoice->vendor ?? $po?->vendor;
                    $matchingEnum = $invoice->statusMatchingEnum();

                    return [
                        'uuid' => $invoice->uuid,
                        'invoice_number' => $invoice->nomor_invoice_vendor,
                        'po_number' => $po?->nomor_po ?? '-',
                        'po_uuid' => $po?->uuid,
                        'vendor_name' => $vendor?->company_name ?? 'Vendor',
                        'amount' => round((float) ($invoice->jumlah_tagihan ?? 0), 2),
                        'matching_status' => $matchingEnum?->value ?? (string) ($invoice->status_matching ?? 'pending'),
                        'matching_status_label' => $matchingEnum?->label() ?? 'Menunggu Verifikasi',
                        'invoice_date' => $invoice->tanggal_invoice?->toDateString(),
                        'created_at' => $invoice->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getBuyerActiveDisputes(int $tenantId, int $limit = 5): array
    {
        return $this->getManajemenActiveDisputes($tenantId, $limit);
    }

    // =========================================================================
    // QC Gudang Dashboard
    // =========================================================================

    /**
     * {@inheritDoc}
     */
    public function getBuyerActivePartnerships(int $tenantId, int $limit = 5): array
    {
        try {
            return KerjaSama::query()
                ->where('tenant_id', $tenantId)
                ->where('status', StatusKerjaSama::Agreed->value)
                ->with([
                    'vendor:id,uuid,company_name,business_entity,kategori_komoditas',
                    'vendor.commodityCategories:id,uuid,name',
                ])
                ->orderByDesc('updated_at')
                ->limit($limit)
                ->get()
                ->map(static function (KerjaSama $ks): array {
                    $vendor = $ks->vendor;
                    $categoryNames = $vendor?->commodityCategories
                        ?->pluck('name')
                        ->filter()
                        ->values()
                        ->all() ?? [];

                    if (empty($categoryNames) && ! empty($vendor?->kategori_komoditas)) {
                        $categoryNames = array_values(array_filter(
                            array_map('trim', explode(',', (string) $vendor->kategori_komoditas))
                        ));
                    }

                    return [
                        'uuid' => $ks->uuid,
                        'vendor_uuid' => $vendor?->uuid,
                        'vendor_name' => $vendor?->company_name ?? 'Vendor',
                        'business_entity' => $vendor?->business_entity,
                        'categories' => $categoryNames,
                        'status_label' => 'Aktif',
                        'agreed_at' => ($ks->updated_at ?? $ks->created_at)?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getQcSummaryMetrics(int $tenantId): array
    {
        $totalReceipts = $this->safeCount(static fn (): int => PenerimaanBarang::query()
            ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->count());

        $inTransitOrders = $this->safeCount(static fn (): int => PurchaseOrder::query()
            ->where('perusahaan_buyer_id', $tenantId)
            ->whereIn('status', [
                StatusPurchaseOrder::DalamPengiriman->value,
                StatusPurchaseOrder::PartiallyReceived->value,
            ])
            ->count());

        $qcItemsAgg = $this->safeFirst(fn () => PenerimaanBarangItem::query()
            ->whereHas('poItem', static fn (Builder $q) => PoItem::filterActive($q))
            ->whereHas('penerimaanBarang.purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->selectRaw("
            {$this->countFilter("status = '".StatusItemPenerimaan::Accepted->value."'")} as accepted_items,
            {$this->countFilter("status = '".StatusItemPenerimaan::Rejected->value."'")} as rejected_items
        ")
            ->first()
        );

        $acceptedItems = (int) ($qcItemsAgg->accepted_items ?? 0);
        $rejectedItems = (int) ($qcItemsAgg->rejected_items ?? 0);

        $completedReceipts = $totalReceipts;
        $pendingReceipts = $inTransitOrders;

        $totalItems = $acceptedItems + $rejectedItems;
        $acceptanceRate = $totalItems > 0
            ? round(($acceptedItems / $totalItems) * 100, 1)
            : 0.0;

        return [
            'inspections' => [
                'total_receipts' => $totalReceipts,
                'pending_receipts' => $pendingReceipts,
                'completed_receipts' => $completedReceipts,
                'in_transit_orders' => $inTransitOrders,
                'accepted_items' => $acceptedItems,
                'rejected_items' => $rejectedItems,
                'total_items_inspected' => $totalItems,
                'acceptance_rate' => $acceptanceRate,
            ],
        ];
    }

    public function getQcPendingDeliveries(int $tenantId, int $limit = 5): array
    {
        try {
            return PurchaseOrder::query()
                ->where('perusahaan_buyer_id', $tenantId)
                ->whereIn('status', [
                    StatusPurchaseOrder::DalamPengiriman->value,
                    StatusPurchaseOrder::PartiallyReceived->value,
                ])
                ->with([
                    'vendor:id,uuid,company_name',
                    'poItems:id,purchase_order_id,komoditas_id,jumlah_pesanan,status_item',
                    'poItems.komoditas:id,uuid,name,unit',
                ])
                ->orderByDesc('created_at')
                ->limit($limit)
                ->get()
                ->map(static function (PurchaseOrder $po): array {
                    $activeItems = $po->resolveActivePoItems();
                    $statusEnum = $po->status instanceof StatusPurchaseOrder
                        ? $po->status
                        : StatusPurchaseOrder::tryFrom((string) $po->status);

                    $commodityNames = $activeItems
                        ->map(static fn ($item) => $item->komoditas?->name)
                        ->filter()
                        ->values()
                        ->all();

                    return [
                        'uuid' => $po->uuid,
                        'po_number' => $po->nomor_po,
                        'vendor_name' => $po->vendor?->company_name ?? 'Vendor',
                        'status' => $statusEnum?->value ?? (string) $po->status,
                        'status_label' => $statusEnum?->label() ?? (string) $po->status,
                        'items_count' => $activeItems->count(),
                        'commodity_names' => $commodityNames,
                        'tanggal_po' => $po->tanggal_po?->toDateString(),
                        'created_at' => $po->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getQcRecentInspections(int $tenantId, int $limit = 5): array
    {
        try {
            return PenerimaanBarang::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
                ->with([
                    'purchaseOrder:id,uuid,nomor_po,vendor_id',
                    'purchaseOrder.vendor:id,uuid,company_name',
                    'inspector:id,uuid,name',
                    'items:id,goods_receipt_id,status',
                ])
                ->orderByDesc('inspected_at')
                ->orderByDesc('id')
                ->limit($limit)
                ->get()
                ->map(static function (PenerimaanBarang $receipt): array {
                    $po = $receipt->purchaseOrder;
                    $vendor = $po?->vendor;
                    $accepted = $receipt->items
                        ->filter(static fn ($item): bool => ($item->status->value ?? $item->status) === StatusItemPenerimaan::Accepted->value)
                        ->count();
                    $rejected = $receipt->items
                        ->filter(static fn ($item): bool => ($item->status->value ?? $item->status) === StatusItemPenerimaan::Rejected->value)
                        ->count();

                    return [
                        'uuid' => $receipt->uuid,
                        'po_number' => $po?->nomor_po ?? '-',
                        'po_uuid' => $po?->uuid,
                        'vendor_name' => $vendor?->company_name ?? 'Vendor',
                        'inspector_name' => $receipt->inspector?->name ?? '-',
                        'accepted_count' => $accepted,
                        'rejected_count' => $rejected,
                        'total_items' => $accepted + $rejected,
                        'inspected_at' => ($receipt->inspected_at ?? $receipt->created_at)?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    // =========================================================================
    // Vendor Dashboard
    // =========================================================================

    /**
     * {@inheritDoc}
     */
    public function getVendorSummaryMetrics(int $vendorId): array
    {
        // Agregasi statistik Purchase Order vendor
        $purchaseOrderAgg = $this->safeFirst(fn () => PurchaseOrder::query()
            ->where('vendor_id', $vendorId)
            ->selectRaw("
            {$this->countFilter("status != '".StatusPurchaseOrder::Draft->value."'")} as total,
            {$this->countFilter("status IN ('".StatusPurchaseOrder::MenungguTanggapan->value."', '".StatusPurchaseOrder::Negosiasi->value."')")} as pending_response,
            {$this->countFilter("status IN ('".StatusPurchaseOrder::Disepakati->value."', '".StatusPurchaseOrder::DalamPengiriman->value."', '".StatusPurchaseOrder::PartiallyReceived->value."', '".StatusPurchaseOrder::DiterimaGudang->value."')")} as in_execution,
            {$this->countFilter("status = '".StatusPurchaseOrder::Lunas->value."'")} as completed_paid,
            {$this->countFilter("status = '".StatusPurchaseOrder::Sengketa->value."'")} as disputed
        ")
            ->first()
        );

        // Agregasi invoice dan pendapatan vendor
        $invoiceAgg = $this->safeFirst(fn () => Invoice::query()
            ->where('vendor_id', $vendorId)
            ->selectRaw("
            COUNT(*) as total,
            {$this->countFilter("status_matching = '".StatusMatching::Pending->value."'")} as pending,
            {$this->countFilter("status_matching = '".StatusMatching::Matched->value."'")} as matched,
            {$this->countFilter("status_matching = '".StatusMatching::Mismatched->value."'")} as mismatched,
            COALESCE(
                SUM(
                    CASE
                        WHEN status_matching = '".StatusMatching::Matched->value."'
                        THEN jumlah_tagihan
                        ELSE 0
                    END
                ),
                0
            ) as total_revenue
        ")
            ->first()
        );

        // Agregasi kerja sama vendor
        $partnershipAgg = $this->safeFirst(fn () => KerjaSama::query()
            ->where('vendor_id', $vendorId)
            ->selectRaw("
            {$this->countFilter("status = '".StatusKerjaSama::Agreed->value."'")} as active,
            {$this->countFilter("status = '".StatusKerjaSama::Pending->value."'")} as pending
        ")
            ->first()
        );

        // Agregasi pengiriman logistik vendor
        $toShipCount = $this->safeCount(static fn (): int => PurchaseOrder::query()
            ->where('vendor_id', $vendorId)
            ->whereIn('status', [
                StatusPurchaseOrder::Disepakati->value,
                StatusPurchaseOrder::PartiallyReceived->value,
            ])
            ->count()
        );

        $shipmentAgg = $this->safeFirst(fn () => Pengiriman::query()
            ->whereHas('purchaseOrder', static fn ($q) => $q->where('vendor_id', $vendorId))
            ->selectRaw("
            COUNT(*) as total,
            {$this->countFilter("status = '".StatusPengiriman::InTransit->value."'")} as in_transit,
            {$this->countFilter("status = '".StatusPengiriman::Arrived->value."'")} as arrived
        ")
            ->first()
        );

        // Agregasi sengketa & resolusi vendor
        $resolvedDisputesCount = $this->safeCount(static fn (): int => Sengketa::query()
            ->where('status', StatusSengketa::Resolved->value)
            ->whereHas('purchaseOrder', static fn ($q) => $q->where('vendor_id', $vendorId))
            ->count()
        );

        $poDisputed = (int) ($purchaseOrderAgg->disputed ?? 0);
        $invoiceMismatched = (int) ($invoiceAgg->mismatched ?? 0);

        return [
            'orders' => [
                'total' => (int) ($purchaseOrderAgg->total ?? 0),
                'pending_response' => (int) ($purchaseOrderAgg->pending_response ?? 0),
                'in_execution' => (int) ($purchaseOrderAgg->in_execution ?? 0),
                'completed_paid' => (int) ($purchaseOrderAgg->completed_paid ?? 0),
                'disputed' => $poDisputed,
            ],
            'invoices' => [
                'total' => (int) ($invoiceAgg->total ?? 0),
                'pending' => (int) ($invoiceAgg->pending ?? 0),
                'matched' => (int) ($invoiceAgg->matched ?? 0),
                'mismatched' => $invoiceMismatched,
                'total_revenue' => round((float) ($invoiceAgg->total_revenue ?? 0), 2),
            ],
            'partnerships' => [
                'active' => (int) ($partnershipAgg->active ?? 0),
                'pending' => (int) ($partnershipAgg->pending ?? 0),
            ],
            'shipments' => [
                'total' => (int) ($shipmentAgg->total ?? 0),
                'to_ship' => $toShipCount,
                'in_transit' => (int) ($shipmentAgg->in_transit ?? 0),
                'arrived' => (int) ($shipmentAgg->arrived ?? 0),
            ],
            'disputes' => [
                'active_total' => $poDisputed + $invoiceMismatched,
                'po_disputed' => $poDisputed,
                'invoice_mismatched' => $invoiceMismatched,
                'resolved' => $resolvedDisputesCount,
            ],
        ];
    }

    /**
     * {@inheritDoc}
     */
    public function getVendorRecentOrders(int $vendorId, int $limit = 5): array
    {
        try {
            return PurchaseOrder::query()
                ->where('vendor_id', $vendorId)
                ->where('status', '!=', StatusPurchaseOrder::Draft->value)
                ->with([
                    'perusahaanBuyer:id,uuid,company_name',
                    'poItems:id,purchase_order_id,jumlah_pesanan,harga_satuan_po,harga_tawar_vendor,subtotal,status_item',
                ])
                ->orderByDesc('created_at')
                ->limit($limit)
                ->get()
                ->map(static function (PurchaseOrder $po): array {
                    $activeItems = $po->resolveActivePoItems();
                    $totalAmount = 0.0;
                    foreach ($activeItems as $item) {
                        $sub = (float) ($item->subtotal ?? 0);
                        if ($sub > 0) {
                            $totalAmount += $sub;
                        } else {
                            $qty = (float) ($item->jumlah_pesanan ?? 0);
                            // Never expose Buyer internal estimated_unit_price to Vendor (BR-02, UC-13)
                            $unitPrice = (float) ($item->harga_satuan_po ?? $item->harga_tawar_vendor ?? 0);
                            $totalAmount += $qty * $unitPrice;
                        }
                    }

                    $statusEnum = $po->status instanceof StatusPurchaseOrder
                        ? $po->status
                        : StatusPurchaseOrder::tryFrom((string) $po->status);

                    return [
                        'uuid' => $po->uuid,
                        'po_number' => $po->nomor_po,
                        'buyer_name' => $po->perusahaanBuyer?->company_name ?? 'Buyer',
                        'status' => $statusEnum?->value ?? (string) $po->status,
                        'status_label' => $statusEnum?->label() ?? (string) $po->status,
                        'items_count' => $activeItems->count(),
                        'total_amount' => round($totalAmount, 2),
                        'tanggal_po' => $po->tanggal_po?->toDateString(),
                        'created_at' => $po->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getVendorPartnerships(int $vendorId, int $limit = 5): array
    {
        try {
            return KerjaSama::query()
                ->where('vendor_id', $vendorId)
                ->whereIn('status', [
                    StatusKerjaSama::Agreed->value,
                    StatusKerjaSama::Pending->value,
                ])
                ->with('perusahaanBuyer:id,uuid,company_name,address,city,province,postal_code')
                ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
                ->orderByDesc('updated_at')
                ->limit($limit)
                ->get()
                ->map(static function (KerjaSama $ks): array {
                    $buyerCity = $ks->perusahaanBuyer?->city ?: LocationHelper::extractCity($ks->perusahaanBuyer?->address);
                    $buyerProvince = $ks->perusahaanBuyer?->province ?: LocationHelper::extractProvince($ks->perusahaanBuyer?->address);
                    $buyerLocation = LocationHelper::formatFullAddress(null, $buyerCity, $buyerProvince, null);

                    return [
                        'uuid' => $ks->uuid,
                        'buyer_name' => $ks->perusahaanBuyer?->company_name ?? 'Buyer',
                        'buyer_city' => $buyerLocation ?? $ks->perusahaanBuyer?->address,
                        'status' => $ks->status instanceof StatusKerjaSama ? $ks->status->value : (string) $ks->status,
                        'status_label' => $ks->status instanceof StatusKerjaSama ? $ks->status->label() : (string) $ks->status,
                        'agreed_at' => $ks->updated_at?->toISOString(),
                        'created_at' => $ks->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getVendorRecentInvoices(int $vendorId, int $limit = 5): array
    {
        try {
            return Invoice::query()
                ->where('vendor_id', $vendorId)
                ->with([
                    'purchaseOrder:id,uuid,nomor_po,perusahaan_buyer_id',
                    'purchaseOrder.perusahaanBuyer:id,uuid,company_name',
                ])
                ->orderByRaw("CASE WHEN status_matching = 'pending' THEN 0 WHEN status_matching = 'mismatched' THEN 1 ELSE 2 END")
                ->orderByDesc('created_at')
                ->limit($limit)
                ->get()
                ->map(static function (Invoice $invoice): array {
                    $po = $invoice->purchaseOrder;
                    $buyer = $po?->perusahaanBuyer;
                    $matchingEnum = $invoice->statusMatchingEnum();

                    return [
                        'uuid' => $invoice->uuid,
                        'invoice_number' => $invoice->nomor_invoice_vendor,
                        'po_number' => $po?->nomor_po ?? '-',
                        'po_uuid' => $po?->uuid,
                        'buyer_name' => $buyer?->company_name ?? 'Buyer',
                        'amount' => round((float) ($invoice->jumlah_tagihan ?? 0), 2),
                        'matching_status' => $matchingEnum?->value ?? (string) ($invoice->status_matching ?? 'pending'),
                        'matching_status_label' => $matchingEnum?->label() ?? 'Menunggu Verifikasi',
                        'invoice_date' => $invoice->tanggal_invoice?->toDateString(),
                        'created_at' => $invoice->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getVendorRecentShipments(int $vendorId, int $limit = 5): array
    {
        try {
            return Pengiriman::query()
                ->whereHas('purchaseOrder', static fn ($q) => $q->where('vendor_id', $vendorId))
                ->with([
                    'purchaseOrder:id,uuid,nomor_po,perusahaan_buyer_id',
                    'purchaseOrder.perusahaanBuyer:id,uuid,company_name',
                ])
                ->orderByDesc('created_at')
                ->limit($limit)
                ->get()
                ->map(static function (Pengiriman $shipment): array {
                    $statusEnum = $shipment->status instanceof StatusPengiriman
                        ? $shipment->status
                        : StatusPengiriman::tryFrom((string) $shipment->status);

                    $po = $shipment->purchaseOrder;

                    return [
                        'uuid' => $shipment->uuid,
                        'po_number' => $po?->nomor_po ?? '-',
                        'po_uuid' => $po?->uuid,
                        'buyer_name' => $po?->perusahaanBuyer?->company_name ?? 'Buyer',
                        'route' => $shipment->route,
                        'status' => $statusEnum?->value ?? (string) $shipment->status,
                        'status_label' => $statusEnum?->label() ?? (string) $shipment->status,
                        'estimated_arrival_date' => $shipment->estimated_arrival_date?->toDateString(),
                        'created_at' => $shipment->created_at?->toISOString(),
                    ];
                })
                ->values()
                ->all();
        } catch (Throwable) {
            return [];
        }
    }

    /**
     * {@inheritDoc}
     */
    public function getVendorActiveCases(int $vendorId, int $limit = 5): array
    {
        $cases = collect();

        try {
            $disputedPos = PurchaseOrder::query()
                ->where('vendor_id', $vendorId)
                ->where('status', StatusPurchaseOrder::Sengketa->value)
                ->with([
                    'perusahaanBuyer:id,uuid,company_name',
                    'poItems:id,purchase_order_id,jumlah_pesanan,harga_satuan_po,harga_tawar_vendor,subtotal,status_item',
                ])
                ->orderByDesc('updated_at')
                ->limit($limit)
                ->get();

            foreach ($disputedPos as $po) {
                $totalAmount = 0.0;
                foreach ($po->resolveActivePoItems() as $item) {
                    $sub = (float) ($item->subtotal ?? 0);
                    if ($sub > 0) {
                        $totalAmount += $sub;
                    } else {
                        $qty = (float) ($item->jumlah_pesanan ?? 0);
                        $unitPrice = (float) ($item->harga_satuan_po ?? $item->harga_tawar_vendor ?? 0);
                        $totalAmount += $qty * $unitPrice;
                    }
                }

                $cases->push([
                    'uuid' => 'po-'.$po->uuid,
                    'type' => 'po_dispute',
                    'code' => $po->nomor_po,
                    'status_label' => StatusPurchaseOrder::Sengketa->label(),
                    'buyer_name' => $po->perusahaanBuyer?->company_name ?? 'Buyer',
                    'amount' => round($totalAmount, 2),
                    'href' => '/purchase-order/'.$po->uuid,
                    'created_at' => ($po->updated_at ?? $po->created_at)?->toISOString(),
                ]);
            }
        } catch (Throwable) {
            // Skip if unavailable
        }

        try {
            $mismatchedInvoices = Invoice::query()
                ->where('vendor_id', $vendorId)
                ->where('status_matching', StatusMatching::Mismatched->value)
                ->with([
                    'purchaseOrder:id,uuid,nomor_po,perusahaan_buyer_id',
                    'purchaseOrder.perusahaanBuyer:id,uuid,company_name',
                ])
                ->orderByDesc('updated_at')
                ->limit($limit)
                ->get();

            foreach ($mismatchedInvoices as $invoice) {
                $cases->push([
                    'uuid' => 'inv-'.$invoice->uuid,
                    'type' => 'invoice_mismatch',
                    'code' => $invoice->nomor_invoice_vendor,
                    'status_label' => StatusMatching::Mismatched->label(),
                    'buyer_name' => $invoice->purchaseOrder?->perusahaanBuyer?->company_name ?? 'Buyer',
                    'amount' => round((float) ($invoice->jumlah_tagihan ?? 0), 2),
                    'href' => '/invoice/'.$invoice->uuid,
                    'created_at' => ($invoice->updated_at ?? $invoice->created_at)?->toISOString(),
                ]);
            }
        } catch (Throwable) {
            // Skip if unavailable
        }

        return $cases
            ->sortByDesc(static fn (array $item): string => (string) ($item['created_at'] ?? ''))
            ->take($limit)
            ->values()
            ->all();
    }
}
