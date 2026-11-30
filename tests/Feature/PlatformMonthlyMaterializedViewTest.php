<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\PerusahaanBuyer;
use App\Models\PurchaseOrder;
use App\Models\Vendor;
use App\Repositories\Contracts\DashboardRepositoryInterface;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PlatformMonthlyMaterializedViewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::getDriverName() !== 'pgsql') {
            $this->markTestSkipped('Materialized view mv_platform_monthly hanya tersedia di PostgreSQL.');
        }

        $this->seed(RoleSeeder::class);
    }

    public function test_mv_platform_monthly_matches_direct_queries_after_concurrent_refresh(): void
    {
        $now = Carbon::now()->startOfMonth();
        $monthTwoAgo = $now->copy()->subMonths(2)->addDays(4);
        $monthOneAgo = $now->copy()->subMonths(1)->addDays(8);
        $monthCurrent = $now->copy()->addDays(2);

        $tenantOld = PerusahaanBuyer::factory()->create([
            'created_at' => $monthTwoAgo,
            'updated_at' => $monthTwoAgo,
        ]);
        $tenantPrev = PerusahaanBuyer::factory()->create([
            'created_at' => $monthOneAgo,
            'updated_at' => $monthOneAgo,
        ]);
        PerusahaanBuyer::factory()->create([
            'created_at' => $monthCurrent,
            'updated_at' => $monthCurrent,
        ]);
        // Soft-deleted tenant must NOT be counted in the MV.
        $deletedTenant = PerusahaanBuyer::factory()->create([
            'created_at' => $monthCurrent,
            'updated_at' => $monthCurrent,
        ]);
        $deletedTenant->delete();

        $vendorOld = Vendor::factory()->create([
            'created_at' => $monthTwoAgo,
            'updated_at' => $monthTwoAgo,
        ]);
        Vendor::factory()->count(2)->create([
            'created_at' => $monthCurrent,
            'updated_at' => $monthCurrent,
        ]);
        $deletedVendor = Vendor::factory()->create([
            'created_at' => $monthCurrent,
            'updated_at' => $monthCurrent,
        ]);
        $deletedVendor->delete();

        PurchaseOrder::factory()->create([
            'perusahaan_buyer_id' => $tenantOld->id,
            'vendor_id' => $vendorOld->id,
            'created_at' => $monthTwoAgo,
            'updated_at' => $monthTwoAgo,
        ]);
        PurchaseOrder::factory()->count(3)->create([
            'perusahaan_buyer_id' => $tenantPrev->id,
            'vendor_id' => $vendorOld->id,
            'created_at' => $monthOneAgo,
            'updated_at' => $monthOneAgo,
        ]);
        $deletedPo = PurchaseOrder::factory()->create([
            'perusahaan_buyer_id' => $tenantPrev->id,
            'vendor_id' => $vendorOld->id,
            'created_at' => $monthOneAgo,
            'updated_at' => $monthOneAgo,
        ]);
        $deletedPo->delete();

        // REFRESH MATERIALIZED VIEW CONCURRENTLY proves the unique index on month_key works.
        DB::statement('REFRESH MATERIALIZED VIEW CONCURRENTLY mv_platform_monthly');

        $mvRows = collect(DB::select('SELECT month_key, tenants_count, vendors_count, purchase_orders_count FROM mv_platform_monthly'))
            ->keyBy('month_key');

        /** @var DashboardRepositoryInterface $dashboardRepository */
        $dashboardRepository = app(DashboardRepositoryInterface::class);
        $directGrowth = $dashboardRepository->getMonthlyPlatformGrowth(6);

        foreach ($directGrowth as $bucket) {
            $monthKey = $bucket['month_key'];
            $mvRow = $mvRows->get($monthKey);

            $mvTenants = $mvRow !== null ? (int) $mvRow->tenants_count : 0;
            $mvVendors = $mvRow !== null ? (int) $mvRow->vendors_count : 0;
            $mvPos = $mvRow !== null ? (int) $mvRow->purchase_orders_count : 0;

            $this->assertSame($bucket['tenants_count'], $mvTenants, "tenants_count mismatch for {$monthKey}");
            $this->assertSame($bucket['vendors_count'], $mvVendors, "vendors_count mismatch for {$monthKey}");
            $this->assertSame($bucket['purchase_orders_count'], $mvPos, "purchase_orders_count mismatch for {$monthKey}");
        }

        $this->assertSame(1, (int) $mvRows->get($monthTwoAgo->format('Y-m'))->tenants_count);
        $this->assertSame(1, (int) $mvRows->get($monthTwoAgo->format('Y-m'))->vendors_count);
        $this->assertSame(1, (int) $mvRows->get($monthTwoAgo->format('Y-m'))->purchase_orders_count);

        $this->assertSame(1, (int) $mvRows->get($monthOneAgo->format('Y-m'))->tenants_count);
        $this->assertSame(0, (int) $mvRows->get($monthOneAgo->format('Y-m'))->vendors_count);
        $this->assertSame(3, (int) $mvRows->get($monthOneAgo->format('Y-m'))->purchase_orders_count);

        $this->assertSame(1, (int) $mvRows->get($monthCurrent->format('Y-m'))->tenants_count);
        $this->assertSame(2, (int) $mvRows->get($monthCurrent->format('Y-m'))->vendors_count);
        $this->assertSame(0, (int) $mvRows->get($monthCurrent->format('Y-m'))->purchase_orders_count);
    }
}
