<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\StatusKerjaSama;
use App\Enums\VerificationStatus;
use App\Helpers\LocationHelper;
use App\Models\Vendor;
use App\Repositories\Contracts\VendorRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class VendorRepository implements VendorRepositoryInterface
{
    private const SORTABLE = [
        'company_name',
        'contact_email',
        'kategori_komoditas',
        'verification_status',
        'is_active',
        'created_at',
        'blocked_at',
    ];

    public function __construct(
        protected Vendor $model
    ) {}

    /**
     * Get paginated vendors with filters and sorting.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $sort = in_array($filters['sort'] ?? null, self::SORTABLE, true)
            ? (string) $filters['sort']
            : 'created_at';

        $direction = strtolower((string) ($filters['direction'] ?? 'desc')) === 'asc'
            ? 'asc'
            : 'desc';

        $query = $this->model->newQuery()
            ->with(['blockedByUser', 'legalDocuments', 'commodityCategories']);

        $tenantId = ! empty($filters['tenant_id']) ? (int) $filters['tenant_id'] : null;

        if ($tenantId !== null) {
            $query->with([
                'partnerships' => fn ($q) => $q->where('tenant_id', $tenantId),
            ]);
        }

        $op = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';

        return $query
            ->when($filters['search'] ?? null, function (Builder $query, string $search) use ($op): void {
                $trimmed = trim($search);
                $query->where(function (Builder $subQuery) use ($trimmed, $op): void {
                    $subQuery->where('company_name', $op, "%{$trimmed}%")
                        ->orWhere('contact_email', $op, "%{$trimmed}%")
                        ->orWhere('phone', $op, "%{$trimmed}%")
                        ->orWhere('address', $op, "%{$trimmed}%")
                        ->orWhere('city', $op, "%{$trimmed}%")
                        ->orWhere('province', $op, "%{$trimmed}%")
                        ->orWhere('postal_code', $op, "%{$trimmed}%")
                        ->orWhere('kategori_komoditas', $op, "%{$trimmed}%")
                        ->orWhereHas('commodityCategories', fn (Builder $catQuery) => $catQuery->where('name', $op, "%{$trimmed}%"));
                });
            })
            ->when(
                ! empty($filters['lokasi']) && $filters['lokasi'] !== 'all',
                function (Builder $query) use ($filters): void {
                    LocationHelper::applyProvinceFilter($query, (string) $filters['lokasi']);
                }
            )
            ->when(
                ! empty($filters['category']) && $filters['category'] !== 'all',
                function (Builder $query) use ($filters, $op): void {
                    $category = trim((string) $filters['category']);
                    $query->where(function (Builder $subQuery) use ($category, $op): void {
                        $subQuery->whereHas('commodityCategories', fn (Builder $catQuery) => $catQuery->where('name', $category))
                            ->orWhere('kategori_komoditas', $op, "%{$category}%");
                    });
                }
            )
            ->when(
                $tenantId !== null && ! empty($filters['partnership_status']) && $filters['partnership_status'] !== 'all',
                function (Builder $query) use ($tenantId, $filters): void {
                    $status = (string) $filters['partnership_status'];

                    if ($status === 'none') {
                        $query->whereDoesntHave('partnerships', fn (Builder $pQuery) => $pQuery->where('tenant_id', $tenantId));

                        return;
                    }

                    if ($status === 'terminated') {
                        $query->whereHas('partnerships', fn (Builder $pQuery) => $pQuery
                            ->where('tenant_id', $tenantId)
                            ->whereIn('status', [
                                StatusKerjaSama::Rejected,
                                StatusKerjaSama::Cancelled,
                                StatusKerjaSama::Blocked,
                            ]));

                        return;
                    }

                    $query->whereHas('partnerships', fn (Builder $pQuery) => $pQuery
                        ->where('tenant_id', $tenantId)
                        ->where('status', $status));
                }
            )
            ->when(
                isset($filters['is_active']) && $filters['is_active'] !== '' && $filters['is_active'] !== 'all',
                function (Builder $query) use ($filters): void {
                    $val = filter_var($filters['is_active'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                    if ($val !== null) {
                        $query->where('is_active', $val);
                    }
                }
            )
            ->when(
                ! empty($filters['verification_status']) && $filters['verification_status'] !== 'all',
                fn (Builder $query) => $query->where('verification_status', $filters['verification_status'])
            )
            ->orderBy($sort, $direction)
            ->paginate(min(max($perPage, 1), 100))
            ->withQueryString();
    }

    /**
     * Create a new vendor record.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Vendor
    {
        return $this->model->newQuery()->create($data);
    }

    /**
     * Find a vendor by its email kontak.
     */
    public function findByEmail(string $email): ?Vendor
    {
        return $this->model->newQuery()->where('contact_email', $email)->first();
    }

    /**
     * Find a vendor by its UUID.
     */
    public function findByUuid(string $uuid): ?Vendor
    {
        return $this->model->newQuery()
            ->with(['blockedByUser'])
            ->where('uuid', $uuid)
            ->first();
    }

    /**
     * Update an existing vendor.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(Vendor $vendor, array $data): bool
    {
        return $vendor->update($data);
    }

    /**
     * Retrieve all vendors ordered by company name.
     *
     * @return Collection<int, Vendor>
     */
    public function getAllOrdered(): Collection
    {
        return $this->model->newQuery()
            ->select(['id', 'uuid', 'company_name', 'is_active'])
            ->orderBy('company_name')
            ->get();
    }

    /**
     * Get aggregate statistics of vendors for the superadmin management dashboard.
     *
     * @return array{total_vendors: int, active_vendors: int, blocked_vendors: int, pending_review_vendors: int}
     */
    public function getStatusCounts(): array
    {
        return [
            'total_vendors' => $this->model->newQuery()->count(),
            'active_vendors' => $this->model->newQuery()->where('is_active', true)->count(),
            'blocked_vendors' => $this->model->newQuery()->where('is_active', false)->count(),
            'pending_review_vendors' => $this->model->newQuery()->where('verification_status', VerificationStatus::Pending)->count(),
        ];
    }

    /**
     * Get partnership summary counts for active and approved vendors from a tenant perspective.
     *
     * @return array{total: int, agreed: int, pending: int, terminated: int}
     */
    public function getTenantPartnerStats(?int $tenantId): array
    {
        $baseQuery = $this->model->newQuery()
            ->where('is_active', true)
            ->where('verification_status', VerificationStatus::Approved);

        $total = (clone $baseQuery)->count();

        if ($tenantId === null) {
            return [
                'total' => $total,
                'agreed' => 0,
                'pending' => 0,
                'terminated' => 0,
            ];
        }

        return [
            'total' => $total,
            'agreed' => (clone $baseQuery)
                ->whereHas('partnerships', fn (Builder $q) => $q->where('tenant_id', $tenantId)->where('status', StatusKerjaSama::Agreed))
                ->count(),
            'pending' => (clone $baseQuery)
                ->whereHas('partnerships', fn (Builder $q) => $q->where('tenant_id', $tenantId)->where('status', StatusKerjaSama::Pending))
                ->count(),
            'terminated' => (clone $baseQuery)
                ->whereHas('partnerships', fn (Builder $q) => $q->where('tenant_id', $tenantId)->whereIn('status', [
                    StatusKerjaSama::Rejected,
                    StatusKerjaSama::Cancelled,
                    StatusKerjaSama::Blocked,
                ]))
                ->count(),
        ];
    }

    /**
     * Get the 38 official Indonesian provinces for vendor location filtering.
     *
     * @return list<string>
     */
    public function getAvailableProvinces(): array
    {
        return LocationHelper::getOfficialProvinces();
    }
}
