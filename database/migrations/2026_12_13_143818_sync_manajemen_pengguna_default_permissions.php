<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Enable default Manajemen access to Manajemen Pengguna (view, create, update Purchasing/QC Gudang)
     * while strictly keeping user deletion disabled for Manajemen.
     */
    public function up(): void
    {
        if (! Schema::hasTable('roles') || ! Schema::hasTable('permissions') || ! Schema::hasTable('permission_role')) {
            return;
        }

        $manajemenRoleId = DB::table('roles')->where('name', 'manajemen')->value('id');
        if ($manajemenRoleId === null) {
            return;
        }

        $grantedPermissions = ['pengguna.view_any', 'pengguna.create', 'pengguna.update'];

        foreach ($grantedPermissions as $permissionName) {
            $permission = DB::table('permissions')->where('name', $permissionName)->first();
            if ($permission === null) {
                continue;
            }

            $assignableRoles = json_decode((string) ($permission->assignable_roles ?? '[]'), true);
            if (! is_array($assignableRoles)) {
                $assignableRoles = [];
            }

            if (! in_array('manajemen', $assignableRoles, true)) {
                $assignableRoles[] = 'manajemen';
                DB::table('permissions')
                    ->where('id', $permission->id)
                    ->update([
                        'assignable_roles' => json_encode(array_values($assignableRoles)),
                        'updated_at' => now(),
                    ]);
            }

            DB::table('permission_role')->insertOrIgnore([
                'permission_id' => $permission->id,
                'role_id' => $manajemenRoleId,
            ]);
        }

        $deletePermId = DB::table('permissions')->where('name', 'pengguna.delete')->value('id');
        if ($deletePermId !== null) {
            DB::table('permission_role')
                ->where('role_id', $manajemenRoleId)
                ->where('permission_id', $deletePermId)
                ->delete();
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
