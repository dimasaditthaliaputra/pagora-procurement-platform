<?php

declare(strict_types=1);

namespace App\Http\Requests\PurchaseOrder;

use App\Models\PurchaseOrder;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexPurchaseOrderRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('viewAny', PurchaseOrder::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'string', 'max:50'],
            'vendor_uuid' => [
                'nullable',
                'string',
                Rule::when(
                    fn (): bool => filled($this->input('vendor_uuid')) && $this->input('vendor_uuid') !== 'all',
                    ['uuid']
                ),
            ],
            'periode' => ['nullable', 'string', 'in:all,this_month,last_30_days'],
            'anggaran' => ['nullable', 'string', 'in:all,sesuai_pagu,melebihi_pagu'],
            'sort' => ['nullable', 'string', 'in:nomor_po,tanggal_po,status,created_at'],
            'direction' => ['nullable', 'string', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
