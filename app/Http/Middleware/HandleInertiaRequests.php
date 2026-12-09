<?php

namespace App\Http\Middleware;

use App\Enums\VerificationStatus;
use App\Models\DokumenLegalitasVendor;
use App\Models\Invoice;
use App\Models\Komoditas;
use App\Models\PenerimaanBarang;
use App\Models\Pengaturan;
use App\Models\Pengiriman;
use App\Models\PerusahaanBuyer;
use App\Models\PrediksiHarga;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\Sengketa;
use App\Models\User;
use App\Models\Vendor;
use App\Repositories\Contracts\NotificationRepositoryInterface;
use App\Services\PengaturanService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $this->resolveAuthenticatedUser($request);

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user,
                'role' => fn () => $this->rolePayload($user),
                'company' => fn () => $this->companyPayload($user),
                'can' => fn () => $this->navigationPermissions($user),
            ],
            'user' => $user,
            'unread_notifications_count' => fn () => $user ? app(NotificationRepositoryInterface::class)->countUnreadForUser($user) : 0,
            'aplikasi' => fn () => app(PengaturanService::class)->profilPublik(),
            'status' => fn () => $request->session()->get('status'),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'warning' => fn () => $request->session()->get('warning'),
                'info' => fn () => $request->session()->get('info'),
            ],
        ];
    }

    /**
     * Only treat the session as authenticated when the user and associated company are active & approved.
     */
    private function resolveAuthenticatedUser(Request $request): ?User
    {
        $user = $request->user();

        if (! $user instanceof User || ! $user->is_active) {
            return null;
        }

        if ($user->tenant_id !== null) {
            $tenant = $user->perusahaanBuyer;
            if ($tenant && (! $tenant->is_active || $tenant->verification_status !== VerificationStatus::Approved)) {
                return null;
            }
        }

        if ($user->vendor_id !== null) {
            $vendor = $user->vendor;
            if ($vendor && (! $vendor->is_active || $vendor->verification_status !== VerificationStatus::Approved)) {
                return null;
            }
        }

        return $user;
    }

    /**
     * @return array{name: string, label: string}|null
     */
    private function rolePayload(?User $user): ?array
    {
        $role = $user?->roleName();

        return $role === null ? null : ['name' => $role->value, 'label' => $role->label()];
    }

    /**
     * @return array{name: string}|null
     */
    private function companyPayload(?User $user): ?array
    {
        if ($user === null) {
            return null;
        }

        if ($user->tenant_id !== null) {
            $companyName = $user->relationLoaded('perusahaanBuyer')
                ? $user->perusahaanBuyer?->company_name
                : PerusahaanBuyer::query()->whereKey($user->tenant_id)->value('company_name');

            return is_string($companyName) && $companyName !== '' ? ['name' => $companyName] : null;
        }

        if ($user->vendor_id !== null) {
            $companyName = $user->relationLoaded('vendor')
                ? $user->vendor?->company_name
                : Vendor::query()->whereKey($user->vendor_id)->value('company_name');

            return is_string($companyName) && $companyName !== '' ? ['name' => $companyName] : null;
        }

        return null;
    }

    /**
     * Page-level abilities used to build the sidebar, computed by the policies.
     *
     * @return array<string, bool>
     */
    private function navigationPermissions(?User $user): array
    {
        if ($user === null) {
            return [];
        }

        return [
            'purchase_order.view_any' => $user->can('viewAny', PurchaseOrder::class),
            'harga_pagu.view_any' => $user->can('viewAny', PrediksiHarga::class),
            'pengiriman.view_any' => $user->can('viewAny', Pengiriman::class),
            'penerimaan_barang.view_any' => $user->can('viewAny', PenerimaanBarang::class),
            'sengketa.view_any' => $user->can('viewAny', Sengketa::class),
            'komoditas.view_any' => $user->can('viewAny', Komoditas::class),
            'vendor.view_any' => $user->can('viewAny', Vendor::class),
            'dokumen_legalitas.view_any' => $user->can('viewAny', DokumenLegalitasVendor::class),
            'tenant.view_any' => $user->can('viewAny', PerusahaanBuyer::class),
            'perusahaan.view' => ($user->isOwner() && $user->tenant_id !== null) || ($user->isVendor() && $user->vendor_id !== null),
            'pengguna.view_any' => $user->can('viewAny', User::class),
            'pengaturan.view_any' => $user->can('viewAny', Pengaturan::class),
            'role.view_any' => $user->can('viewAny', Role::class),
            'kerja-sama.calon-mitra.view' => $user->isVendor() && $user->vendor_id !== null,
            'invoice.verify_any' => $user->can('verifyAny', Invoice::class),
        ];
    }
}
