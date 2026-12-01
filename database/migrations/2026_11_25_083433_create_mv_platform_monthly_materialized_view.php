<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Create the mv_platform_monthly materialized view and its unique index on PostgreSQL.
     *
     * Aggregates active (non-soft-deleted) tenants, vendors, and purchase orders per YYYY-MM
     * month bucket to support Superadmin platform growth charts without full table scans.
     */
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement("
            CREATE MATERIALIZED VIEW IF NOT EXISTS mv_platform_monthly AS
            SELECT
                month_key,
                SUM(tenants_count)::BIGINT AS tenants_count,
                SUM(vendors_count)::BIGINT AS vendors_count,
                SUM(purchase_orders_count)::BIGINT AS purchase_orders_count
            FROM (
                SELECT
                    to_char(created_at, 'YYYY-MM') AS month_key,
                    COUNT(*)::BIGINT AS tenants_count,
                    0::BIGINT AS vendors_count,
                    0::BIGINT AS purchase_orders_count
                FROM tenants
                WHERE deleted_at IS NULL
                  AND created_at IS NOT NULL
                GROUP BY 1

                UNION ALL

                SELECT
                    to_char(created_at, 'YYYY-MM') AS month_key,
                    0::BIGINT AS tenants_count,
                    COUNT(*)::BIGINT AS vendors_count,
                    0::BIGINT AS purchase_orders_count
                FROM vendors
                WHERE deleted_at IS NULL
                  AND created_at IS NOT NULL
                GROUP BY 1

                UNION ALL

                SELECT
                    to_char(created_at, 'YYYY-MM') AS month_key,
                    0::BIGINT AS tenants_count,
                    0::BIGINT AS vendors_count,
                    COUNT(*)::BIGINT AS purchase_orders_count
                FROM purchase_order
                WHERE deleted_at IS NULL
                  AND created_at IS NOT NULL
                GROUP BY 1
            ) AS monthly_agg
            GROUP BY month_key
            WITH DATA
        ");

        DB::statement('
            CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_platform_monthly_month_key
            ON mv_platform_monthly (month_key)
        ');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('DROP MATERIALIZED VIEW IF EXISTS mv_platform_monthly');
    }
};
