<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Models\PrediksiHarga;
use App\Repositories\Contracts\PrediksiHargaRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class PrediksiHargaRepository implements PrediksiHargaRepositoryInterface
{
    public function __construct(
        protected PrediksiHarga $model
    ) {}

    public function createBatch(array $rows): void
    {
        if ($rows === []) {
            return;
        }

        $this->model->newQuery()->insert(array_map(
            fn (array $row): array => ['uuid' => (string) Str::uuid(), ...$row],
            $rows
        ));
    }

    public function latestBatch(int $commodityId): Collection
    {
        return $this->latestBatchQuery($commodityId)->orderBy('prediction_date')->get();
    }

    public function latestCeiling(int $commodityId): ?PrediksiHarga
    {
        return $this->latestBatchQuery($commodityId)
            ->orderByDesc('recommended_ceiling_price')
            ->orderBy('prediction_date')
            ->first();
    }

    /**
     * Batch-fetch the highest ceiling row from the latest forecast run for each commodity
     * in a single SQL query (eliminates 2×N N+1 queries when loading forms).
     *
     * Preserves the exact tie-breaking order of `latestCeiling()`:
     * `recommended_ceiling_price DESC, prediction_date ASC`.
     *
     * @param  list<int>  $commodityIds
     * @return Collection<int, PrediksiHarga>
     */
    public function latestCeilingsForCommodities(array $commodityIds): Collection
    {
        $ids = array_values(array_unique(array_map('intval', $commodityIds)));

        if ($ids === []) {
            return collect();
        }

        $table = $this->model->getTable();

        $latestRunsSubquery = $this->model->newQuery()
            ->selectRaw('commodity_id, MAX(calculated_at) AS latest_calculated_at')
            ->whereIn('commodity_id', $ids)
            ->groupBy('commodity_id');

        $rows = $this->model->newQuery()
            ->select("{$table}.*")
            ->joinSub($latestRunsSubquery, 'latest_runs', function (JoinClause $join) use ($table): void {
                $join->on("{$table}.commodity_id", '=', 'latest_runs.commodity_id')
                    ->on("{$table}.calculated_at", '=', 'latest_runs.latest_calculated_at');
            })
            ->orderByDesc("{$table}.recommended_ceiling_price")
            ->orderBy("{$table}.prediction_date")
            ->get();

        return $rows
            ->unique('commodity_id')
            ->mapWithKeys(fn (PrediksiHarga $row): array => [(int) $row->commodity_id => $row]);
    }

    /**
     * @return Builder<PrediksiHarga>
     */
    private function latestBatchQuery(int $commodityId): Builder
    {
        $latestRun = $this->model->newQuery()
            ->where('commodity_id', $commodityId)
            ->max('calculated_at');

        return $this->model->newQuery()
            ->where('commodity_id', $commodityId)
            ->when($latestRun === null, fn (Builder $query) => $query->whereRaw('1 = 0'))
            ->when($latestRun !== null, fn (Builder $query) => $query->where('calculated_at', $latestRun));
    }
}
