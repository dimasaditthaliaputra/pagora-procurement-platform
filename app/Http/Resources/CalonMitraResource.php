<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\StatusKerjaSama;
use App\Helpers\LocationHelper;
use App\Models\PerusahaanBuyer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin PerusahaanBuyer
 */
class CalonMitraResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $owner = $this->relationLoaded('users') ? $this->users->first() : null;
        $partnership = $this->relationLoaded('kerjaSama') ? $this->kerjaSama->first() : null;
        $isAgreed = $partnership && $partnership->status === StatusKerjaSama::Agreed;

        $pureTaxNumber = null;
        if ($isAgreed && filled($this->tax_number)) {
            $digits = (string) preg_replace('/\D/', '', (string) $this->tax_number);
            $pureTaxNumber = $digits !== '' ? $digits : $this->tax_number;
        }

        return [
            'uuid' => $this->uuid,
            'company_name' => $this->company_name,
            'city' => $this->city ?: LocationHelper::extractCity($this->address),
            'province' => $this->province ?: LocationHelper::extractProvince($this->address),
            'postal_code' => $isAgreed ? ($this->postal_code ?: LocationHelper::extractPostalCode($this->address)) : null,
            'contact_email' => $owner?->email,
            'phone' => $this->phone,
            // Only expose tax_number & full shipping address after partnership is agreed.
            'tax_number' => $pureTaxNumber,
            'address' => $isAgreed ? LocationHelper::formatFullAddress($this->address, $this->city, $this->province, $this->postal_code) : null,
            'verification_status' => $this->verification_status->value,
            'is_active' => (bool) $this->is_active,
            'verified_at' => $this->verified_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'joined_at' => ($this->verified_at ?? $this->created_at)?->toISOString(),
            'partnership' => $partnership ? [
                'uuid' => $partnership->uuid,
                'status' => $partnership->status->value,
                'status_label' => $partnership->status->label(),
                'requested_by' => $partnership->requested_by,
                'message' => $partnership->message,
                'rejection_reason' => $partnership->rejection_reason,
                'block_reason' => $partnership->block_reason,
                'created_at' => $partnership->created_at?->toISOString(),
            ] : null,
        ];
    }
}
