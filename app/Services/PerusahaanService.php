<?php

declare(strict_types=1);

namespace App\Services;

use App\Helpers\LocationHelper;
use App\Models\PerusahaanBuyer;
use App\Models\User;
use App\Models\Vendor;
use App\Repositories\Contracts\PerusahaanBuyerRepositoryInterface;
use App\Repositories\Contracts\VendorRepositoryInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PerusahaanService
{
    private const LOGO_DISK = 'public';

    public function __construct(
        protected readonly PerusahaanBuyerRepositoryInterface $perusahaanBuyerRepository,
        protected readonly VendorRepositoryInterface $vendorRepository,
        protected readonly FileStorageService $fileStorage
    ) {}

    /**
     * Format stored NPWP as pure 15 or 16 digits without dots or hyphens.
     */
    private function formatPureNpwp(?string $taxNumber): ?string
    {
        $trimmed = trim((string) $taxNumber);

        if ($trimmed === '') {
            return null;
        }

        $digits = (string) preg_replace('/\D/', '', $trimmed);

        return $digits !== '' ? $digits : $trimmed;
    }

    /**
     * Retrieve the company profile payload for the authenticated Owner or Vendor.
     *
     * @return array<string, mixed>|null
     */
    public function getPerusahaanForUser(User $user): ?array
    {
        if ($user->isOwner() && $user->tenant_id !== null) {
            /** @var PerusahaanBuyer|null $tenant */
            $tenant = $user->perusahaanBuyer;

            if (! $tenant) {
                return null;
            }

            Gate::forUser($user)->authorize('view', $tenant);

            $tenant->loadMissing(['verifiedByUser', 'legalDocuments']);

            return [
                'tipe' => 'tenant',
                'uuid' => $tenant->uuid,
                'company_name' => $tenant->company_name,
                'tax_number' => $this->formatPureNpwp($tenant->tax_number),
                'phone' => $tenant->phone,
                'address' => $tenant->address,
                'city' => $tenant->city ?: LocationHelper::extractCity($tenant->address),
                'province' => $tenant->province ?: LocationHelper::extractProvince($tenant->address),
                'postal_code' => $tenant->postal_code ?: LocationHelper::extractPostalCode($tenant->address),
                'full_address' => $tenant->fullAddress(),
                'logo_url' => $this->logoUrl($tenant->logo_path),
                'verification_status' => $tenant->verification_status?->value ?? (string) $tenant->verification_status,
                'verification_note' => $tenant->verification_note,
                'has_legal_document' => filled($tenant->legal_document_path) || ($tenant->relationLoaded('legalDocuments') && $tenant->legalDocuments->isNotEmpty()),
                'legal_document_url' => filled($tenant->legal_document_path)
                    ? route('manajemen.perusahaan.dokumen.download', $tenant->uuid)
                    : null,
                'verified_at' => $tenant->verified_at?->toISOString(),
                'verified_by' => $tenant->verifiedByUser?->isSuperadmin()
                    ? 'Superadmin'
                    : $tenant->verifiedByUser?->name,
                'created_at' => $tenant->created_at?->toISOString(),
                'documents' => $tenant->legalDocuments->map(fn ($doc) => [
                    'uuid' => $doc->uuid,
                    'document_type' => $doc->document_type,
                    'document_number' => $doc->document_type === 'npwp'
                        ? $this->formatPureNpwp($doc->document_number)
                        : $doc->document_number,
                    'verification_status' => $doc->verification_status?->value ?? (string) $doc->verification_status,
                    'file_url' => filled($doc->file_path) ? route('manajemen.perusahaan.dokumen.download', $doc->uuid) : null,
                ])->all(),
            ];
        }

        if ($user->isVendor() && $user->vendor_id !== null) {
            /** @var Vendor|null $vendor */
            $vendor = $user->vendor;

            if (! $vendor) {
                return null;
            }

            Gate::forUser($user)->authorize('view', $vendor);

            $vendor->loadMissing(['legalDocuments', 'commodityCategories']);

            $categoryNames = $vendor->commodityCategories
                ->pluck('name')
                ->filter()
                ->values()
                ->all();

            return [
                'tipe' => 'vendor',
                'uuid' => $vendor->uuid,
                'company_name' => $vendor->company_name,
                'business_entity' => $vendor->business_entity ? strtolower((string) $vendor->business_entity) : null,
                'is_pkp' => (bool) $vendor->is_pkp,
                'slug' => $vendor->slug,
                'tax_number' => $this->formatPureNpwp($vendor->tax_number),
                'contact_email' => $vendor->contact_email,
                'phone' => $vendor->phone,
                'address' => $vendor->address,
                'city' => $vendor->city ?: LocationHelper::extractCity($vendor->address),
                'province' => $vendor->province ?: LocationHelper::extractProvince($vendor->address),
                'postal_code' => $vendor->postal_code ?: LocationHelper::extractPostalCode($vendor->address),
                'full_address' => $vendor->fullAddress(),
                'logo_url' => $this->logoUrl($vendor->logo_path),
                'commodity_categories' => $categoryNames,
                'kategori_komoditas' => $categoryNames !== []
                    ? implode(', ', $categoryNames)
                    : $vendor->kategori_komoditas,
                'verification_status' => $vendor->verification_status?->value ?? (string) $vendor->verification_status,
                'is_active' => (bool) $vendor->is_active,
                'created_at' => $vendor->created_at?->toISOString(),
                'documents' => $vendor->legalDocuments->map(fn ($doc) => [
                    'uuid' => $doc->uuid,
                    'document_type' => $doc->document_type,
                    'document_number' => $doc->document_type === 'npwp'
                        ? $this->formatPureNpwp($doc->document_number)
                        : $doc->document_number,
                    'verification_status' => $doc->verification_status?->value ?? (string) $doc->verification_status,
                    'file_url' => filled($doc->file_path) ? route('manajemen.perusahaan.dokumen.download', $doc->uuid) : null,
                ])->all(),
            ];
        }

        return null;
    }

    /**
     * Update editable company profile attributes for the authenticated Owner or Vendor.
     * Verified legal identifiers (tax_number, business_entity, is_pkp) remain immutable.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     *
     * @throws AuthorizationException
     */
    public function updateForUser(User $user, array $data, ?UploadedFile $logo = null, bool $hapusLogo = false): array
    {
        if ($user->isOwner() && $user->tenant_id !== null) {
            /** @var PerusahaanBuyer|null $tenant */
            $tenant = $user->perusahaanBuyer;

            if (! $tenant) {
                throw new AuthorizationException('Data perusahaan tenant tidak ditemukan.');
            }

            Gate::forUser($user)->authorize('update', $tenant);

            $oldLogoPath = $tenant->logo_path;
            $newLogoPath = $logo !== null
                ? $this->fileStorage->store($logo, 'company-logos/tenants', self::LOGO_DISK, uuidName: true)
                : null;

            $tenantPayload = [
                'company_name' => trim((string) $data['company_name']),
                'phone' => trim((string) $data['phone']),
                'address' => trim((string) $data['address']),
                'city' => trim((string) $data['city']),
                'province' => trim((string) $data['province']),
                'postal_code' => trim((string) $data['postal_code']),
            ];

            if ($newLogoPath !== null) {
                $tenantPayload['logo_path'] = $newLogoPath;
            } elseif ($hapusLogo) {
                $tenantPayload['logo_path'] = null;
            }

            $this->fileStorage->rollbackOnFailure(
                self::LOGO_DISK,
                $newLogoPath,
                fn () => $this->perusahaanBuyerRepository->update($tenant, $tenantPayload)
            );

            if (array_key_exists('logo_path', $tenantPayload) && $oldLogoPath !== $tenantPayload['logo_path']) {
                $this->fileStorage->delete(self::LOGO_DISK, $oldLogoPath);
            }

            return $this->getPerusahaanForUser($user->fresh()) ?? [];
        }

        if ($user->isVendor() && $user->vendor_id !== null) {
            /** @var Vendor|null $vendor */
            $vendor = $user->vendor;

            if (! $vendor) {
                throw new AuthorizationException('Data perusahaan vendor tidak ditemukan.');
            }

            Gate::forUser($user)->authorize('update', $vendor);

            $oldLogoPath = $vendor->logo_path;
            $newLogoPath = $logo !== null
                ? $this->fileStorage->store($logo, 'company-logos/vendors', self::LOGO_DISK, uuidName: true)
                : null;

            $newCompanyName = trim((string) $data['company_name']);

            $updatePayload = [
                'company_name' => $newCompanyName,
                'contact_email' => strtolower(trim((string) $data['contact_email'])),
                'phone' => trim((string) $data['phone']),
                'address' => trim((string) $data['address']),
                'city' => trim((string) $data['city']),
                'province' => trim((string) $data['province']),
                'postal_code' => trim((string) $data['postal_code']),
            ];

            if ($newLogoPath !== null) {
                $updatePayload['logo_path'] = $newLogoPath;
            } elseif ($hapusLogo) {
                $updatePayload['logo_path'] = null;
            }

            if ($vendor->company_name !== $newCompanyName) {
                $baseSlug = Str::slug($newCompanyName);
                $updatePayload['slug'] = $baseSlug.'-'.Str::lower(Str::random(6));
            }

            $this->fileStorage->rollbackOnFailure(
                self::LOGO_DISK,
                $newLogoPath,
                fn () => $this->vendorRepository->update($vendor, $updatePayload)
            );

            if (array_key_exists('logo_path', $updatePayload) && $oldLogoPath !== $updatePayload['logo_path']) {
                $this->fileStorage->delete(self::LOGO_DISK, $oldLogoPath);
            }

            return $this->getPerusahaanForUser($user->fresh()) ?? [];
        }

        throw new AuthorizationException('Akun Anda tidak memiliki izin untuk memperbarui data perusahaan.');
    }

    private function logoUrl(?string $path): ?string
    {
        return filled($path) ? Storage::disk(self::LOGO_DISK)->url($path) : null;
    }

    /**
     * Resolve the private storage path of a legal document owned by the authenticated Owner or Vendor.
     *
     * @throws AuthorizationException
     * @throws ModelNotFoundException
     */
    public function getDownloadableDocumentPathForUser(User $user, string $uuid): string
    {
        if ($user->isOwner() && $user->tenant_id !== null) {
            /** @var PerusahaanBuyer|null $tenant */
            $tenant = $user->perusahaanBuyer;

            if (! $tenant) {
                throw new AuthorizationException('Data perusahaan tenant tidak ditemukan.');
            }

            Gate::forUser($user)->authorize('view', $tenant);

            $doc = $tenant->legalDocuments()->where('uuid', $uuid)->first();
            if ($doc !== null && filled($doc->file_path)) {
                return (string) $doc->file_path;
            }

            if ($uuid === $tenant->uuid && filled($tenant->legal_document_path)) {
                return (string) $tenant->legal_document_path;
            }

            throw new ModelNotFoundException('Dokumen legalitas perusahaan tidak ditemukan.');
        }

        if ($user->isVendor() && $user->vendor_id !== null) {
            /** @var Vendor|null $vendor */
            $vendor = $user->vendor;

            if (! $vendor) {
                throw new AuthorizationException('Data perusahaan vendor tidak ditemukan.');
            }

            Gate::forUser($user)->authorize('view', $vendor);

            $doc = $vendor->legalDocuments()->where('uuid', $uuid)->first();
            if ($doc !== null && filled($doc->file_path)) {
                return (string) $doc->file_path;
            }

            throw new ModelNotFoundException('Dokumen legalitas vendor tidak ditemukan.');
        }

        throw new AuthorizationException('Anda tidak memiliki akses ke dokumen legalitas perusahaan.');
    }
}
