<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\RoleName;
use App\Models\User;

/**
 * Manajemen Pengguna (UC-08). The `pengguna.*` permissions decide the action; the company
 * scope (own Tenant / own Vendor, platform for Superadmin) and BR-22 role limits stay fixed.
 */
class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasPermission('pengguna.view_any') && $this->hasCompanyScope($user);
    }

    public function view(User $user, User $target): bool
    {
        return $user->hasPermission('pengguna.view_any') && $this->isWithinScope($user, $target);
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('pengguna.create') && $this->hasCompanyScope($user);
    }

    /**
     * Own account may be edited by Owner (role change is blocked in the service); other accounts
     * only when the target's current role is one the actor may assign.
     * Manajemen is strictly limited to Managing Purchasing and QC Gudang accounts only.
     */
    public function update(User $user, User $target): bool
    {
        if (! $user->hasPermission('pengguna.update') || ! $this->isWithinScope($user, $target)) {
            return false;
        }

        if ($user->roleName() === RoleName::Manajemen) {
            return $this->canAssign($user, $target->roleName());
        }

        return $user->isSuperadmin() || $user->is($target) || $this->canAssign($user, $target->roleName());
    }

    /**
     * Determine whether the actor can toggle the active status of a target account.
     */
    public function toggleStatus(User $user, User $target): bool
    {
        if ($user->is($target)) {
            return false;
        }

        return $this->update($user, $target);
    }

    /**
     * The signed-in account can never delete itself, and Manajemen can never delete any user.
     */
    public function delete(User $user, User $target): bool
    {
        if ($user->roleName() === RoleName::Manajemen) {
            return false;
        }

        if (! $user->hasPermission('pengguna.delete') || $user->is($target) || ! $this->isWithinScope($user, $target)) {
            return false;
        }

        return $user->isSuperadmin() || $this->canAssign($user, $target->roleName());
    }

    /**
     * Determine whether the actor may give the role to an account.
     */
    public function canAssign(User $user, ?RoleName $role): bool
    {
        return $role !== null
            && in_array($role, $user->roleName()?->assignableRoles() ?? [], true);
    }

    private function hasCompanyScope(User $user): bool
    {
        if ($user->vendor_id !== null || $user->roleName() === RoleName::Vendor) {
            return false;
        }

        return $user->isSuperadmin() || $user->tenant_id !== null;
    }

    private function isWithinScope(User $user, User $target): bool
    {
        if ($user->vendor_id !== null || $user->roleName() === RoleName::Vendor) {
            return false;
        }

        if ($user->isSuperadmin()) {
            return true;
        }

        if ($target->isSuperadmin()) {
            return false;
        }

        if ($user->tenant_id !== null) {
            return $target->tenant_id === $user->tenant_id && $target->vendor_id === null;
        }

        return false;
    }
}
