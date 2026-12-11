<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Align Owner default permission (`penerimaan_barang.create` disabled by default)
     * and mark seeded `PO-2026-0005` shipment as `arrived` (`Tiba di Tujuan`) for QC readiness.
     */
    public function up(): void
    {
        if (Schema::hasTable('roles') && Schema::hasTable('permissions') && Schema::hasTable('permission_role')) {
            $ownerRoleId = DB::table('roles')->where('name', 'owner')->value('id');
            $qcCreatePermId = DB::table('permissions')->where('name', 'penerimaan_barang.create')->value('id');

            if ($ownerRoleId !== null && $qcCreatePermId !== null) {
                DB::table('permission_role')
                    ->where('role_id', $ownerRoleId)
                    ->where('permission_id', $qcCreatePermId)
                    ->delete();
            }
        }

        if (Schema::hasTable('shipments') && Schema::hasTable('purchase_order')) {
            $poIds = DB::table('purchase_order')
                ->where('nomor_po', 'PO-2026-0005')
                ->pluck('id');

            if ($poIds->isNotEmpty()) {
                DB::table('shipments')
                    ->whereIn('purchase_order_id', $poIds)
                    ->where('status', 'in_transit')
                    ->update([
                        'status' => 'arrived',
                        'updated_at' => now(),
                    ]);
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Reversible data adjustments are left intact safely.
    }
};
