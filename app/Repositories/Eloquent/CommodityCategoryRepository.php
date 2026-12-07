<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\CommodityCategory;
use App\Repositories\Contracts\CommodityCategoryRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

class CommodityCategoryRepository implements CommodityCategoryRepositoryInterface
{
    public function __construct(
        protected CommodityCategory $model
    ) {}

    /**
     * Get active categories ordered alphabetically A-Z with "Lainnya" always last.
     *
     * @return Collection<int, CommodityCategory>
     */
    public function getActive(): Collection
    {
        return $this->model->newQuery()
            ->where('is_active', true)
            ->orderByRaw("CASE WHEN LOWER(TRIM(name)) IN ('lainnya', 'lain-lain', 'other') THEN 1 ELSE 0 END")
            ->orderBy('name')
            ->get(['id', 'uuid', 'name']);
    }

    /**
     * Find a category by its UUID.
     */
    public function findByUuid(string $uuid): ?CommodityCategory
    {
        return $this->model->newQuery()->where('uuid', $uuid)->first();
    }
}
