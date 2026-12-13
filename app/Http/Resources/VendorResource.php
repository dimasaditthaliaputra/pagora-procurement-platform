<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Helpers\LocationHelper;
use App\Models\Vendor;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Vendor
 */
class VendorResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $categoryNames = $this->relationLoaded('commodityCategories') && $this->commodityCategories->isNotEmpty()
            ? $this->commodityCategories->pluck('name')->filter()->values()->all()
            : collect(explode(',', (string) $this->kategori_komoditas))
                ->map(fn (string $item) => trim($item))
                ->filter()
                ->values()
                ->all();

        $pureTaxNumber = null;
        if (filled($this->tax_number)) {
            $digits = (string) preg_replace('/\D/', '', (string) $this->tax_number);
            $pureTaxNumber = $digits !== '' ? $digits : $this->tax_number;
        }

        return [
            'uuid' => $this->uuid,
            'slug' => $this->slug,
            'company_name' => $this->company_name,
            'business_entity' => $this->business_entity ? strtolower((string) $this->business_entity) : null,
            'tax_number' => $pureTaxNumber,
            'is_pkp' => (bool) $this->is_pkp,
            'contact_email' => $this->contact_email,
            'phone' => $this->phone,
            'city' => $this->city ?: LocationHelper::extractCity($this->address),
            'province' => $this->province ?: LocationHelper::extractProvince($this->address),
            'postal_code' => $this->postal_code ?: LocationHelper::extractPostalCode($this->address),
            'address' => LocationHelper::formatFullAddress($this->address, $this->city, $this->province, $this->postal_code),
            'commodity_categories' => $categoryNames,
            'kategori_komoditas' => $categoryNames !== [] ? implode(', ', $categoryNames) : $this->kategori_komoditas,
            'verification_status' => $this->verification_status->value,
            'is_active' => (bool) $this->is_active,
            'block_reason' => $this->block_reason,
            'blocked_at' => $this->blocked_at?->toISOString(),
            'blocked_by_user' => $this->blockedByUser ? [
                'uuid' => $this->blockedByUser->uuid,
                'name' => $this->blockedByUser->name,
                'email' => $this->blockedByUser->email,
            ] : null,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'documents' => $this->whenLoaded('legalDocuments', function () use ($request) {
                $isSuperadmin = $request->user()?->isSuperadmin() ?? false;

                return $this->legalDocuments
                    ->when(! $isSuperadmin, fn ($docs) => $docs->reject(
                        fn ($doc): bool => in_array(strtolower((string) $doc->document_type), ['ktp', 'ktp_penanggung_jawab'], true)
                    ))
                    ->map(function ($doc): array {
                        $docNumber = $doc->document_number;
                        if ($doc->document_type === 'npwp' && filled($docNumber)) {
                            $digits = (string) preg_replace('/\D/', '', (string) $docNumber);
                            $docNumber = $digits !== '' ? $digits : $docNumber;
                        }

                        return [
                            'uuid' => $doc->uuid,
                            'document_type' => $doc->document_type,
                            'document_number' => $docNumber,
                            'verification_status' => $doc->verification_status?->value ?? (string) $doc->verification_status,
                            'file_url' => filled($doc->file_path)
                                ? route('master.vendor.dokumen.download', $doc->uuid)
                                : null,
                        ];
                    })
                    ->values()
                    ->all();
            }),
            'partnership' => $this->relationLoaded('partnerships') && $this->partnerships->isNotEmpty() ? [
                'uuid' => $this->partnerships->first()->uuid,
                'status' => $this->partnerships->first()->status->value,
                'status_label' => $this->partnerships->first()->status->label(),
                'requested_by' => $this->partnerships->first()->requested_by,
                'message' => $this->partnerships->first()->message,
                'rejection_reason' => $this->partnerships->first()->rejection_reason,
                'block_reason' => $this->partnerships->first()->block_reason,
            ] : null,
        ];
    }
}
