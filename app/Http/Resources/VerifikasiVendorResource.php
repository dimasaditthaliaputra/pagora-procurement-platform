<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Helpers\LocationHelper;
use App\Models\Vendor;
use App\Services\RegistrationSecurityGuardService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One vendor registration together with all of its legal documents (UC-21).
 *
 * @mixin Vendor
 */
class VerifikasiVendorResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $duplicateWarnings = app(RegistrationSecurityGuardService::class)->detectVendorDuplicateDocuments($this->resource);

        return [
            'uuid' => $this->uuid,
            'company_name' => $this->company_name,
            'tax_number' => $this->tax_number,
            'is_pkp' => (bool) $this->is_pkp,
            'contact_email' => $this->contact_email,
            'phone' => $this->phone,
            'city' => $this->city ?: LocationHelper::extractCity($this->address),
            'province' => $this->province ?: LocationHelper::extractProvince($this->address),
            'postal_code' => $this->postal_code ?: LocationHelper::extractPostalCode($this->address),
            'address' => LocationHelper::formatFullAddress($this->address, $this->city, $this->province, $this->postal_code),
            'kategori_komoditas' => $this->kategori_komoditas,
            'verification_status' => $this->verification_status->value,
            'is_active' => (bool) $this->is_active,
            'block_reason' => $this->block_reason,
            'blocked_at' => $this->blocked_at?->toISOString(),
            'blocked_by' => $this->relationLoaded('blockedByUser') && $this->blockedByUser ? [
                'name' => $this->blockedByUser->name,
                'email' => $this->blockedByUser->email,
            ] : null,
            'has_duplicate_documents' => count($duplicateWarnings) > 0,
            'duplicate_warnings' => $duplicateWarnings,
            'created_at' => $this->created_at?->toISOString(),
            'documents' => DokumenLegalitasVendorResource::collection($this->whenLoaded('legalDocuments')),
        ];
    }
}
