<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table): void {
            if (! Schema::hasColumn('tenants', 'logo_path')) {
                $table->string('logo_path', 500)->nullable()->after('legal_document_path');
            }
        });

        Schema::table('vendors', function (Blueprint $table): void {
            if (! Schema::hasColumn('vendors', 'logo_path')) {
                $table->string('logo_path', 500)->nullable()->after('postal_code');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table): void {
            if (Schema::hasColumn('tenants', 'logo_path')) {
                $table->dropColumn('logo_path');
            }
        });

        Schema::table('vendors', function (Blueprint $table): void {
            if (Schema::hasColumn('vendors', 'logo_path')) {
                $table->dropColumn('logo_path');
            }
        });
    }
};
