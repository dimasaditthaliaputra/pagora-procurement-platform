<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\VerificationStatus;
use App\Mail\VendorApprovalMail;
use App\Models\DokumenLegalitasVendor;
use App\Models\User;
use App\Models\Vendor;
use App\Repositories\Contracts\DokumenLegalitasVendorRepositoryInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

class VerifikasiDokumenService
{
    public function __construct(
        protected DokumenLegalitasVendorRepositoryInterface $repository
    ) {}

    /**
     * Get paginated vendors with all of their legal documents.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(
        array $filters,
        int $perPage = 10
    ): LengthAwarePaginator {
        return $this->repository->paginateVendors($filters, $perPage);
    }

    /**
     * Get paginated vendors (with or without documents) for the unified Mitra Industri Vendor tab.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateForMitra(array $filters, int $perPage = 10): LengthAwarePaginator
    {
        return $this->repository->paginateAllVendorsForMitra($filters, $perPage);
    }

    /**
     * Get aggregate vendor counts for the unified Mitra Industri Vendor tab cards.
     *
     * @return array{total: int, approved: int, pending: int, rejected: int, blocked: int}
     */
    public function getUnifiedStatusCounts(): array
    {
        return $this->repository->getUnifiedStatusCounts();
    }

    /**
     * Find a legal document by UUID.
     */
    public function findByUuid(string $uuid): DokumenLegalitasVendor
    {
        $document = $this->repository->findByUuid($uuid);

        if ($document === null) {
            throw (new ModelNotFoundException(
                'Dokumen legalitas tidak ditemukan.'
            ))->setModel(DokumenLegalitasVendor::class, [$uuid]);
        }

        return $document;
    }

    /**
     * Find a legal document the actor is allowed to open.
     *
     * @throws ModelNotFoundException
     * @throws AuthorizationException
     */
    public function findViewableByUuid(User $actor, string $uuid): DokumenLegalitasVendor
    {
        $document = $this->findByUuid($uuid);
        Gate::forUser($actor)->authorize('view', $document);

        return $document;
    }

    /**
     * Approve or reject a vendor legal document.
     */
    public function verify(
        string $uuid,
        string $action,
        User $verifier,
        ?string $rejectionReason = null
    ): DokumenLegalitasVendor {
        if (! in_array($action, ['approve', 'reject'], true)) {
            throw ValidationException::withMessages([
                'aksi' => 'Aksi verifikasi tidak valid.',
            ]);
        }

        if (
            $action === 'reject'
            && trim((string) $rejectionReason) === ''
        ) {
            throw ValidationException::withMessages([
                'rejection_reason' => 'Alasan penolakan wajib diisi.',
            ]);
        }

        [$document, $allApproved] = DB::transaction(function () use (
            $uuid,
            $action,
            $verifier,
            $rejectionReason
        ): array {
            $document = $this->repository->findByUuid($uuid);

            if ($document === null) {
                throw (new ModelNotFoundException(
                    'Dokumen legalitas tidak ditemukan.'
                ))->setModel(DokumenLegalitasVendor::class, [$uuid]);
            }

            Gate::forUser($verifier)->authorize('verify', $document);

            if ($document->verification_status !== VerificationStatus::Pending) {
                throw ValidationException::withMessages([
                    'verification_status' => 'Dokumen ini sudah diverifikasi dan tidak dapat diproses ulang.',
                ]);
            }

            $vendor = $document->vendor;

            if ($vendor === null) {
                throw (new ModelNotFoundException(
                    'Data vendor tidak ditemukan.'
                ))->setModel('Vendor');
            }

            $approved = $action === 'approve';

            $this->repository->update($document, [
                'verification_status' => $approved
                    ? VerificationStatus::Approved
                    : VerificationStatus::Rejected,
                'verified_by' => $verifier->id,
                'verified_at' => now(),
                'rejection_reason' => $approved
                    ? null
                    : trim((string) $rejectionReason),
            ]);

            $allApproved = $this->syncVendorStatus($vendor);

            return [$document->fresh(['vendor']), $allApproved];
        });

        if ($allApproved) {
            $vendor = $document->vendor;

            if ($vendor !== null && filled($vendor->contact_email)) {
                Mail::to($vendor->contact_email)->send(
                    new VendorApprovalMail(
                        vendorName: $vendor->company_name,
                        companyName: $vendor->company_name,
                    )
                );
            }
        }

        return $document;
    }

    /**
     * Verify all pending legal documents for a given vendor at once.
     *
     * @throws ModelNotFoundException
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function verifyAllByVendorUuid(
        string $vendorUuid,
        string $action,
        User $verifier,
        ?string $rejectionReason = null
    ): Vendor {
        $vendor = Vendor::query()
            ->where('uuid', $vendorUuid)
            ->first();

        if ($vendor === null) {
            throw (new ModelNotFoundException(
                'Data vendor tidak ditemukan.'
            ))->setModel(Vendor::class, [$vendorUuid]);
        }

        /** @var array{0: Vendor, 1: bool} $result */
        [$updatedVendor, $allApproved] = DB::transaction(function () use (
            $vendor,
            $action,
            $verifier,
            $rejectionReason
        ): array {
            $documents = $this->repository->getByVendorId($vendor->getKey())
                ->filter(fn (DokumenLegalitasVendor $doc): bool => $doc->verification_status === VerificationStatus::Pending);

            if ($documents->isEmpty()) {
                throw ValidationException::withMessages([
                    'verification_status' => 'Tidak ada dokumen legalitas yang menunggu verifikasi.',
                ]);
            }

            $approved = $action === 'approve';
            $now = now();
            $trimmedReason = $approved ? null : trim((string) $rejectionReason);

            foreach ($documents as $document) {
                Gate::forUser($verifier)->authorize('verify', $document);

                $this->repository->update($document, [
                    'verification_status' => $approved
                        ? VerificationStatus::Approved
                        : VerificationStatus::Rejected,
                    'verified_by' => $verifier->id,
                    'verified_at' => $now,
                    'rejection_reason' => $trimmedReason,
                ]);
            }

            $allApproved = $this->syncVendorStatus($vendor);

            return [$vendor->fresh(['legalDocuments']), $allApproved];
        });

        if ($allApproved && filled($updatedVendor->contact_email)) {
            Mail::to($updatedVendor->contact_email)->send(
                new VendorApprovalMail(
                    vendorName: $updatedVendor->company_name,
                    companyName: $updatedVendor->company_name,
                )
            );
        }

        return $updatedVendor;
    }

    /**
     * Derive the vendor status from all of its documents: it stays pending while any document
     * is unprocessed, becomes rejected if any is rejected, and approved only when all are approved.
     *
     * @return bool true when every document is approved (the vendor can be notified)
     */
    private function syncVendorStatus(Vendor $vendor): bool
    {
        $statuses = $this->repository->getByVendorId($vendor->getKey())
            ->map(fn (DokumenLegalitasVendor $document): VerificationStatus => $document->verification_status);

        if ($statuses->contains(VerificationStatus::Pending)) {
            $vendor->verification_status = VerificationStatus::Pending;
        } elseif ($statuses->contains(VerificationStatus::Rejected)) {
            $vendor->verification_status = VerificationStatus::Rejected;
        } else {
            $vendor->verification_status = VerificationStatus::Approved;
        }

        $vendor->save();

        if ($vendor->verification_status === VerificationStatus::Approved && $vendor->is_active) {
            $vendor->users()->whereNull('deleted_at')->update([
                'is_active' => true,
            ]);
        }

        return $vendor->verification_status === VerificationStatus::Approved;
    }
}
