<?php

declare(strict_types=1);

namespace App\Http\Requests\Vendor;

use App\Models\User;
use App\Models\Vendor;
use Illuminate\Foundation\Http\FormRequest;

/**
 * @method User|null user($guard = null)
 */
class IndexVendorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('viewAny', Vendor::class) ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'lokasi' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:100'],
            'partnership_status' => ['nullable', 'string', 'in:all,agreed,pending,none,terminated,rejected,cancelled,blocked'],
            'is_active' => ['nullable', 'string', 'in:all,0,1,true,false'],
            'verification_status' => ['nullable', 'string', 'in:all,pending,approved,rejected'],
            'sort' => ['nullable', 'string', 'in:company_name,contact_email,kategori_komoditas,verification_status,is_active,created_at,blocked_at'],
            'direction' => ['nullable', 'string', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'search.max' => 'Pencarian maksimal 100 karakter.',
            'category.max' => 'Kategori maksimal 100 karakter.',
            'partnership_status.in' => 'Status kemitraan tidak valid.',
            'is_active.in' => 'Status aktif tidak valid.',
            'verification_status.in' => 'Status verifikasi tidak valid.',
            'sort.in' => 'Kolom pengurutan tidak valid.',
            'direction.in' => 'Arah pengurutan tidak valid.',
            'per_page.min' => 'Jumlah per halaman minimal 1.',
            'per_page.max' => 'Jumlah per halaman maksimal 100.',
        ];
    }
}
