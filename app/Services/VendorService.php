<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\StatusKerjaSama;
use App\Enums\StatusPurchaseOrder;
use App\Enums\StatusSengketa;
use App\Enums\StatusUndanganVendor;
use App\Enums\VerificationStatus;
use App\Mail\UndanganVendorMail;
use App\Models\DokumenLegalitasVendor;
use App\Models\KerjaSama;
use App\Models\PurchaseOrder;
use App\Models\Sengketa;
use App\Models\UndanganVendor;
use App\Models\User;
use App\Models\Vendor;
use App\Repositories\Contracts\KerjaSamaRepositoryInterface;
use App\Repositories\Contracts\UndanganVendorRepositoryInterface;
use App\Repositories\Contracts\VendorRepositoryInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class VendorService
{
    public function __construct(
        protected VendorRepositoryInterface $vendorRepository,
        protected UndanganVendorRepositoryInterface $undanganRepository,
        protected KerjaSamaRepositoryInterface $kerjaSamaRepository,
        protected NotificationService $notificationService
    ) {}

    /**
     * Get paginated vendors with filters and sorting.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 10): LengthAwarePaginator
    {
        return $this->vendorRepository->paginate($filters, $perPage);
    }

    /**
     * Get vendor statistics (total, active, blocked, pending review).
     *
     * @return array{total_vendors: int, active_vendors: int, blocked_vendors: int, pending_review_vendors: int}
     */
    public function getStatusCounts(): array
    {
        return $this->vendorRepository->getStatusCounts();
    }

    /**
     * Get partnership summary statistics for a tenant.
     *
     * @return array{total: int, agreed: int, pending: int, terminated: int}
     */
    public function getTenantPartnerStats(?int $tenantId): array
    {
        return $this->vendorRepository->getTenantPartnerStats($tenantId);
    }

    /**
     * Get the 38 official Indonesian provinces for vendor location filtering.
     *
     * @return list<string>
     */
    public function getAvailableProvinces(): array
    {
        return $this->vendorRepository->getAvailableProvinces();
    }

    /**
     * Resolve private storage path of a vendor legal document for authorized viewers.
     *
     * @throws ModelNotFoundException
     * @throws AuthorizationException
     */
    public function getDownloadableDocumentPath(string $documentUuid, User $actor): string
    {
        Gate::forUser($actor)->authorize('viewAny', Vendor::class);

        $document = DokumenLegalitasVendor::query()
            ->with('vendor')
            ->where('uuid', $documentUuid)
            ->firstOrFail();

        $vendor = $document->vendor;
        if (! $actor->isSuperadmin()) {
            if (! $vendor || ! $vendor->is_active || $vendor->verification_status !== VerificationStatus::Approved) {
                throw new AuthorizationException('Dokumen legalitas vendor tidak dapat diakses.');
            }

            if (in_array(strtolower((string) $document->document_type), ['ktp', 'ktp_penanggung_jawab'], true)) {
                throw new AuthorizationException('Dokumen identitas pribadi tidak tersedia untuk diakses oleh Tenant.');
            }
        }

        return (string) $document->file_path;
    }

    /**
     * Send a partnership invitation (or re-invite after rejection/cancellation) from Tenant to an active approved Vendor.
     *
     * @throws AuthorizationException
     * @throws ModelNotFoundException
     * @throws ValidationException
     */
    public function invitePartnership(string $vendorUuid, User $actor, ?string $message = null): KerjaSama
    {
        Gate::forUser($actor)->authorize('invite', Vendor::class);

        if ($actor->tenant_id === null) {
            throw new AuthorizationException('Hanya akun Tenant berizin yang dapat mengundang kerja sama.');
        }

        $vendor = $this->findByUuid($vendorUuid);
        if (! $vendor->is_active || $vendor->verification_status !== VerificationStatus::Approved) {
            throw new ModelNotFoundException('Data vendor aktif tidak ditemukan.');
        }

        $tenantId = (int) $actor->tenant_id;
        $trimmedMessage = $message !== null && trim($message) !== '' ? trim($message) : null;

        return DB::transaction(function () use ($vendor, $actor, $tenantId, $trimmedMessage): KerjaSama {
            $existing = $this->kerjaSamaRepository->findByTenantAndVendor($tenantId, $vendor->id);

            if ($existing) {
                if (! in_array($existing->status, [StatusKerjaSama::Rejected, StatusKerjaSama::Cancelled], true)) {
                    throw ValidationException::withMessages([
                        'partnership' => 'Undangan atau kerja sama dengan vendor ini sudah aktif atau sedang menunggu respons.',
                    ]);
                }

                $partnership = $this->kerjaSamaRepository->update($existing, [
                    'requested_by' => 'tenant',
                    'message' => $trimmedMessage,
                    'status' => StatusKerjaSama::Pending,
                    'rejection_reason' => null,
                ]);
            } else {
                $partnership = $this->kerjaSamaRepository->create([
                    'tenant_id' => $tenantId,
                    'vendor_id' => $vendor->id,
                    'requested_by' => 'tenant',
                    'message' => $trimmedMessage,
                    'status' => StatusKerjaSama::Pending,
                ]);
            }

            $vendorUsers = $vendor->users()->where('is_active', true)->get();
            $tenantName = $actor->perusahaanBuyer?->company_name ?? 'Perusahaan Pembeli';

            if ($vendorUsers->isNotEmpty()) {
                $this->notificationService->sendToMany(
                    $vendorUsers,
                    'partnership',
                    'Undangan Kerja Sama Baru',
                    "{$tenantName} mengundang perusahaan Anda untuk menjalin kerja sama pengadaan.",
                    '/kerja-sama/calon-mitra',
                    [
                        'partnership_uuid' => $partnership->uuid,
                        'status' => $partnership->status->value,
                    ]
                );
            }

            return $partnership;
        });
    }

    /**
     * Accept or reject an incoming partnership request from a vendor.
     *
     * @throws AuthorizationException
     * @throws ModelNotFoundException
     * @throws ValidationException
     */
    public function respondPartnership(
        string $vendorUuid,
        User $actor,
        string $action,
        ?string $rejectionReason = null
    ): KerjaSama {
        Gate::forUser($actor)->authorize('invite', Vendor::class);

        if ($actor->tenant_id === null) {
            throw new AuthorizationException('Hanya akun Tenant berizin yang dapat merespons kemitraan.');
        }

        $vendor = $this->findByUuid($vendorUuid);
        if (! $vendor->is_active || $vendor->verification_status !== VerificationStatus::Approved) {
            throw new ModelNotFoundException('Data vendor aktif tidak ditemukan.');
        }

        if (! in_array($action, ['accept', 'reject'], true)) {
            throw ValidationException::withMessages([
                'action' => 'Tindakan kemitraan tidak valid.',
            ]);
        }

        return DB::transaction(function () use ($vendor, $actor, $action, $rejectionReason): KerjaSama {
            $partnership = $this->kerjaSamaRepository->findByTenantAndVendor((int) $actor->tenant_id, $vendor->id);

            if (! $partnership || $partnership->status !== StatusKerjaSama::Pending || $partnership->requested_by !== 'vendor') {
                throw ValidationException::withMessages([
                    'partnership' => 'Tidak ada pengajuan kemitraan vendor yang menunggu tanggapan.',
                ]);
            }

            $status = $action === 'accept' ? StatusKerjaSama::Agreed : StatusKerjaSama::Rejected;
            $updated = $this->kerjaSamaRepository->update($partnership, [
                'status' => $status,
                'rejection_reason' => $action === 'reject' ? trim((string) $rejectionReason) : null,
            ]);

            $vendorUsers = $vendor->users()->where('is_active', true)->get();
            $tenantName = $actor->perusahaanBuyer?->company_name ?? 'Perusahaan Pembeli';

            $this->notificationService->sendToMany(
                $vendorUsers,
                'partnership',
                $action === 'accept' ? 'Kemitraan Disetujui' : 'Pengajuan Kemitraan Ditolak',
                $action === 'accept'
                    ? "Kabar baik! {$tenantName} menyetujui pengajuan kerja sama Anda. Yuk bersiap menerima Purchase Order!"
                    : "{$tenantName} belum dapat menyetujui pengajuan kerja sama Anda saat ini.",
                '/kerja-sama/calon-mitra',
                [
                    'partnership_uuid' => $updated->uuid,
                    'status' => $updated->status->value,
                ]
            );

            return $updated;
        });
    }

    /**
     * End an active partnership when no active POs or open disputes remain (BR-19).
     *
     * @throws AuthorizationException
     * @throws ModelNotFoundException
     * @throws ValidationException
     */
    public function endPartnership(string $vendorUuid, User $actor): KerjaSama
    {
        Gate::forUser($actor)->authorize('invite', Vendor::class);

        if ($actor->tenant_id === null) {
            throw new AuthorizationException('Hanya akun Tenant berizin yang dapat mengakhiri kemitraan.');
        }

        $vendor = $this->findByUuid($vendorUuid);
        $tenantId = (int) $actor->tenant_id;

        $hasActivePo = PurchaseOrder::query()
            ->where('perusahaan_buyer_id', $tenantId)
            ->where('vendor_id', $vendor->id)
            ->whereNotIn('status', [
                StatusPurchaseOrder::Lunas->value,
                StatusPurchaseOrder::Dibatalkan->value,
            ])
            ->exists();

        $hasOpenDispute = Sengketa::query()
            ->whereHas('purchaseOrder', fn ($q) => $q
                ->where('perusahaan_buyer_id', $tenantId)
                ->where('vendor_id', $vendor->id))
            ->where('status', '!=', StatusSengketa::Resolved->value)
            ->exists();

        if ($hasActivePo || $hasOpenDispute) {
            throw ValidationException::withMessages([
                'partnership' => 'Tidak dapat mengakhiri kemitraan karena masih terdapat transaksi aktif atau sengketa terbuka.',
            ]);
        }

        return DB::transaction(function () use ($vendor, $tenantId, $actor): KerjaSama {
            $partnership = $this->kerjaSamaRepository->findByTenantAndVendor($tenantId, $vendor->id);

            if (! $partnership || $partnership->status !== StatusKerjaSama::Agreed) {
                throw ValidationException::withMessages([
                    'partnership' => 'Kemitraan aktif dengan vendor ini tidak ditemukan.',
                ]);
            }

            $updated = $this->kerjaSamaRepository->update($partnership, [
                'status' => StatusKerjaSama::Cancelled,
            ]);

            $vendorUsers = $vendor->users()->where('is_active', true)->get();
            $tenantName = $actor->perusahaanBuyer?->company_name ?? 'Perusahaan Pembeli';

            $this->notificationService->sendToMany(
                $vendorUsers,
                'partnership',
                'Kemitraan Diakhiri',
                "{$tenantName} telah mengakhiri kerja sama pengadaan dengan perusahaan Anda.",
                '/kerja-sama/calon-mitra',
                [
                    'partnership_uuid' => $updated->uuid,
                    'status' => $updated->status->value,
                ]
            );

            return $updated;
        });
    }

    /**
     * Find a vendor by UUID or fail.
     *
     * @throws ModelNotFoundException
     */
    public function findByUuid(string $uuid): Vendor
    {
        $vendor = $this->vendorRepository->findByUuid($uuid);

        if ($vendor === null) {
            throw new ModelNotFoundException('Data vendor tidak ditemukan.');
        }

        return $vendor;
    }

    /**
     * Block a vendor and deactivate its associated user accounts.
     *
     * @throws ModelNotFoundException
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function blokir(string $uuid, string $alasan, User $actor): Vendor
    {
        $vendor = $this->findByUuid($uuid);
        Gate::forUser($actor)->authorize('block', $vendor);

        if (! $vendor->is_active) {
            throw ValidationException::withMessages([
                'block_reason' => 'Vendor ini sudah dalam status diblokir.',
            ]);
        }

        return DB::transaction(function () use ($vendor, $alasan, $actor): Vendor {
            $this->vendorRepository->update($vendor, [
                'is_active' => false,
                'block_reason' => trim($alasan),
                'blocked_by' => $actor->id,
                'blocked_at' => now(),
            ]);

            // Deactivate all user logins belonging to this vendor
            $vendor->users()->update([
                'is_active' => false,
            ]);

            // FR-37: cut every active session of the blocked vendor's users.
            if (config('session.driver') === 'database') {
                DB::table(config('session.table', 'sessions'))
                    ->whereIn('user_id', $vendor->users()->pluck('id'))
                    ->delete();
            }

            return $vendor->fresh(['blockedByUser']);
        });
    }

    /**
     * Unblock a vendor and reactivate its associated user accounts.
     *
     * @throws ModelNotFoundException
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function bukaBlokir(string $uuid, User $actor): Vendor
    {
        $vendor = $this->findByUuid($uuid);
        Gate::forUser($actor)->authorize('unblock', $vendor);

        if ($vendor->is_active) {
            throw ValidationException::withMessages([
                'is_active' => 'Vendor ini sudah dalam status aktif.',
            ]);
        }

        return DB::transaction(function () use ($vendor): Vendor {
            $this->vendorRepository->update($vendor, [
                'is_active' => true,
                'block_reason' => null,
                'blocked_by' => null,
                'blocked_at' => null,
            ]);

            // Reactivate user logins belonging to this vendor
            $vendor->users()->update([
                'is_active' => true,
            ]);

            return $vendor->fresh(['blockedByUser']);
        });
    }

    /**
     * Invite a new vendor candidate via email.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException
     */
    public function undang(array $data, User $actor): UndanganVendor
    {
        $email = strtolower(trim((string) $data['email']));

        // Check if vendor with this email is already registered
        if (Vendor::where('contact_email', $email)->exists()) {
            throw ValidationException::withMessages([
                'email' => 'Email ini sudah terdaftar sebagai rekanan vendor di PAGORA.',
            ]);
        }

        // Check if an account already exists with this email
        if (User::where('email', $email)->exists()) {
            throw ValidationException::withMessages([
                'email' => 'Email ini sudah terdaftar sebagai akun pengguna sistem di PAGORA.',
            ]);
        }

        $token = Str::random(40);
        $expiresAt = now()->addDays(7);

        $undangan = DB::transaction(function () use ($data, $email, $actor, $token, $expiresAt): UndanganVendor {
            $existing = $this->undanganRepository->findByEmail($email);

            if ($existing !== null && $existing->status === StatusUndanganVendor::Pending) {
                $this->undanganRepository->update($existing, [
                    'company_name' => trim((string) $data['company_name']),
                    'kategori_komoditas' => ! empty($data['kategori_komoditas']) ? (string) $data['kategori_komoditas'] : null,
                    'message' => ! empty($data['message']) ? trim((string) $data['message']) : null,
                    'token' => $token,
                    'invited_by' => $actor->id,
                    'expires_at' => $expiresAt,
                ]);

                return $existing->fresh();
            }

            return $this->undanganRepository->create([
                'company_name' => trim((string) $data['company_name']),
                'email' => $email,
                'kategori_komoditas' => ! empty($data['kategori_komoditas']) ? (string) $data['kategori_komoditas'] : null,
                'message' => ! empty($data['message']) ? trim((string) $data['message']) : null,
                'token' => $token,
                'status' => StatusUndanganVendor::Pending,
                'invited_by' => $actor->id,
                'expires_at' => $expiresAt,
            ]);
        });

        // Send email via Dimas' module
        $roleName = $actor->role?->name;
        $roleLabel = match ($roleName) {
            'superadmin' => 'Superadmin',
            'manajemen' => 'Manajemen',
            'purchasing' => 'Purchasing',
            default => 'Manajemen PAGORA',
        };

        $registrationUrl = route('register.vendor', ['invitation' => $undangan->token]);

        Mail::to($undangan->email)->send(
            new UndanganVendorMail(
                invitation: $undangan,
                inviterName: $actor->name,
                inviterRole: $roleLabel,
                registrationUrl: $registrationUrl,
            )
        );

        return $undangan;
    }
}
