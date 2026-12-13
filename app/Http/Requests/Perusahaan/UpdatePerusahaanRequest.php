<?php

declare(strict_types=1);

namespace App\Http\Requests\Perusahaan;

use App\Helpers\LocationHelper;
use App\Helpers\PhoneHelper;
use App\Models\User;
use App\Rules\PhoneNumber;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePerusahaanRequest extends FormRequest
{
    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        if ($this->has('company_name') && $this->input('company_name') !== null) {
            $this->merge([
                'company_name' => trim((string) $this->input('company_name')),
            ]);
        }

        if ($this->has('phone') && $this->input('phone') !== null) {
            $this->merge([
                'phone' => PhoneHelper::normalize((string) $this->input('phone')),
            ]);
        }

        if ($this->has('alamat') && ! $this->filled('address')) {
            $this->merge([
                'address' => $this->input('alamat'),
            ]);
        }

        if ($this->has('address') && $this->input('address') !== null) {
            $this->merge([
                'address' => trim((string) $this->input('address')),
            ]);
        }

        if ($this->has('kota') && ! $this->filled('city')) {
            $this->merge([
                'city' => $this->input('kota'),
            ]);
        }

        if ($this->has('city') && $this->input('city') !== null) {
            $this->merge([
                'city' => trim((string) $this->input('city')),
            ]);
        }

        if ($this->has('provinsi') && ! $this->filled('province')) {
            $this->merge([
                'province' => $this->input('provinsi'),
            ]);
        }

        if ($this->has('province') && $this->input('province') !== null) {
            $this->merge([
                'province' => trim((string) $this->input('province')),
            ]);
        }

        if ($this->has('kode_pos') && ! $this->filled('postal_code')) {
            $this->merge([
                'postal_code' => $this->input('kode_pos'),
            ]);
        }

        if ($this->has('postal_code') && $this->input('postal_code') !== null) {
            $this->merge([
                'postal_code' => trim((string) $this->input('postal_code')),
            ]);
        }

        if ($this->has('contact_email') && $this->input('contact_email') !== null) {
            $this->merge([
                'contact_email' => strtolower(trim((string) $this->input('contact_email'))),
            ]);
        }
    }

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        /** @var User|null $user */
        $user = $this->user();

        if (! $user instanceof User) {
            return false;
        }

        if ($user->isOwner() && $user->tenant_id !== null) {
            return $user->can('update', $user->perusahaanBuyer);
        }

        if ($user->isVendor() && $user->vendor_id !== null) {
            return $user->can('update', $user->vendor);
        }

        return false;
    }

    /**
     * Get the validation rules that apply to the request.
     * Legal verification attributes (tax_number, business_entity, is_pkp) are locked and excluded.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var User $user */
        $user = $this->user();

        $rules = [
            'company_name' => ['required', 'string', 'min:3', 'max:200'],
            'phone' => ['required', 'string', 'max:20', new PhoneNumber],
            'address' => ['required', 'string', 'min:5', 'max:1000'],
            'city' => ['required', 'string', 'min:2', 'max:100'],
            'province' => ['required', 'string', Rule::in(LocationHelper::OFFICIAL_PROVINCES)],
            'postal_code' => ['required', 'digits:5'],
            'logo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'hapus_logo' => ['nullable', 'boolean'],
        ];

        if ($user->isVendor() && $user->vendor_id !== null) {
            $rules['contact_email'] = [
                'required',
                'string',
                'email',
                'max:150',
                Rule::unique('vendors', 'contact_email')
                    ->ignore($user->vendor_id)
                    ->whereNull('deleted_at'),
            ];
        }

        return $rules;
    }

    /**
     * Custom validation messages in Indonesian.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'company_name.required' => 'Nama perusahaan wajib diisi.',
            'company_name.string' => 'Nama perusahaan harus berupa teks.',
            'company_name.min' => 'Nama perusahaan minimal 3 karakter.',
            'company_name.max' => 'Nama perusahaan tidak boleh lebih dari 200 karakter.',
            'phone.required' => 'Nomor telepon perusahaan wajib diisi.',
            'phone.string' => 'Nomor telepon perusahaan harus berupa teks.',
            'phone.max' => 'Nomor telepon perusahaan tidak boleh lebih dari 20 karakter.',
            'address.required' => 'Alamat jalan perusahaan wajib diisi.',
            'address.string' => 'Alamat jalan perusahaan harus berupa teks.',
            'address.min' => 'Alamat jalan perusahaan minimal 5 karakter.',
            'address.max' => 'Alamat jalan perusahaan tidak boleh lebih dari 1000 karakter.',
            'city.required' => 'Kota atau kabupaten wajib diisi.',
            'city.string' => 'Kota atau kabupaten harus berupa teks.',
            'city.min' => 'Kota atau kabupaten minimal 2 karakter.',
            'city.max' => 'Kota atau kabupaten tidak boleh lebih dari 100 karakter.',
            'province.required' => 'Provinsi wajib dipilih.',
            'province.string' => 'Provinsi harus berupa teks.',
            'province.in' => 'Provinsi harus dipilih dari 38 provinsi resmi di Indonesia.',
            'postal_code.required' => 'Kode pos wajib diisi.',
            'postal_code.digits' => 'Kode pos harus terdiri dari 5 digit angka.',
            'logo.file' => 'Berkas logo perusahaan harus berupa file yang valid.',
            'logo.mimes' => 'Format logo perusahaan harus berupa PNG, JPG, JPEG, atau WEBP.',
            'logo.max' => 'Ukuran logo perusahaan maksimal 2 MB.',
            'hapus_logo.boolean' => 'Pilihan penghapusan logo tidak valid.',
            'contact_email.required' => 'Email bisnis perusahaan wajib diisi.',
            'contact_email.email' => 'Format email bisnis perusahaan tidak valid.',
            'contact_email.max' => 'Email bisnis maksimal 150 karakter.',
            'contact_email.unique' => 'Email bisnis ini sudah digunakan oleh vendor lain.',
        ];
    }

    /**
     * Get custom attribute names for validator errors.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'company_name' => 'nama perusahaan',
            'phone' => 'nomor telepon perusahaan',
            'address' => 'alamat jalan perusahaan',
            'city' => 'kota atau kabupaten',
            'province' => 'provinsi',
            'postal_code' => 'kode pos',
            'logo' => 'logo perusahaan',
            'contact_email' => 'email bisnis perusahaan',
        ];
    }
}
