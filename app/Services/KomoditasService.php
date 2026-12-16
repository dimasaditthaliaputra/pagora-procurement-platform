<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Komoditas;
use App\Models\User;
use App\Repositories\Contracts\CommodityCategoryRepositoryInterface;
use App\Repositories\Contracts\KomoditasRepositoryInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class KomoditasService
{
    /**
     * Standard units for food and raw material commodities.
     *
     * @var list<string>
     */
    /**
     * 0-100 with up to two decimals using a dot (e.g. 2.5). Mirrored in resources/js/lib/validators.js.
     */
    public const SHRINKAGE_TOLERANCE_PATTERN = '/^(?:100(?:\.0{1,2})?|\d{1,2}(?:\.\d{1,2})?)$/';

    public const SATUAN_OPTIONS = [
        // Satuan Berat
        'kg',
        'gram',
        'mg',
        'ons',
        'kuintal',
        'ton',
        // Satuan Volume
        'liter',
        'ml',
        'galon',
        'jerigen',
        // Satuan Kemasan
        'sak',
    ];

    /**
     * PIHPS commodity group → PAGORA master category used when importing.
     * Unknown (new) groups fall back to FALLBACK_CATEGORY; Superadmin can recategorize afterwards.
     *
     * @var array<string, string>
     */
    public const CATEGORY_BY_BI_GROUP = [
        'Beras' => 'Pangan Pokok',
        'Daging Ayam' => 'Daging & Unggas',
        'Daging Sapi' => 'Daging & Unggas',
        'Telur Ayam' => 'Telur & Produk Susu',
        'Bawang Merah' => 'Bumbu & Rempah',
        'Bawang Putih' => 'Bumbu & Rempah',
        'Cabai Merah' => 'Bumbu & Rempah',
        'Cabai Rawit' => 'Bumbu & Rempah',
        'Minyak Goreng' => 'Minyak & Lemak',
        'Gula Pasir' => 'Gula & Pemanis',
    ];

    /**
     * Default measurement units per PIHPS Bank Indonesia group (solid vs liquid alignment).
     * PIHPS exposes prices uniformly per `kg`; liquid goods such as cooking oil use `liter`
     * while solid commodities remain in `kg` so price recommendations stay directly comparable.
     *
     * @var array<string, string>
     */
    public const UNIT_BY_BI_GROUP = [
        'Beras' => 'kg',
        'Daging Ayam' => 'kg',
        'Daging Sapi' => 'kg',
        'Telur Ayam' => 'kg',
        'Bawang Merah' => 'kg',
        'Bawang Putih' => 'kg',
        'Cabai Merah' => 'kg',
        'Cabai Rawit' => 'kg',
        'Minyak Goreng' => 'liter',
        'Gula Pasir' => 'kg',
    ];

    public const FALLBACK_CATEGORY = 'Pangan Pokok';

    private const BI_OPTIONS_CACHE_KEY = 'komoditas:bi-options';

    public function __construct(
        protected KomoditasRepositoryInterface $repository,
        protected CommodityCategoryRepositoryInterface $categoryRepository,
        protected PriceServiceClient $priceServiceClient,
    ) {}

    /**
     * Paginate commodities.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 10): LengthAwarePaginator
    {
        return $this->repository->paginate($filters, $perPage);
    }

    /**
     * Find a commodity by UUID or throw ModelNotFoundException.
     *
     * @throws ModelNotFoundException
     */
    public function findByUuid(string $uuid): Komoditas
    {
        $komoditas = $this->repository->findByUuid($uuid);

        if (! $komoditas) {
            throw (new ModelNotFoundException('Komoditas tidak ditemukan.'))->setModel(Komoditas::class, [$uuid]);
        }

        return $komoditas;
    }

    /**
     * Create a new commodity.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Komoditas
    {
        return DB::transaction(function () use ($data): Komoditas {
            $data = $this->resolveCategory($data);
            $data['slug'] = $this->generateUniqueSlug((string) ($data['name'] ?? ''));
            $data['uuid'] = (string) Str::uuid();

            if (empty($data['sku'])) {
                $categoryName = $data['commodity_category_id']
                    ? $this->categoryRepository->getActive()->firstWhere('id', $data['commodity_category_id'])?->name
                    : null;
                $data['sku'] = $this->generateUniqueSku((string) ($data['name'] ?? ''), $categoryName);
            } else {
                $data['sku'] = Str::upper(trim((string) $data['sku']));
            }

            if (! isset($data['is_active'])) {
                $data['is_active'] = true;
            }

            $data['default_shrinkage_tolerance'] = array_key_exists('default_shrinkage_tolerance', $data)
                ? $this->normalizeShrinkageTolerance($data['default_shrinkage_tolerance'])
                : 0.0;

            return $this->repository->create($data);
        });
    }

    /**
     * Update an existing commodity.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws ModelNotFoundException
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function update(User $actor, string $uuid, array $data): Komoditas
    {
        $komoditas = $this->findByUuid($uuid);
        Gate::forUser($actor)->authorize('update', $komoditas);

        return DB::transaction(function () use ($komoditas, $data, $uuid): Komoditas {
            $data = $this->resolveCategory($data);

            if (isset($data['name']) && $data['name'] !== $komoditas->name) {
                $data['slug'] = $this->generateUniqueSlug((string) $data['name'], $uuid);
            }

            if (array_key_exists('default_shrinkage_tolerance', $data)) {
                $data['default_shrinkage_tolerance'] = $this->normalizeShrinkageTolerance($data['default_shrinkage_tolerance']);
            }

            $this->repository->update($komoditas, $data);

            return $komoditas->fresh();
        });
    }

    /**
     * Replace `commodity_category_uuid` with `commodity_category_id`.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function resolveCategory(array $data): array
    {
        if (! array_key_exists('commodity_category_uuid', $data)) {
            return $data;
        }

        $uuid = $data['commodity_category_uuid'];
        unset($data['commodity_category_uuid']);

        $data['commodity_category_id'] = $uuid ? $this->categoryRepository->findByUuid((string) $uuid)?->id : null;

        return $data;
    }

    /**
     * Guard and normalize the shrinkage tolerance to ensure decimal dot format and range.
     *
     * @throws ValidationException
     */
    private function normalizeShrinkageTolerance(mixed $value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }

        if (is_string($value)) {
            $trimmed = trim($value);
            if (str_contains($trimmed, ',') || ! preg_match('/^(?:100(?:\.0{1,2})?|\d{1,2}(?:\.\d{1,2})?)$/', $trimmed)) {
                throw ValidationException::withMessages([
                    'default_shrinkage_tolerance' => 'Batas susut hanya menerima format angka desimal dengan titik (contoh: 2.5).',
                ]);
            }

            return (float) $trimmed;
        }

        if (is_numeric($value)) {
            $num = (float) $value;
            if ($num < 0 || $num > 100) {
                throw ValidationException::withMessages([
                    'default_shrinkage_tolerance' => 'Batas susut harus berada dalam rentang 0 hingga 100 persen.',
                ]);
            }

            return round($num, 2);
        }

        throw ValidationException::withMessages([
            'default_shrinkage_tolerance' => 'Format batas susut tidak valid.',
        ]);
    }

    /**
     * Delete a commodity by UUID.
     *
     * @throws ModelNotFoundException
     * @throws AuthorizationException
     */
    public function delete(User $actor, string $uuid): bool
    {
        $komoditas = $this->findByUuid($uuid);
        Gate::forUser($actor)->authorize('delete', $komoditas);

        return $this->repository->delete($komoditas);
    }

    /**
     * Generate unique slug handling potential conflicts and name changes.
     */
    public function generateUniqueSlug(string $name, ?string $ignoreUuid = null): string
    {
        $baseSlug = Str::slug($name);
        if ($baseSlug === '') {
            $baseSlug = 'komoditas-'.Str::lower(Str::random(6));
        }

        $slug = $baseSlug;
        $counter = 1;

        while ($this->repository->slugExists($slug, $ignoreUuid)) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }

    /**
     * Generate unique SKU code from commodity name & category (e.g. BS-PPK-01).
     */
    public function generateUniqueSku(string $name, ?string $categoryName = null, ?string $ignoreUuid = null): string
    {
        $buildInitials = static function (?string $text, string $fallback): string {
            if (! $text) {
                return $fallback;
            }
            $words = preg_split('/[^A-Za-z0-9]+/', Str::upper(trim($text)), -1, PREG_SPLIT_NO_EMPTY) ?: [];
            if (count($words) >= 2) {
                return substr(implode('', array_map(fn (string $w): string => $w[0], $words)), 0, 3);
            }
            if (count($words) === 1) {
                return substr($words[0], 0, 3);
            }

            return $fallback;
        };

        $nameCode = $buildInitials($name, 'KMD');
        $catCode = $buildInitials($categoryName, 'GEN');
        $prefix = "{$nameCode}-{$catCode}";

        $counter = 1;
        do {
            $candidate = sprintf('%s-%02d', $prefix, $counter);
            $exists = Komoditas::query()
                ->where('sku', $candidate)
                ->when($ignoreUuid, fn ($q) => $q->where('uuid', '!=', $ignoreUuid))
                ->exists();
            $counter++;
        } while ($exists);

        return $candidate;
    }

    /**
     * Get available unit options.
     *
     * @return list<string>
     */
    public function getSatuanOptions(): array
    {
        return self::SATUAN_OPTIONS;
    }

    /**
     * Get active category options for selects.
     *
     * @return list<array{uuid: string, name: string}>
     */
    public function getCategoryOptions(): array
    {
        return $this->categoryRepository->getActive()
            ->map(fn ($category): array => ['uuid' => $category->uuid, 'name' => $category->name])
            ->all();
    }

    /**
     * Bank Indonesia commodities for the mapping dropdown, cached for an hour.
     * When the price service is unreachable the form still works, only without the list.
     *
     * @return array{available: bool, options: list<array{value: string, label: string}>}
     */
    public function getBiCommodityOptions(): array
    {
        $cached = Cache::get(self::BI_OPTIONS_CACHE_KEY);
        if (is_array($cached)) {
            return ['available' => true, 'options' => $cached];
        }

        try {
            $options = array_map(fn (array $item): array => [
                'value' => $item['code'],
                'label' => "{$item['name']} ({$item['code']})",
            ], $this->priceServiceClient->commodities());
        } catch (PriceServiceException) {
            return ['available' => false, 'options' => []];
        }

        Cache::put(self::BI_OPTIONS_CACHE_KEY, $options, now()->addHour());

        return ['available' => true, 'options' => $options];
    }

    /**
     * Create a commodity for every Bank Indonesia commodity not mapped yet.
     *
     * @return array{created: int, skipped: int}
     *
     * @throws AuthorizationException
     * @throws PriceServiceException
     */
    public function importFromBankIndonesia(User $actor): array
    {
        Gate::forUser($actor)->authorize('create', Komoditas::class);

        $biCommodities = $this->priceServiceClient->commodities();
        $mappedCodes = array_flip($this->repository->getMappedApiReferenceCodes());
        $categories = $this->categoryRepository->getActive()->keyBy('name');

        return DB::transaction(function () use ($biCommodities, $mappedCodes, $categories): array {
            $created = 0;

            foreach ($biCommodities as $item) {
                if (isset($mappedCodes[$item['code']]) || $this->repository->nameExists($item['name'])) {
                    continue;
                }

                $categoryName = self::CATEGORY_BY_BI_GROUP[$item['category'] ?? ''] ?? self::FALLBACK_CATEGORY;

                $this->create([
                    'name' => $item['name'],
                    'commodity_category_uuid' => $categories->get($categoryName)?->uuid,
                    'unit' => $this->resolveUnitForBiCommodity($item),
                    'api_reference_code' => $item['code'],
                    'default_shrinkage_tolerance' => 0,
                    'is_active' => true,
                ]);
                $created++;
            }

            return ['created' => $created, 'skipped' => count($biCommodities) - $created];
        });
    }

    /**
     * Determine the logical procurement unit (liquid vs solid) for an imported BI commodity.
     *
     * @param  array{code?: string, name?: string, category?: ?string, unit?: string}  $item
     */
    public function resolveUnitForBiCommodity(array $item): string
    {
        $group = trim((string) ($item['category'] ?? ''));
        if ($group !== '' && isset(self::UNIT_BY_BI_GROUP[$group])) {
            return self::UNIT_BY_BI_GROUP[$group];
        }

        $apiUnit = trim((string) ($item['unit'] ?? ''));
        if ($apiUnit !== '' && $apiUnit !== 'kg' && in_array($apiUnit, self::SATUAN_OPTIONS, true)) {
            return $apiUnit;
        }

        $name = Str::lower((string) ($item['name'] ?? ''));
        if (preg_match('/\b(minyak|kecap|saus|sirup|cuka|santan|air mineral|susu cair)\b/u', $name) === 1) {
            return 'liter';
        }

        return in_array($apiUnit, self::SATUAN_OPTIONS, true) ? $apiUnit : 'kg';
    }
}
