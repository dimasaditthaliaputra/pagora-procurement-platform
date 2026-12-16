<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Align liquid cooking oil commodities that were imported as `kg` to `liter`,
     * while keeping solid PIHPS commodities in `kg` for direct price recommendation parity.
     */
    public function up(): void
    {
        if (! Schema::hasTable('commodities')) {
            return;
        }

        DB::table('commodities')
            ->where('unit', 'kg')
            ->where(function ($query): void {
                $query->whereIn('api_reference_code', ['com_17', 'com_18', 'com_19'])
                    ->orWhereRaw('LOWER(name) LIKE ?', ['%minyak goreng%']);
            })
            ->update([
                'unit' => 'liter',
                'updated_at' => now(),
            ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Existing manual or re-synced unit adjustments are left intact safely.
    }
};
