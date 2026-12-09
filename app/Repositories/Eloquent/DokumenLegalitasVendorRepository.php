<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\VerificationStatus;
use App\Models\DokumenLegalitasVendor;
use App\Models\Vendor;
use App\Repositories\Contracts\DokumenLegalitasVendorRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class DokumenLegalitasVendorRepository implements DokumenLegalitasVendorRepositoryInterface
{
    public function __construct(
        protected DokumenLegalitasVendor $model
    ) {}

    /**
     * Get paginated vendors that submitted legal documents, each with all of its documents.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateVendors(array $filters, int $perPage = 10): LengthAwarePaginator
    {
        return Vendor::query()
            ->whereHas('legalDocuments')
            ->with(['legalDocuments' => fn ($query) => $query->orderBy('id'), 'legalDocuments.verifier'])
            ->when(
                ! empty($filters['verification_status']) && $filters['verification_status'] !== 'all',
                fn ($query) => $query->where('verification_status', $filters['verification_status'])
            )
            ->when(
                ! empty($filters['search']),
                fn ($query) => $query->where(function ($q) use ($filters) {
                    $term = '%'.$filters['search'].'%';
                    $q->where('company_name', 'like', $term)
                        ->orWhere('contact_email', 'like', $term)
                        ->orWhere('kategori_komoditas', 'like', $term)
                        ->orWhereHas('legalDocuments', fn ($dq) => $dq->where('document_number', 'like', $term)
                            ->orWhere('document_type', 'like', $term));
                })
            )
            ->latest('created_at')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Get all vendors (with or without uploaded legal documents) for the unified Mitra Industri table.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateAllVendorsForMitra(array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $status = isset($filters['status']) ? trim((string) $filters['status']) : 'all';
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $op = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';

        return Vendor::query()
            ->with([
                'legalDocuments' => fn ($query) => $query->orderBy('id'),
                'legalDocuments.verifier',
                'blockedByUser',
            ])
            ->when($status === 'blocked', fn ($query) => $query->where('is_active', false))
            ->when(
                in_array($status, ['pending', 'approved', 'rejected'], true),
                fn ($query) => $query->where('is_active', true)->where('verification_status', $status)
            )
            ->when($search !== '', function ($query) use ($search, $op): void {
                $term = "%{$search}%";
                $query->where(function ($q) use ($term, $op): void {
                    $q->where('company_name', $op, $term)
                        ->orWhere('contact_email', $op, $term)
                        ->orWhere('phone', $op, $term)
                        ->orWhere('kategori_komoditas', $op, $term)
                        ->orWhereHas('legalDocuments', fn ($dq) => $dq->where('document_number', $op, $term)
                            ->orWhere('document_type', $op, $term));
                });
            })
            ->orderByRaw("CASE WHEN verification_status = 'pending' THEN 0 WHEN verification_status = 'rejected' THEN 1 ELSE 2 END")
            ->latest('created_at')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Get aggregate vendor counts grouped by verification and active status.
     *
     * @return array{total: int, approved: int, pending: int, rejected: int, blocked: int}
     */
    public function getUnifiedStatusCounts(): array
    {
        return [
            'total' => Vendor::query()->count(),
            'approved' => Vendor::query()
                ->where('is_active', true)
                ->where('verification_status', VerificationStatus::Approved)
                ->count(),
            'pending' => Vendor::query()
                ->where('is_active', true)
                ->where('verification_status', VerificationStatus::Pending)
                ->count(),
            'rejected' => Vendor::query()
                ->where('is_active', true)
                ->where('verification_status', VerificationStatus::Rejected)
                ->count(),
            'blocked' => Vendor::query()->where('is_active', false)->count(),
        ];
    }

    /**
     * Get every legal document of a vendor.
     *
     * @return Collection<int, DokumenLegalitasVendor>
     */
    public function getByVendorId(int $vendorId): Collection
    {
        return $this->model->newQuery()->where('vendor_id', $vendorId)->get();
    }

    public function findByUuid(string $uuid): ?DokumenLegalitasVendor
    {
        return $this->model
            ->newQuery()
            ->with('vendor')
            ->where('uuid', $uuid)
            ->first();
    }

    /**
     * Create a new vendor legal document record.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): DokumenLegalitasVendor
    {
        return $this->model->newQuery()->create($data);
    }

    /**
     * Save changes to a legal document.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(
        DokumenLegalitasVendor $document,
        array $data
    ): bool {
        return $document->update($data);
    }
}
