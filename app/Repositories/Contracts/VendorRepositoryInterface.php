<?php

declare(strict_types=1);

namespace App\Repositories\Contracts;

use App\Models\Vendor;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

interface VendorRepositoryInterface
{
    /**
     * Get paginated vendors with filters and sorting.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 10): LengthAwarePaginator;

    /**
     * Create a new vendor record.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Vendor;

    /**
     * Find a vendor by its email kontak.
     */
    public function findByEmail(string $email): ?Vendor;

    /**
     * Find a vendor by its UUID.
     */
    public function findByUuid(string $uuid): ?Vendor;

    /**
     * Update an existing vendor.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(Vendor $vendor, array $data): bool;

    /**
     * Retrieve all vendors ordered by company name.
     *
     * @return Collection<int, Vendor>
     */
    public function getAllOrdered(): Collection;

    /**
     * Get aggregate statistics of vendors for the superadmin management dashboard.
     *
     * @return array{total_vendors: int, active_vendors: int, blocked_vendors: int, pending_review_vendors: int}
     */
    public function getStatusCounts(): array;

    /**
     * Get partnership summary counts for active and approved vendors from a tenant perspective.
     *
     * @return array{total: int, agreed: int, pending: int, terminated: int}
     */
    public function getTenantPartnerStats(?int $tenantId): array;

    /**
     * Get the 38 official Indonesian provinces for vendor location filtering.
     *
     * @return list<string>
     */
    public function getAvailableProvinces(): array;
}
