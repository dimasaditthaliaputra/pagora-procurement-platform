<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Enums\RoleName;
use App\Models\DokumenLegalitasVendor;
use App\Models\Invoice;
use App\Models\KerjaSama;
use App\Models\Komoditas;
use App\Models\PenerimaanBarang;
use App\Models\PenerimaanBarangItem;
use App\Models\Pengaturan;
use App\Models\Pengiriman;
use App\Models\PerusahaanBuyer;
use App\Models\PrediksiHarga;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\Sengketa;
use App\Models\User;
use App\Models\Vendor;
use Illuminate\Support\Str;

class NotificationAccessHelper
{
    /**
     * Resolve notification types the user is authorized to view based on role and live RBAC permissions.
     *
     * @return list<string>
     */
    public static function allowedTypesForUser(User $user): array
    {
        $user->loadMissing('role.permissions');

        $roleName = $user->roleName();
        if ($roleName === null) {
            return ['system'];
        }

        $types = ['system'];

        if ($roleName === RoleName::Superadmin) {
            if ($user->can('viewAny', DokumenLegalitasVendor::class) || $user->can('viewAny', PerusahaanBuyer::class)) {
                $types[] = 'verification';
            }
            if ($user->can('viewAny', PerusahaanBuyer::class)) {
                $types[] = 'tenant';
            }
            if ($user->can('viewAny', Vendor::class) || $user->can('viewAny', DokumenLegalitasVendor::class)) {
                $types[] = 'vendor';
            }
            if ($user->can('viewAny', User::class)) {
                $types[] = 'employee';
            }
            if ($user->can('viewAny', Komoditas::class)) {
                $types[] = 'commodity';
            }

            return $types;
        }

        if ($roleName === RoleName::Vendor) {
            if ($user->can('viewAny', PurchaseOrder::class)) {
                $types[] = 'purchase_order';
                $types[] = 'negotiation';
            }
            if ($user->can('viewAny', KerjaSama::class)) {
                $types[] = 'partnership';
            }
            if ($user->can('viewAny', Pengiriman::class)) {
                $types[] = 'shipment';
            }
            if ($user->can('viewAny', PenerimaanBarang::class)) {
                $types[] = 'goods_receipt';
                $types[] = 'inspection';
            }
            if ($user->can('viewAny', Invoice::class)) {
                $types[] = 'invoice';
            }
            if ($user->can('viewAny', Sengketa::class) || $user->can('viewAny', PenerimaanBarang::class)) {
                $types[] = 'dispute';
            }
            if ($user->can('viewAny', User::class)) {
                $types[] = 'employee';
            }
            $types[] = 'verification';

            return $types;
        }

        // Tenant internal roles (Owner, Manajemen, Purchasing, QC Gudang)
        if ($user->can('viewAny', PurchaseOrder::class)) {
            $types[] = 'purchase_order';
            $types[] = 'negotiation';
        }
        if ($user->can('viewAny', Vendor::class)) {
            $types[] = 'partnership';
        }
        if ($user->can('viewAny', Pengiriman::class) || ($roleName === RoleName::QcGudang && $user->can('create', PenerimaanBarang::class))) {
            $types[] = 'shipment';
        }
        if ($user->can('viewAny', PenerimaanBarang::class) || $user->can('create', PenerimaanBarang::class)) {
            $types[] = 'goods_receipt';
            $types[] = 'inspection';
        }
        if ($user->can('verifyAny', Invoice::class)) {
            $types[] = 'invoice';
        }
        if ($user->can('viewAny', Sengketa::class) || $user->can('viewAny', PenerimaanBarang::class)) {
            $types[] = 'dispute';
        }
        if ($user->can('viewAny', User::class)) {
            $types[] = 'employee';
        }
        if ($user->can('viewAny', Komoditas::class)) {
            $types[] = 'commodity';
        }
        if ($roleName === RoleName::Owner) {
            $types[] = 'verification';
        }

        return array_values(array_unique($types));
    }

    /**
     * Determine whether an in-app notification should be shown to the given user.
     *
     * Domain notifications whose type or action URL is not permitted for the user are hidden so the
     * user never encounters unauthorized link errors. Pure `system` reminders remain visible with
     * redirect disabled when their URL is unavailable.
     */
    public static function isVisibleToUser(User $user, string $type, ?string $actionUrl): bool
    {
        if (! $user->is_active) {
            return false;
        }

        $allowedTypes = self::allowedTypesForUser($user);

        if (! in_array($type, $allowedTypes, true)) {
            return false;
        }

        if ($type === 'system') {
            return true;
        }

        if ($actionUrl === null || trim($actionUrl) === '') {
            return true;
        }

        return self::canAccessUrl($user, $actionUrl);
    }

    /**
     * Determine whether the user is authorized to open the given in-app action URL.
     */
    public static function canAccessUrl(User $user, ?string $url): bool
    {
        if (! $user->is_active) {
            return false;
        }

        $trimmed = trim((string) $url);
        if ($trimmed === '') {
            return false;
        }

        $parsed = parse_url($trimmed);
        if (! is_array($parsed)) {
            return false;
        }

        if (isset($parsed['host'])) {
            $allowedHosts = array_filter([
                strtolower((string) parse_url((string) config('app.url'), PHP_URL_HOST)),
                'localhost',
                '127.0.0.1',
            ]);

            if (! in_array(strtolower((string) $parsed['host']), $allowedHosts, true)) {
                return false;
            }
        }

        $path = '/'.ltrim((string) ($parsed['path'] ?? ''), '/');
        if ($path !== '/') {
            $path = rtrim($path, '/');
        }

        $user->loadMissing('role.permissions');

        if (in_array($path, ['/dashboard', '/profil', '/notifikasi'], true)) {
            return true;
        }

        if ($path === '/analitik-harga' || str_starts_with($path, '/analitik-harga/')) {
            return $user->can('viewAny', PrediksiHarga::class);
        }

        if ($path === '/purchase-order' || str_starts_with($path, '/purchase-order/')) {
            return self::canAccessPurchaseOrderUrl($user, $path);
        }

        if ($path === '/pengiriman' || str_starts_with($path, '/pengiriman/')) {
            return self::canAccessPengirimanUrl($user, $path);
        }

        if ($path === '/inspeksi-qc' || str_starts_with($path, '/inspeksi-qc/')) {
            return self::canAccessInspeksiQcUrl($user, $path);
        }

        if ($path === '/log-sengketa' || str_starts_with($path, '/log-sengketa/')) {
            return self::canAccessSengketaUrl($user, $path);
        }

        if ($path === '/invoice' || str_starts_with($path, '/invoice/')) {
            return self::canAccessVendorInvoiceUrl($user, $path);
        }

        if ($path === '/verifikasi-tagihan' || str_starts_with($path, '/verifikasi-tagihan/')) {
            return self::canAccessVerifikasiTagihanUrl($user, $path);
        }

        if ($path === '/master/komoditas' || str_starts_with($path, '/master/komoditas/')) {
            if ($path === '/master/komoditas/create') {
                return $user->can('create', Komoditas::class);
            }

            return $user->can('viewAny', Komoditas::class);
        }

        if ($path === '/master/vendor/verifikasi-dokumen' || str_starts_with($path, '/master/vendor/verifikasi-dokumen/')) {
            return $user->isSuperadmin() && $user->can('viewAny', DokumenLegalitasVendor::class);
        }

        if ($path === '/master/tenant/verifikasi-dokumen' || str_starts_with($path, '/master/tenant/verifikasi-dokumen/')) {
            return $user->isSuperadmin() && $user->can('viewAny', PerusahaanBuyer::class);
        }

        if ($path === '/master/vendor' || str_starts_with($path, '/master/vendor/')) {
            return $user->can('viewAny', Vendor::class);
        }

        if ($path === '/manajemen/mitra-industri' || str_starts_with($path, '/manajemen/mitra-industri/')) {
            return $user->isSuperadmin();
        }

        if ($path === '/manajemen/perusahaan' || str_starts_with($path, '/manajemen/perusahaan/')) {
            return ($user->isOwner() && $user->tenant_id !== null)
                || ($user->isVendor() && $user->vendor_id !== null);
        }

        if (
            $path === '/manajemen/pengguna'
            || str_starts_with($path, '/manajemen/pengguna/')
            || $path === '/manajemen/internal-perusahaan'
        ) {
            return $user->can('viewAny', User::class);
        }

        if ($path === '/manajemen/role-akses' || str_starts_with($path, '/manajemen/role-akses/')) {
            return $user->can('viewAny', Role::class);
        }

        if ($path === '/pengaturan' || str_starts_with($path, '/pengaturan/')) {
            return $user->isSuperadmin() && $user->can('viewAny', Pengaturan::class);
        }

        if (
            $path === '/kerja-sama/calon-mitra'
            || str_starts_with($path, '/kerja-sama/calon-mitra/')
            || $path === '/kerja-sama/undangan-masuk'
            || str_starts_with($path, '/kerja-sama/undangan-masuk/')
        ) {
            return $user->can('viewAny', KerjaSama::class);
        }

        return false;
    }

    private static function canAccessPurchaseOrderUrl(User $user, string $path): bool
    {
        if ($path === '/purchase-order/create') {
            return $user->can('create', PurchaseOrder::class);
        }

        if (preg_match('#^/purchase-order/([^/]+)/edit$#', $path, $matches) === 1) {
            if (! $user->can('create', PurchaseOrder::class)) {
                return false;
            }

            $po = Str::isUuid($matches[1]) ? PurchaseOrder::query()->where('uuid', $matches[1])->first() : null;

            return $po === null || $user->can('update', $po);
        }

        if (preg_match('#^/purchase-order/([^/]+)/negosiasi$#', $path, $matches) === 1) {
            if (! $user->can('viewAny', PurchaseOrder::class)) {
                return false;
            }

            $po = Str::isUuid($matches[1]) ? PurchaseOrder::query()->where('uuid', $matches[1])->first() : null;

            return $po === null || $user->can('negosiasi', $po);
        }

        if (preg_match('#^/purchase-order/([^/]+)$#', $path, $matches) === 1) {
            if (! $user->can('viewAny', PurchaseOrder::class)) {
                return false;
            }

            $po = Str::isUuid($matches[1]) ? PurchaseOrder::query()->where('uuid', $matches[1])->first() : null;

            return $po === null || $user->can('view', $po);
        }

        return $path === '/purchase-order' && $user->can('viewAny', PurchaseOrder::class);
    }

    private static function canAccessPengirimanUrl(User $user, string $path): bool
    {
        if ($path === '/pengiriman/create') {
            return $user->can('create', Pengiriman::class);
        }

        if (! $user->can('viewAny', Pengiriman::class)) {
            return false;
        }

        if (preg_match('#^/pengiriman/([^/]+)$#', $path, $matches) === 1) {
            $shipment = Str::isUuid($matches[1])
                ? Pengiriman::query()->with('purchaseOrder')->where('uuid', $matches[1])->first()
                : null;

            return $shipment === null || $user->can('view', $shipment);
        }

        return $path === '/pengiriman';
    }

    private static function canAccessInspeksiQcUrl(User $user, string $path): bool
    {
        if (in_array($path, ['/inspeksi-qc/create', '/inspeksi-qc/pesanan-in-transit'], true)) {
            return $user->can('create', PenerimaanBarang::class);
        }

        if (! $user->can('viewAny', PenerimaanBarang::class)) {
            return false;
        }

        if (preg_match('#^/inspeksi-qc/laporan-kerusakan/([^/]+)$#', $path, $matches) === 1) {
            $item = Str::isUuid($matches[1])
                ? PenerimaanBarangItem::query()->with('goodsReceipt.purchaseOrder')->where('uuid', $matches[1])->first()
                : null;

            return $item === null || ($item->goodsReceipt !== null && $user->can('view', $item->goodsReceipt));
        }

        if ($path === '/inspeksi-qc/laporan-kerusakan' || $path === '/inspeksi-qc') {
            return true;
        }

        if (preg_match('#^/inspeksi-qc/([^/]+)$#', $path, $matches) === 1) {
            $receipt = Str::isUuid($matches[1])
                ? PenerimaanBarang::query()->with('purchaseOrder')->where('uuid', $matches[1])->first()
                : null;

            return $receipt === null || $user->can('view', $receipt);
        }

        return false;
    }

    private static function canAccessSengketaUrl(User $user, string $path): bool
    {
        if (! $user->can('viewAny', Sengketa::class)) {
            return false;
        }

        if (
            preg_match('#^/log-sengketa/([^/]+)/penyelesaian$#', $path, $matches) === 1
            || preg_match('#^/log-sengketa/([^/]+)$#', $path, $matches) === 1
        ) {
            $dispute = Str::isUuid($matches[1])
                ? Sengketa::query()->with('purchaseOrder')->where('uuid', $matches[1])->first()
                : null;

            return $dispute === null || $user->can('view', $dispute);
        }

        return $path === '/log-sengketa';
    }

    private static function canAccessVendorInvoiceUrl(User $user, string $path): bool
    {
        if (! $user->isVendor() || $user->vendor_id === null) {
            return false;
        }

        if ($path === '/invoice/create' || str_starts_with($path, '/invoice/preview/')) {
            return $user->can('create', Invoice::class);
        }

        if (! $user->can('viewAny', Invoice::class)) {
            return false;
        }

        if (preg_match('#^/invoice/([^/]+)$#', $path, $matches) === 1) {
            $invoice = Str::isUuid($matches[1])
                ? Invoice::query()->where('uuid', $matches[1])->first()
                : null;

            return $invoice === null || $user->can('view', $invoice);
        }

        return $path === '/invoice';
    }

    private static function canAccessVerifikasiTagihanUrl(User $user, string $path): bool
    {
        if (! $user->can('verifyAny', Invoice::class)) {
            return false;
        }

        if (preg_match('#^/verifikasi-tagihan/([^/]+)$#', $path, $matches) === 1) {
            $invoice = Str::isUuid($matches[1])
                ? Invoice::query()->with('purchaseOrder')->where('uuid', $matches[1])->first()
                : null;

            return $invoice === null || $user->can('view', $invoice);
        }

        return $path === '/verifikasi-tagihan';
    }
}
