<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\RoleName;
use App\Enums\StatusKerjaSama;
use App\Models\KerjaSama;
use App\Models\Komoditas;
use App\Models\PerusahaanBuyer;
use App\Models\PrediksiHarga;
use App\Models\Role;
use App\Models\TenantCommodity;
use App\Models\User;
use App\Models\Vendor;
use App\Repositories\Contracts\PrediksiHargaRepositoryInterface;
use App\Services\PurchaseOrderService;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class PurchaseOrderFormPricePredictionQueryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_po_create_form_eliminates_price_prediction_n_plus_one_and_preserves_exact_ceilings(): void
    {
        $tenant = PerusahaanBuyer::factory()->create();

        $purchasingUser = User::factory()->create([
            'role_id' => Role::where('name', RoleName::Purchasing->value)->value('id'),
            'tenant_id' => $tenant->id,
            'is_active' => true,
        ]);

        $vendor = Vendor::factory()->create();

        KerjaSama::create([
            'uuid' => (string) Str::uuid(),
            'tenant_id' => $tenant->id,
            'vendor_id' => $vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Agreed->value,
        ]);

        $olderRun = Carbon::now()->subDays(2)->startOfSecond();
        $latestRun = Carbon::now()->subHour()->startOfSecond();

        $commodities = [];
        $predictionRows = [];

        // Create 55 active commodities (matches the 110-query N+1 scenario: 55 × 2 queries before fix).
        for ($i = 1; $i <= 55; $i++) {
            $commodity = Komoditas::factory()->create([
                'name' => sprintf('Komoditas Uji %02d', $i),
                'is_active' => true,
            ]);
            $commodities[] = $commodity;

            TenantCommodity::create([
                'tenant_id' => $tenant->id,
                'commodity_id' => $commodity->id,
                'is_active' => true,
            ]);

            // Leave the last 5 commodities without any prediction to test null harga_pagu handling.
            if ($i > 50) {
                continue;
            }

            // Older run has a higher ceiling price — must be ignored in favor of the latest run.
            $predictionRows[] = [
                'uuid' => (string) Str::uuid(),
                'commodity_id' => $commodity->id,
                'prediction_date' => now()->addDays(1)->toDateString(),
                'predicted_price' => 90000.00 + $i,
                'recommended_ceiling_price' => 95000.00 + $i,
                'calculated_at' => $olderRun,
            ];

            // Latest run with 3 forecast days, including a tie on the highest ceiling price.
            $basePrice = 10000.00 + ($i * 100);
            $ceilingMax = round(($basePrice + 500) * 1.05, 2);

            $predictionRows[] = [
                'uuid' => (string) Str::uuid(),
                'commodity_id' => $commodity->id,
                'prediction_date' => now()->addDays(3)->toDateString(),
                'predicted_price' => $basePrice + 500,
                'recommended_ceiling_price' => $ceilingMax,
                'calculated_at' => $latestRun,
            ];
            $predictionRows[] = [
                'uuid' => (string) Str::uuid(),
                'commodity_id' => $commodity->id,
                'prediction_date' => now()->addDays(1)->toDateString(),
                'predicted_price' => $basePrice,
                'recommended_ceiling_price' => round($basePrice * 1.05, 2),
                'calculated_at' => $latestRun,
            ];
            $predictionRows[] = [
                'uuid' => (string) Str::uuid(),
                'commodity_id' => $commodity->id,
                'prediction_date' => now()->addDays(2)->toDateString(),
                'predicted_price' => $basePrice + 500,
                'recommended_ceiling_price' => $ceilingMax,
                'calculated_at' => $latestRun,
            ];
        }

        PrediksiHarga::query()->insert($predictionRows);

        /** @var PurchaseOrderService $poService */
        $poService = app(PurchaseOrderService::class);
        /** @var PrediksiHargaRepositoryInterface $predRepo */
        $predRepo = app(PrediksiHargaRepositoryInterface::class);

        // Measure query count for PurchaseOrderService::getFormData().
        DB::flushQueryLog();
        DB::enableQueryLog();
        $formData = $poService->getFormData($purchasingUser);
        $serviceQueries = DB::getQueryLog();
        DB::disableQueryLog();

        $this->assertLessThanOrEqual(
            15,
            count($serviceQueries),
            'Expected getFormData() to run <= 15 queries for 55 commodities, got '.count($serviceQueries)
        );
        $this->assertCount(55, $formData['komoditas_options']);

        // Measure end-to-end HTTP GET /purchase-order/create query count.
        DB::flushQueryLog();
        DB::enableQueryLog();
        $response = $this->actingAs($purchasingUser)->get(route('purchase-order.create'));
        $httpQueries = DB::getQueryLog();
        DB::disableQueryLog();

        $response->assertOk();
        $this->assertLessThanOrEqual(
            15,
            count($httpQueries),
            'Expected GET /purchase-order/create to run <= 15 queries for 55 commodities, got '.count($httpQueries)
        );

        // Verify batch results match single-commodity latestCeiling() 100% (including tie-breaker & nulls).
        $batchCeilings = $predRepo->latestCeilingsForCommodities(
            array_map(fn (Komoditas $c): int => (int) $c->id, $commodities)
        );

        $optionsByUuid = collect($formData['komoditas_options'])->keyBy('value');

        foreach ($commodities as $commodity) {
            $single = $predRepo->latestCeiling($commodity->id);
            $batch = $batchCeilings->get($commodity->id);
            $option = $optionsByUuid->get($commodity->uuid);

            $this->assertNotNull($option);

            if ($single === null) {
                $this->assertNull($batch);
                $this->assertNull($option['harga_pagu']);
            } else {
                $this->assertNotNull($batch);
                $this->assertSame($single->id, $batch->id);
                $this->assertSame((float) $single->recommended_ceiling_price, (float) $option['harga_pagu']);
            }
        }
    }
}
