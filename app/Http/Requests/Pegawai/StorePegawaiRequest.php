<?php

declare(strict_types=1);

namespace App\Http\Requests\Pegawai;

use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePegawaiRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', User::class) ?? false;
    }

    /**
     * Default role to superadmin when a Superadmin submits without a role field.
     */
    protected function prepareForValidation(): void
    {
        if ($this->user()?->isSuperadmin() && ! array_key_exists('role', $this->all())) {
            $this->merge(['role' => 'superadmin']);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:3', 'max:150'],
            'email' => [
                'required',
                'string',
                'email',
                'max:150',
                Rule::unique('users', 'email')->whereNull('deleted_at'),
            ],
            // Role authorization (which roles are allowed per creator) is enforced in PegawaiService::create()
            'role' => ['required', 'string', 'in:superadmin,owner,manajemen,purchasing,qc_gudang,vendor'],
            'tenant_uuid' => ['nullable', 'uuid', 'exists:tenants,uuid'],
            'vendor_uuid' => ['nullable', 'uuid', 'exists:vendors,uuid'],
        ];
    }

    /**
     * Custom validation messages in Indonesian.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama lengkap pegawai wajib diisi.',
            'name.min' => 'Nama lengkap minimal 3 karakter.',
            'name.max' => 'Nama lengkap maksimal 150 karakter.',
            'email.required' => 'Email pegawai wajib diisi.',
            'email.email' => 'Format email pegawai tidak valid.',
            'email.max' => 'Email maksimal 150 karakter.',
            'email.unique' => 'Email sudah terdaftar dalam sistem.',
            'role.required' => 'Role pengguna wajib dipilih.',
            'role.in' => 'Role yang dipilih tidak valid.',
            'tenant_uuid.uuid' => 'Format perusahaan buyer tidak valid.',
            'tenant_uuid.exists' => 'Perusahaan buyer yang dipilih tidak ditemukan.',
            'vendor_uuid.uuid' => 'Format perusahaan vendor tidak valid.',
            'vendor_uuid.exists' => 'Perusahaan vendor yang dipilih tidak ditemukan.',
        ];
    }
}
