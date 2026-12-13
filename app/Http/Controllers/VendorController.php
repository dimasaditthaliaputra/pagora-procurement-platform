<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\VerificationStatus;
use App\Helpers\ResponseHelper;
use App\Http\Requests\Vendor\BlokirVendorRequest;
use App\Http\Requests\Vendor\BukaBlokirVendorRequest;
use App\Http\Requests\Vendor\IndexVendorRequest;
use App\Http\Requests\Vendor\UndangVendorRequest;
use App\Http\Resources\VendorResource;
use App\Models\User;
use App\Models\Vendor;
use App\Services\VendorRegistrationService;
use App\Services\VendorService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class VendorController extends Controller
{
    public function __construct(
        protected readonly VendorService $vendorService
    ) {}

    /**
     * Display a paginated listing of vendors.
     */
    public function index(IndexVendorRequest $request): Response|JsonResponse|RedirectResponse
    {
        try {
            /** @var User|null $user */
            $user = $request->user();
            $filters = $request->validated();
            $perPage = (int) ($filters['per_page'] ?? 10);
            $isTenant = ! ($user?->isSuperadmin() ?? false);

            if ($user?->tenant_id !== null) {
                $filters['tenant_id'] = $user->tenant_id;
            }

            if ($isTenant) {
                // Tenants may only inspect active, platform-verified vendors.
                $filters['is_active'] = true;
                $filters['verification_status'] = VerificationStatus::Approved->value;
            }

            $vendors = $this->vendorService->paginate($filters, $perPage);

            if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                return ResponseHelper::success(
                    'Daftar vendor berhasil diambil.',
                    VendorResource::collection($vendors)
                );
            }

            return Inertia::render('Master/Vendor/Index', [
                'vendors' => VendorResource::collection($vendors),
                'partner_stats' => $this->vendorService->getTenantPartnerStats($user?->tenant_id),
                'province_options' => $this->vendorService->getAvailableProvinces(),
                'filters' => [
                    'search' => $filters['search'] ?? '',
                    'lokasi' => $filters['lokasi'] ?? 'all',
                    'category' => $filters['category'] ?? 'all',
                    'partnership_status' => $filters['partnership_status'] ?? 'all',
                    'is_active' => $filters['is_active'] ?? 'all',
                    'verification_status' => $filters['verification_status'] ?? 'all',
                    'sort' => $filters['sort'] ?? 'created_at',
                    'direction' => $filters['direction'] ?? 'desc',
                    'per_page' => $perPage,
                ],
                'can_manage' => $user?->can('invite', Vendor::class) ?? false,
                'is_tenant' => $isTenant,
                'kategori_options' => VendorRegistrationService::KATEGORI_OPTIONS,
            ]);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Gagal memuat daftar vendor.', $e);
        }
    }

    /**
     * Invite a new vendor partner via email.
     */
    public function undang(UndangVendorRequest $request): JsonResponse|RedirectResponse
    {
        try {
            /** @var User $actor */
            $actor = $request->user();

            $invitation = $this->vendorService->undang(
                $request->validated(),
                $actor
            );

            return ResponseHelper::success(
                "Undangan kemitraan berhasil dikirim ke {$invitation->email}.",
                redirectTo: route('master.vendor.index')
            );
        } catch (ValidationException $e) {
            return ResponseHelper::validationError($e->errors(), 'Gagal mengirim undangan vendor.');
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Terjadi kesalahan saat memproses undangan vendor.', $e);
        }
    }

    /**
     * Block a vendor with a specified reason.
     */
    public function blokir(BlokirVendorRequest $request, string $uuid): JsonResponse|RedirectResponse
    {
        try {
            /** @var User $actor */
            $actor = $request->user();

            $vendor = $this->vendorService->blokir(
                $uuid,
                $request->string('block_reason')->toString(),
                $actor
            );

            return ResponseHelper::success(
                "Vendor {$vendor->company_name} berhasil diblokir.",
                new VendorResource($vendor)
            );
        } catch (AuthorizationException) {
            return ResponseHelper::forbidden('Anda tidak memiliki akses untuk memblokir vendor.');
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Data vendor tidak ditemukan.');
        } catch (ValidationException $e) {
            return ResponseHelper::validationError($e->errors(), 'Gagal memblokir vendor.');
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Terjadi kesalahan saat memproses pemblokiran vendor.', $e);
        }
    }

    /**
     * Unblock a vendor and restore active status.
     */
    public function bukaBlokir(BukaBlokirVendorRequest $request, string $uuid): JsonResponse|RedirectResponse
    {
        /** @var User $actor */
        $actor = $request->user();

        try {
            $vendor = $this->vendorService->bukaBlokir($uuid, $actor);

            return ResponseHelper::success(
                "Blokir vendor {$vendor->company_name} berhasil dibuka. Status akun kembali aktif.",
                new VendorResource($vendor)
            );
        } catch (AuthorizationException) {
            return ResponseHelper::forbidden('Anda tidak memiliki akses untuk membuka blokir vendor.');
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Data vendor tidak ditemukan.');
        } catch (ValidationException $e) {
            return ResponseHelper::validationError($e->errors(), 'Gagal membuka blokir vendor.');
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Terjadi kesalahan saat membuka blokir vendor.', $e);
        }
    }

    /**
     * Download a legal document belonging to an active and verified vendor.
     */
    public function downloadDocument(Request $request, string $uuid): StreamedResponse|JsonResponse|RedirectResponse
    {
        /** @var User|null $user */
        $user = $request->user();

        if (! $user instanceof User) {
            return ResponseHelper::forbidden('Sesi pengguna tidak valid.', null, $request);
        }

        try {
            $path = $this->vendorService->getDownloadableDocumentPath($uuid, $user);

            /** @var FilesystemAdapter $disk */
            $disk = Storage::disk('local');

            if ($path === '' || ! $disk->exists($path)) {
                return ResponseHelper::notFound('File dokumen legalitas tidak ditemukan.', null, $request);
            }

            return $disk->download($path, basename($path));
        } catch (AuthorizationException $e) {
            return ResponseHelper::forbidden($e->getMessage(), null, $request);
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Dokumen legalitas tidak ditemukan.', null, $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Gagal mengunduh dokumen legalitas.', $e, $request);
        }
    }

    /**
     * Send a partnership invitation to an active and verified vendor from the Tenant partner list.
     */
    public function invitePartnership(Request $request, string $uuid): JsonResponse|RedirectResponse
    {
        /** @var User|null $user */
        $user = $request->user();

        if (! $user instanceof User) {
            return ResponseHelper::forbidden('Sesi pengguna tidak valid.', null, $request);
        }

        $validated = $request->validate([
            'message' => ['nullable', 'string', 'max:600'],
        ], [
            'message.max' => 'Pesan undangan maksimal 600 karakter.',
        ]);

        try {
            $this->vendorService->invitePartnership(
                $uuid,
                $user,
                $validated['message'] ?? null
            );

            return ResponseHelper::success(
                'Undangan kerja sama berhasil dikirim ke vendor.',
                null,
                route('master.vendor.index'),
                $request
            );
        } catch (AuthorizationException $e) {
            return ResponseHelper::forbidden($e->getMessage(), null, $request);
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Data vendor tidak ditemukan.', null, $request);
        } catch (ValidationException $e) {
            return ResponseHelper::validationError($e->errors(), 'Gagal mengirim undangan kerja sama.', $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Terjadi kesalahan saat mengirim undangan kerja sama.', $e, $request);
        }
    }

    /**
     * Respond (accept or reject) to an incoming partnership request from a vendor.
     */
    public function respondPartnership(Request $request, string $uuid): JsonResponse|RedirectResponse
    {
        /** @var User|null $user */
        $user = $request->user();

        if (! $user instanceof User) {
            return ResponseHelper::forbidden('Sesi pengguna tidak valid.', null, $request);
        }

        $validated = $request->validate([
            'action' => ['required', 'in:accept,reject'],
            'rejection_reason' => ['nullable', 'string', 'max:1000', 'required_if:action,reject'],
        ], [
            'action.required' => 'Keputusan kemitraan wajib dipilih.',
            'action.in' => 'Keputusan kemitraan tidak valid.',
            'rejection_reason.required_if' => 'Alasan penolakan kemitraan wajib diisi.',
            'rejection_reason.max' => 'Alasan penolakan maksimal 1000 karakter.',
        ]);

        try {
            $this->vendorService->respondPartnership(
                $uuid,
                $user,
                (string) $validated['action'],
                $validated['rejection_reason'] ?? null
            );

            $message = $validated['action'] === 'accept'
                ? 'Kemitraan dengan vendor berhasil disetujui.'
                : 'Pengajuan kemitraan vendor telah ditolak.';

            return ResponseHelper::success($message, null, route('master.vendor.index'), $request);
        } catch (AuthorizationException $e) {
            return ResponseHelper::forbidden($e->getMessage(), null, $request);
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Data vendor tidak ditemukan.', null, $request);
        } catch (ValidationException $e) {
            return ResponseHelper::validationError($e->errors(), 'Gagal memproses respons kemitraan.', $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Terjadi kesalahan saat memproses respons kemitraan.', $e, $request);
        }
    }

    /**
     * End an active partnership when no active transactions or open disputes exist.
     */
    public function endPartnership(Request $request, string $uuid): JsonResponse|RedirectResponse
    {
        /** @var User|null $user */
        $user = $request->user();

        if (! $user instanceof User) {
            return ResponseHelper::forbidden('Sesi pengguna tidak valid.', null, $request);
        }

        try {
            $this->vendorService->endPartnership($uuid, $user);

            return ResponseHelper::success(
                'Kemitraan dengan vendor berhasil diakhiri.',
                null,
                route('master.vendor.index'),
                $request
            );
        } catch (AuthorizationException $e) {
            return ResponseHelper::forbidden($e->getMessage(), null, $request);
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Data vendor tidak ditemukan.', null, $request);
        } catch (ValidationException $e) {
            return ResponseHelper::validationError($e->errors(), 'Gagal mengakhiri kemitraan.', $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Terjadi kesalahan saat mengakhiri kemitraan.', $e, $request);
        }
    }
}
