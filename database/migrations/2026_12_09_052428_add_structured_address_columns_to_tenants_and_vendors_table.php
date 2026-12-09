<?php

declare(strict_types=1);

use App\Helpers\LocationHelper;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table): void {
            if (! Schema::hasColumn('tenants', 'city')) {
                $table->string('city', 100)->nullable()->after('address');
            }
            if (! Schema::hasColumn('tenants', 'province')) {
                $table->string('province', 100)->nullable()->after('city')->index();
            }
            if (! Schema::hasColumn('tenants', 'postal_code')) {
                $table->string('postal_code', 10)->nullable()->after('province');
            }
        });

        Schema::table('vendors', function (Blueprint $table): void {
            if (! Schema::hasColumn('vendors', 'city')) {
                $table->string('city', 100)->nullable()->after('address');
            }
            if (! Schema::hasColumn('vendors', 'province')) {
                $table->string('province', 100)->nullable()->after('city')->index();
            }
            if (! Schema::hasColumn('vendors', 'postal_code')) {
                $table->string('postal_code', 10)->nullable()->after('province');
            }
        });

        $this->backfillStructuredAddress('tenants');
        $this->backfillStructuredAddress('vendors');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table): void {
            if (Schema::hasColumn('tenants', 'province')) {
                $table->dropIndex(['province']);
            }

            $columns = array_values(array_filter(
                ['city', 'province', 'postal_code'],
                static fn (string $col): bool => Schema::hasColumn('tenants', $col)
            ));
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('vendors', function (Blueprint $table): void {
            if (Schema::hasColumn('vendors', 'province')) {
                $table->dropIndex(['province']);
            }

            $columns = array_values(array_filter(
                ['city', 'province', 'postal_code'],
                static fn (string $col): bool => Schema::hasColumn('vendors', $col)
            ));
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }

    private function backfillStructuredAddress(string $table): void
    {
        DB::table($table)
            ->select(['id', 'address', 'city', 'province', 'postal_code'])
            ->whereNotNull('address')
            ->orderBy('id')
            ->chunkById(100, function ($rows) use ($table): void {
                foreach ($rows as $row) {
                    $updates = [];

                    if ($row->city === null || trim((string) $row->city) === '') {
                        $extractedCity = LocationHelper::extractCity($row->address);
                        if ($extractedCity !== null) {
                            $updates['city'] = mb_substr($extractedCity, 0, 100);
                        }
                    }

                    if ($row->province === null || trim((string) $row->province) === '') {
                        $extractedProvince = LocationHelper::extractProvince($row->address);
                        if ($extractedProvince !== null) {
                            $updates['province'] = mb_substr($extractedProvince, 0, 100);
                        }
                    }

                    if ($row->postal_code === null || trim((string) $row->postal_code) === '') {
                        $extractedPostal = LocationHelper::extractPostalCode($row->address);
                        if ($extractedPostal !== null) {
                            $updates['postal_code'] = $extractedPostal;
                        }
                    }

                    if ($updates !== []) {
                        DB::table($table)->where('id', $row->id)->update($updates);
                    }
                }
            });
    }
};
