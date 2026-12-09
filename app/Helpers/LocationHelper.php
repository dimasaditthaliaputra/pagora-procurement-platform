<?php

declare(strict_types=1);

namespace App\Helpers;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class LocationHelper
{
    /**
     * 38 official Indonesian provinces (sorted A-Z).
     *
     * @var list<string>
     */
    public const OFFICIAL_PROVINCES = [
        'Aceh',
        'Bali',
        'Banten',
        'Bengkulu',
        'DI Yogyakarta',
        'DKI Jakarta',
        'Gorontalo',
        'Jambi',
        'Jawa Barat',
        'Jawa Tengah',
        'Jawa Timur',
        'Kalimantan Barat',
        'Kalimantan Selatan',
        'Kalimantan Tengah',
        'Kalimantan Timur',
        'Kalimantan Utara',
        'Kepulauan Bangka Belitung',
        'Kepulauan Riau',
        'Lampung',
        'Maluku',
        'Maluku Utara',
        'Nusa Tenggara Barat',
        'Nusa Tenggara Timur',
        'Papua',
        'Papua Barat',
        'Papua Barat Daya',
        'Papua Pegunungan',
        'Papua Selatan',
        'Papua Tengah',
        'Riau',
        'Sulawesi Barat',
        'Sulawesi Selatan',
        'Sulawesi Tengah',
        'Sulawesi Tenggara',
        'Sulawesi Utara',
        'Sumatera Barat',
        'Sumatera Selatan',
        'Sumatera Utara',
    ];

    /**
     * Longest-first province aliases mapped to their canonical official province name.
     *
     * @var array<string, string>
     */
    private const PROVINCE_ALIASES = [
        'daerah istimewa yogyakarta' => 'DI Yogyakarta',
        'nanggroe aceh darussalam' => 'Aceh',
        'kepulauan bangka belitung' => 'Kepulauan Bangka Belitung',
        'kalimantan selatan' => 'Kalimantan Selatan',
        'kalimantan tengah' => 'Kalimantan Tengah',
        'nusa tenggara barat' => 'Nusa Tenggara Barat',
        'nusa tenggara timur' => 'Nusa Tenggara Timur',
        'sulawesi tenggara' => 'Sulawesi Tenggara',
        'kalimantan barat' => 'Kalimantan Barat',
        'kalimantan timur' => 'Kalimantan Timur',
        'kalimantan utara' => 'Kalimantan Utara',
        'papua barat daya' => 'Papua Barat Daya',
        'papua pegunungan' => 'Papua Pegunungan',
        'sulawesi selatan' => 'Sulawesi Selatan',
        'sumatera selatan' => 'Sumatera Selatan',
        'sulawesi tengah' => 'Sulawesi Tengah',
        'bangka belitung' => 'Kepulauan Bangka Belitung',
        'kepulauan riau' => 'Kepulauan Riau',
        'sulawesi barat' => 'Sulawesi Barat',
        'sulawesi utara' => 'Sulawesi Utara',
        'sumatera barat' => 'Sumatera Barat',
        'sumatera utara' => 'Sumatera Utara',
        'd.i. yogyakarta' => 'DI Yogyakarta',
        'di yogyakarta' => 'DI Yogyakarta',
        'papua selatan' => 'Papua Selatan',
        'papua tengah' => 'Papua Tengah',
        'maluku utara' => 'Maluku Utara',
        'papua barat' => 'Papua Barat',
        'dki jakarta' => 'DKI Jakarta',
        'jawa tengah' => 'Jawa Tengah',
        'jawa barat' => 'Jawa Barat',
        'jawa timur' => 'Jawa Timur',
        'yogyakarta' => 'DI Yogyakarta',
        'gorontalo' => 'Gorontalo',
        'bengkulu' => 'Bengkulu',
        'jakarta' => 'DKI Jakarta',
        'lampung' => 'Lampung',
        'banten' => 'Banten',
        'maluku' => 'Maluku',
        'jambi' => 'Jambi',
        'papua' => 'Papua',
        'aceh' => 'Aceh',
        'bali' => 'Bali',
        'riau' => 'Riau',
    ];

    /**
     * Common major cities mapped to their official province when province text is omitted.
     *
     * @var array<string, string>
     */
    private const CITY_TO_PROVINCE = [
        'surabaya' => 'Jawa Timur',
        'malang' => 'Jawa Timur',
        'kediri' => 'Jawa Timur',
        'sidoarjo' => 'Jawa Timur',
        'gresik' => 'Jawa Timur',
        'bandung' => 'Jawa Barat',
        'bekasi' => 'Jawa Barat',
        'bogor' => 'Jawa Barat',
        'depok' => 'Jawa Barat',
        'cikarang' => 'Jawa Barat',
        'karawang' => 'Jawa Barat',
        'cirebon' => 'Jawa Barat',
        'tasikmalaya' => 'Jawa Barat',
        'semarang' => 'Jawa Tengah',
        'surakarta' => 'Jawa Tengah',
        'solo' => 'Jawa Tengah',
        'magelang' => 'Jawa Tengah',
        'tegal' => 'Jawa Tengah',
        'pekalongan' => 'Jawa Tengah',
        'tangerang' => 'Banten',
        'serang' => 'Banten',
        'cilegon' => 'Banten',
        'medan' => 'Sumatera Utara',
        'binjai' => 'Sumatera Utara',
        'padang' => 'Sumatera Barat',
        'bukittinggi' => 'Sumatera Barat',
        'pekanbaru' => 'Riau',
        'dumai' => 'Riau',
        'batam' => 'Kepulauan Riau',
        'tanjungpinang' => 'Kepulauan Riau',
        'palembang' => 'Sumatera Selatan',
        'bandar lampung' => 'Lampung',
        'pangkalpinang' => 'Kepulauan Bangka Belitung',
        'denpasar' => 'Bali',
        'mataram' => 'Nusa Tenggara Barat',
        'kupang' => 'Nusa Tenggara Timur',
        'pontianak' => 'Kalimantan Barat',
        'palangka raya' => 'Kalimantan Tengah',
        'palangkaraya' => 'Kalimantan Tengah',
        'banjarmasin' => 'Kalimantan Selatan',
        'banjarbaru' => 'Kalimantan Selatan',
        'balikpapan' => 'Kalimantan Timur',
        'samarinda' => 'Kalimantan Timur',
        'tarakan' => 'Kalimantan Utara',
        'manado' => 'Sulawesi Utara',
        'palu' => 'Sulawesi Tengah',
        'makassar' => 'Sulawesi Selatan',
        'kendari' => 'Sulawesi Tenggara',
        'mamuju' => 'Sulawesi Barat',
        'ambon' => 'Maluku',
        'ternate' => 'Maluku Utara',
        'sofifi' => 'Maluku Utara',
        'jayapura' => 'Papua',
        'manokwari' => 'Papua Barat',
        'sorong' => 'Papua Barat Daya',
        'merauke' => 'Papua Selatan',
        'nabire' => 'Papua Tengah',
        'timika' => 'Papua Tengah',
        'wamena' => 'Papua Pegunungan',
        'banda aceh' => 'Aceh',
    ];

    /**
     * Common Indonesian province names (case-insensitive) stripped from the end of an address
     * when extracting the city/regency segment.
     *
     * @var list<string>
     */
    private const PROVINCES = [
        'aceh', 'nanggroe aceh darussalam', 'sumatera utara', 'sumatera barat', 'riau',
        'kepulauan riau', 'jambi', 'sumatera selatan', 'bengkulu', 'lampung',
        'kepulauan bangka belitung', 'bangka belitung', 'dki jakarta', 'jakarta',
        'jawa barat', 'jawa tengah', 'di yogyakarta', 'daerah istimewa yogyakarta',
        'jawa timur', 'banten', 'bali', 'nusa tenggara barat', 'nusa tenggara timur',
        'kalimantan barat', 'kalimantan tengah', 'kalimantan selatan', 'kalimantan timur',
        'kalimantan utara', 'sulawesi utara', 'sulawesi tengah', 'sulawesi selatan',
        'sulawesi tenggara', 'gorontalo', 'sulawesi barat', 'maluku', 'maluku utara',
        'papua', 'papua barat', 'papua selatan', 'papua tengah', 'papua pegunungan',
        'papua barat daya',
    ];

    /**
     * Return all 38 official Indonesian province names sorted A-Z.
     *
     * @return list<string>
     */
    public static function getOfficialProvinces(): array
    {
        return self::OFFICIAL_PROVINCES;
    }

    /**
     * Extract the canonical official Indonesian province name from a free-text address.
     */
    public static function extractProvince(?string $address): ?string
    {
        $trimmed = trim((string) $address);
        if ($trimmed === '') {
            return null;
        }

        $normalized = strtolower((string) preg_replace('/\s+/', ' ', $trimmed));

        foreach (self::PROVINCE_ALIASES as $alias => $canonical) {
            if (preg_match('/\b'.preg_quote($alias, '/').'\b/u', $normalized) === 1) {
                return $canonical;
            }
        }

        foreach (self::CITY_TO_PROVINCE as $city => $canonical) {
            if (preg_match('/\b'.preg_quote($city, '/').'\b/u', $normalized) === 1) {
                return $canonical;
            }
        }

        return null;
    }

    /**
     * Extract a 5-digit Indonesian postal code from a free-text address if present.
     */
    public static function extractPostalCode(?string $address): ?string
    {
        $trimmed = trim((string) $address);
        if ($trimmed === '') {
            return null;
        }

        if (preg_match_all('/\b(\d{5})\b/', $trimmed, $matches) && ! empty($matches[1])) {
            return (string) end($matches[1]);
        }

        return null;
    }

    /**
     * Compose a complete formatted Indonesian address from street address, city, province, and postal code.
     */
    public static function formatFullAddress(
        ?string $address,
        ?string $city = null,
        ?string $province = null,
        ?string $postalCode = null,
    ): ?string {
        $street = trim((string) $address);
        $cityClean = trim((string) $city);
        $provinceClean = trim((string) $province);
        $postalClean = trim((string) $postalCode);

        $segments = [];
        if ($street !== '') {
            $segments[] = rtrim($street, ", \t\n\r\0\x0B");
        }

        $haystack = strtolower($street);

        if ($cityClean !== '' && ! preg_match('/\b'.preg_quote(strtolower($cityClean), '/').'\b/u', $haystack)) {
            $segments[] = $cityClean;
        }

        if ($provinceClean !== '' && ! preg_match('/\b'.preg_quote(strtolower($provinceClean), '/').'\b/u', $haystack)) {
            $segments[] = $provinceClean;
        }

        $joined = implode(', ', array_filter($segments, fn (string $s): bool => $s !== ''));

        if ($postalClean !== '' && ! preg_match('/\b'.preg_quote($postalClean, '/').'\b/', $joined)) {
            $joined = $joined !== '' ? $joined.' '.$postalClean : $postalClean;
        }

        return $joined !== '' ? $joined : null;
    }

    /**
     * Apply a province-based filter using the structured province column with a free-text address fallback.
     *
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     */
    public static function applyProvinceFilter(
        Builder $query,
        string $lokasi,
        string $column = 'address',
        string $provinceColumn = 'province',
    ): void {
        $trimmed = trim($lokasi);
        if ($trimmed === '' || strtolower($trimmed) === 'all') {
            return;
        }

        $op = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
        $notOp = DB::getDriverName() === 'pgsql' ? 'not ilike' : 'not like';

        $patterns = match ($trimmed) {
            'Aceh' => ['Aceh', 'Nanggroe Aceh Darussalam', 'Banda Aceh'],
            'DI Yogyakarta' => ['DI Yogyakarta', 'Daerah Istimewa Yogyakarta', 'D.I. Yogyakarta', 'Yogyakarta'],
            'DKI Jakarta' => ['DKI Jakarta', 'Jakarta'],
            'Kepulauan Bangka Belitung' => ['Kepulauan Bangka Belitung', 'Bangka Belitung', 'Pangkalpinang'],
            default => array_values(array_unique([
                $trimmed,
                ...array_map(
                    'ucwords',
                    array_keys(array_filter(
                        self::CITY_TO_PROVINCE,
                        fn (string $province, string $city): bool => $province === $trimmed && $city !== 'solo',
                        ARRAY_FILTER_USE_BOTH
                    ))
                ),
            ])),
        };

        $exclusions = match ($trimmed) {
            'Papua' => ['Papua Barat', 'Papua Selatan', 'Papua Tengah', 'Papua Pegunungan', 'Papua Barat Daya'],
            'Papua Barat' => ['Papua Barat Daya'],
            'Riau' => ['Kepulauan Riau'],
            'Maluku' => ['Maluku Utara'],
            default => [],
        };

        $query->where(function (Builder $outer) use ($trimmed, $patterns, $exclusions, $column, $provinceColumn, $op, $notOp): void {
            $outer->where($provinceColumn, $op, $trimmed)
                ->orWhere(function (Builder $fallback) use ($patterns, $exclusions, $column, $provinceColumn, $op, $notOp): void {
                    $fallback->whereNull($provinceColumn)
                        ->where(function (Builder $sub) use ($patterns, $exclusions, $column, $op, $notOp): void {
                            $sub->where(function (Builder $matchQuery) use ($patterns, $column, $op): void {
                                foreach ($patterns as $index => $pattern) {
                                    if ($index === 0) {
                                        $matchQuery->where($column, $op, "%{$pattern}%");
                                    } else {
                                        $matchQuery->orWhere($column, $op, "%{$pattern}%");
                                    }
                                }
                            });

                            foreach ($exclusions as $excluded) {
                                $sub->where($column, $notOp, "%{$excluded}%");
                            }
                        });
                });
        });
    }

    /**
     * Extract a clean City / Regency (`Kota / Kabupaten`) label from a free-text Indonesian address.
     */
    public static function extractCity(?string $address): ?string
    {
        $trimmed = trim((string) $address);
        if ($trimmed === '') {
            return null;
        }

        // Direct explicit match for Kota / Kabupaten / Jakarta regions anywhere in address.
        if (preg_match('/\b((?:Kota|Kab\.?|Kabupaten)\s+[A-Za-z][A-Za-z\s\.]{1,40}|Jakarta\s+(?:Pusat|Selatan|Barat|Timur|Utara))\b/iu', $trimmed, $match)) {
            $candidate = trim((string) preg_replace('/\s+/', ' ', $match[1]));
            $candidate = trim((string) preg_replace('/\b\d{5}\b/', '', $candidate));

            if ($candidate !== '') {
                return $candidate;
            }
        }

        $parts = array_values(array_filter(array_map(function (string $part): string {
            $cleaned = trim((string) preg_replace('/\b\d{5}\b/', '', $part));

            return trim((string) preg_replace('/\s+/', ' ', $cleaned));
        }, explode(',', $trimmed)), fn (string $part): bool => $part !== ''));

        if ($parts === []) {
            return null;
        }

        // Remove trailing province segments if there is a preceding segment.
        while (count($parts) > 1) {
            $lastLower = strtolower(end($parts));
            if (in_array($lastLower, self::PROVINCES, true)) {
                array_pop($parts);

                continue;
            }

            break;
        }

        $city = end($parts);
        if (! is_string($city) || $city === '') {
            return null;
        }

        // Avoid treating bare street-only addresses ("Jl. Soekarno Hatta No.9") as a city name.
        if (count($parts) === 1 && preg_match('/^(jl\.?|jalan|komplek|komp\.?|perum|gang|gg\.?|blok|rt|rw)\b/i', $city) === 1) {
            // Check if a known city appears after "No. XX" without comma (e.g. "Jl. Sudirman No. 10 Yogyakarta").
            if (preg_match('/\b(Surabaya|Bandung|Semarang|Medan|Makassar|Yogyakarta|Malang|Kediri|Bekasi|Tangerang|Depok|Bogor|Solo|Surakarta|Denpasar|Palembang|Balikpapan|Samarinda|Pontianak|Banjarmasin|Manado|Padang|Pekanbaru|Batam|Cikarang)\b/i', $city, $cityMatch)) {
                return ucfirst(strtolower($cityMatch[1]));
            }

            return null;
        }

        return $city;
    }

    /**
     * Collect sorted unique city/regency names from an iterable list of addresses.
     *
     * @param  iterable<int, string|null>  $addresses
     * @return list<string>
     */
    public static function extractDistinctCities(iterable $addresses): array
    {
        $cities = [];

        foreach ($addresses as $address) {
            $city = self::extractCity($address);
            if ($city !== null && $city !== '') {
                $cities[strtolower($city)] = $city;
            }
        }

        $list = array_values($cities);
        usort($list, fn (string $a, string $b): int => strcasecmp($a, $b));

        return $list;
    }
}
