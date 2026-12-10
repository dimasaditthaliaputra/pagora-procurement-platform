<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\RoleName;
use App\Enums\StatusKerjaSama;
use App\Enums\StatusPurchaseOrder;
use App\Enums\StatusSengketa;
use App\Models\KerjaSama;
use App\Models\PerusahaanBuyer;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\Sengketa;
use App\Models\User;
use App\Models\Vendor;
use App\Repositories\Contracts\KerjaSamaRepositoryInterface;
use App\Repositories\Contracts\PerusahaanBuyerRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CalonMitraService
{
    public function __construct(
        private readonly PerusahaanBuyerRepositoryInterface $buyerRepository,
        private readonly KerjaSamaRepositoryInterface $kerjaSamaRepository,
        private readonly VendorInvitationService $vendorInvitationService,
        private readonly NotificationService $notificationService
    ) {}

    /**
     * Return paginated list of active, verified partner buyer companies.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $vendorId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        return $this->buyerRepository->paginateCalonMitra(
            $vendorId,
            $filters,
            $perPage
        );
    }

    /**
     * Get summary counts for the Calon Mitra stat cards.
     *
     * @return array{total: int, agreed: int, incoming_invitation: int, outgoing_pending: int}
     */
    public function getStats(int $vendorId): array
    {
        return $this->buyerRepository->getCalonMitraStats($vendorId);
    }

    /**
     * Get the 38 official Indonesian provinces for location filtering.
     *
     * @return list<string>
     */
    public function getAvailableProvinces(): array
    {
        return $this->buyerRepository->getAvailableProvincesForVendor();
    }

    /**
     * Find an eligible Buyer company by UUID.
     */
    public function findEligibleBuyer(string $uuid): ?PerusahaanBuyer
    {
        $buyer = $this->buyerRepository->findByUuid($uuid);

        if (
            ! $buyer ||
            ! $buyer->is_active ||
            $buyer->verification_status->value !== 'approved'
        ) {
            return null;
        }

        return $buyer;
    }

    /**
     * Submit (or re-submit after rejection/cancellation) a partnership request from Vendor to Buyer.
     */
    public function submitPartnership(int $vendorId, string $buyerUuid, ?string $message = null): KerjaSama
    {
        return DB::transaction(function () use ($vendorId, $buyerUuid, $message): KerjaSama {
            $buyer = $this->findEligibleBuyer($buyerUuid);

            if (! $buyer) {
                throw ValidationException::withMessages([
                    'buyer' => 'Perusahaan Buyer tidak ditemukan atau belum memenuhi syarat.',
                ]);
            }

            $existing = $this->kerjaSamaRepository->findByTenantAndVendor(
                $buyer->id,
                $vendorId
            );

            $trimmedMessage = $message !== null && trim($message) !== '' ? trim($message) : null;

            if ($existing) {
                if (! in_array($existing->status, [StatusKerjaSama::Rejected, StatusKerjaSama::Cancelled], true)) {
                    throw ValidationException::withMessages([
                        'partnership' => 'Pengajuan kerja sama dengan perusahaan ini sudah pernah dibuat.',
                    ]);
                }

                $updated = $this->kerjaSamaRepository->update($existing, [
                    'requested_by' => 'vendor',
                    'message' => $trimmedMessage,
                    'status' => StatusKerjaSama::Pending,
                    'rejection_reason' => null,
                ]);

                $this->notifyTenantLeadership($buyer->id, $vendorId, 'Pengajuan Kerja Sama Baru', 'ingin menjalin kerja sama pengadaan dengan perusahaan Anda. Yuk tinjau profilnya!');

                return $updated;
            }

            $created = $this->kerjaSamaRepository->create([
                'tenant_id' => $buyer->id,
                'vendor_id' => $vendorId,
                'requested_by' => 'vendor',
                'message' => $trimmedMessage,
                'status' => StatusKerjaSama::Pending,
            ]);

            $this->notifyTenantLeadership($buyer->id, $vendorId, 'Pengajuan Kerja Sama Baru', 'ingin menjalin kerja sama pengadaan dengan perusahaan Anda. Yuk tinjau profilnya!');

            return $created;
        });
    }

    /**
     * Respond (accept or reject) to an incoming invitation sent by a Buyer company.
     */
    public function respondIncomingInvitationByTenantUuid(
        User $user,
        string $buyerUuid,
        string $action,
        ?string $rejectionReason = null
    ): KerjaSama {
        $buyer = $this->findEligibleBuyer($buyerUuid);
        if (! $buyer) {
            throw new ModelNotFoundException('Perusahaan pembeli tidak ditemukan.');
        }

        $partnership = $this->kerjaSamaRepository->findByTenantAndVendor($buyer->id, (int) $user->vendor_id);
        if (! $partnership || $partnership->requested_by !== 'tenant' || $partnership->status !== StatusKerjaSama::Pending) {
            throw ValidationException::withMessages([
                'partnership' => 'Tidak ada undangan masuk yang menunggu respons dari perusahaan ini.',
            ]);
        }

        return $this->vendorInvitationService->respond($user, $partnership->uuid, $action, $rejectionReason);
    }

    /**
     * Cancel an outgoing partnership request previously submitted by this Vendor.
     */
    public function cancelOutgoingRequest(User $user, string $buyerUuid): KerjaSama
    {
        $buyer = $this->buyerRepository->findByUuid($buyerUuid);
        if (! $buyer) {
            throw new ModelNotFoundException('Perusahaan pembeli tidak ditemukan.');
        }

        return DB::transaction(function () use ($user, $buyer): KerjaSama {
            $partnership = $this->kerjaSamaRepository->findByTenantAndVendor($buyer->id, (int) $user->vendor_id);

            if (! $partnership || $partnership->requested_by !== 'vendor' || $partnership->status !== StatusKerjaSama::Pending) {
                throw ValidationException::withMessages([
                    'partnership' => 'Pengajuan kemitraan yang dapat dibatalkan tidak ditemukan.',
                ]);
            }

            return $this->kerjaSamaRepository->update($partnership, [
                'status' => StatusKerjaSama::Cancelled,
            ]);
        });
    }

    /**
     * End an active partnership from the Vendor side when no active POs or open disputes remain (BR-19).
     */
    public function endPartnership(User $user, string $buyerUuid): KerjaSama
    {
        $buyer = $this->buyerRepository->findByUuid($buyerUuid);
        if (! $buyer) {
            throw new ModelNotFoundException('Perusahaan pembeli tidak ditemukan.');
        }

        $vendorId = (int) $user->vendor_id;

        $hasActivePo = PurchaseOrder::query()
            ->where('perusahaan_buyer_id', $buyer->id)
            ->where('vendor_id', $vendorId)
            ->whereNotIn('status', [
                StatusPurchaseOrder::Lunas->value,
                StatusPurchaseOrder::Dibatalkan->value,
            ])
            ->exists();

        $hasOpenDispute = Sengketa::query()
            ->whereHas('purchaseOrder', fn ($q) => $q
                ->where('perusahaan_buyer_id', $buyer->id)
                ->where('vendor_id', $vendorId))
            ->where('status', '!=', StatusSengketa::Resolved->value)
            ->exists();

        if ($hasActivePo || $hasOpenDispute) {
            throw ValidationException::withMessages([
                'partnership' => 'Tidak dapat mengakhiri kemitraan karena masih terdapat transaksi aktif atau sengketa terbuka.',
            ]);
        }

        return DB::transaction(function () use ($buyer, $vendorId): KerjaSama {
            $partnership = $this->kerjaSamaRepository->findByTenantAndVendor($buyer->id, $vendorId);

            if (! $partnership || $partnership->status !== StatusKerjaSama::Agreed) {
                throw ValidationException::withMessages([
                    'partnership' => 'Kemitraan aktif dengan perusahaan ini tidak ditemukan.',
                ]);
            }

            $updated = $this->kerjaSamaRepository->update($partnership, [
                'status' => StatusKerjaSama::Cancelled,
            ]);

            $this->notifyTenantLeadership($buyer->id, $vendorId, 'Kemitraan Diakhiri', 'telah mengakhiri status kerja sama kemitraan dengan perusahaan Anda.');

            return $updated;
        });
    }

    private function notifyTenantLeadership(int $tenantId, int $vendorId, string $title, string $actionText): void
    {
        $vendorName = Vendor::query()->whereKey($vendorId)->value('company_name') ?? 'Vendor';
        $roleIds = Role::query()
            ->whereIn('name', [RoleName::Owner->value, RoleName::Manajemen->value])
            ->pluck('id');

        $users = User::query()
            ->where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->whereIn('role_id', $roleIds)
            ->get();

        if ($users->isNotEmpty()) {
            $this->notificationService->sendToMany(
                $users,
                'partnership',
                $title,
                "{$vendorName} {$actionText}",
                '/master/vendor',
                ['vendor_id' => $vendorId]
            );
        }
    }
}
