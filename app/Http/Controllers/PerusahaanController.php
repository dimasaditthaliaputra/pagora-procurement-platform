<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Helpers\LocationHelper;
use App\Helpers\ResponseHelper;
use App\Http\Requests\Perusahaan\IndexPerusahaanRequest;
use App\Http\Requests\Perusahaan\UpdatePerusahaanRequest;
use App\Models\User;
use App\Services\PerusahaanService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class PerusahaanController extends Controller
{
    public function __construct(
        protected readonly PerusahaanService $service
    ) {}

    /**
     * Display the company profile for the authenticated Owner or Vendor.
     */
    public function index(IndexPerusahaanRequest $request): Response|JsonResponse|RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        try {
            $payload = $this->service->getPerusahaanForUser($user);

            if ($request->expectsJson()) {
                return ResponseHelper::success('Profil perusahaan berhasil dimuat.', $payload);
            }

            return Inertia::render('Manajemen/Perusahaan/Index', [
                'perusahaan' => $payload,
                'province_options' => LocationHelper::getOfficialProvinces(),
            ]);
        } catch (AuthorizationException $e) {
            return ResponseHelper::forbidden($e->getMessage(), null, $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Gagal memuat profil perusahaan.', $e);
        }
    }

    /**
     * Update the company profile.
     */
    public function update(UpdatePerusahaanRequest $request): JsonResponse|RedirectResponse
    {
        /** @var User|null $user */
        $user = $request->user();

        if (! $user instanceof User) {
            return ResponseHelper::forbidden('Sesi pengguna tidak valid.', null, $request);
        }

        try {
            $updated = $this->service->updateForUser(
                $user,
                $request->safe()->except(['logo', 'hapus_logo']),
                $request->file('logo'),
                $request->boolean('hapus_logo')
            );

            return ResponseHelper::success(
                'Data profil perusahaan berhasil diperbarui.',
                $updated,
                route('manajemen.perusahaan.index')
            );
        } catch (AuthorizationException $e) {
            return ResponseHelper::forbidden($e->getMessage(), null, $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Gagal memperbarui data perusahaan.', $e);
        }
    }

    /**
     * Download a legal document belonging to the authenticated Owner's tenant or Vendor's company.
     */
    public function downloadDocument(Request $request, string $uuid): StreamedResponse|JsonResponse|RedirectResponse
    {
        /** @var User|null $user */
        $user = $request->user();

        if (! $user instanceof User) {
            return ResponseHelper::forbidden('Sesi pengguna tidak valid.', null, $request);
        }

        try {
            $path = $this->service->getDownloadableDocumentPathForUser($user, $uuid);

            /** @var FilesystemAdapter $disk */
            $disk = Storage::disk('local');

            if ($path === '' || ! $disk->exists($path)) {
                return ResponseHelper::notFound('File dokumen legalitas tidak ditemukan.');
            }

            return $disk->download($path, basename($path));
        } catch (AuthorizationException $e) {
            return ResponseHelper::forbidden($e->getMessage(), null, $request);
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Dokumen legalitas tidak ditemukan.');
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Gagal mengunduh berkas dokumen legalitas.', $e);
        }
    }
}
