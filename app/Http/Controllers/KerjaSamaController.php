<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Helpers\ResponseHelper;
use App\Http\Requests\KerjaSama\IndexCalonMitraRequest;
use App\Http\Resources\CalonMitraResource;
use App\Models\KerjaSama;
use App\Models\User;
use App\Services\CalonMitraService;
use App\Services\VendorInvitationService;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class KerjaSamaController extends Controller
{
    public function __construct(
        private readonly CalonMitraService $service
    ) {}

    /**
     * Display the list of verified buyer companies and partnership states for the authenticated Vendor.
     */
    public function calonMitraIndex(IndexCalonMitraRequest $request): Response|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        try {
            $filters = $request->validated();
            $perPage = (int) ($filters['per_page'] ?? 10);
            $vendorId = (int) $user->vendor_id;

            $tenants = $this->service->paginate(
                $vendorId,
                $filters,
                $perPage
            );

            return Inertia::render('KerjaSama/CalonMitra/Index', [
                'tenants' => CalonMitraResource::collection($tenants),
                'partner_stats' => $this->service->getStats($vendorId),
                'province_options' => $this->service->getAvailableProvinces(),
                'filters' => [
                    'search' => $filters['search'] ?? '',
                    'lokasi' => $filters['lokasi'] ?? 'all',
                    'partnership_status' => $filters['partnership_status'] ?? 'all',
                    'sort' => $filters['sort'] ?? 'company_name',
                    'direction' => $filters['direction'] ?? 'asc',
                    'per_page' => $perPage,
                ],
            ]);
        } catch (Throwable $e) {
            return ResponseHelper::serverError(
                'Gagal memuat daftar calon mitra.',
                $e
            );
        }
    }

    /**
     * Display the detail of an eligible Buyer company.
     */
    public function calonMitraShow(string $uuid): Response|JsonResponse
    {
        try {
            $buyer = $this->service->findEligibleBuyer($uuid);

            if (! $buyer) {
                abort(404);
            }

            return Inertia::render('KerjaSama/CalonMitra/Show', [
                'buyer' => [
                    'uuid' => $buyer->uuid,
                    'company_name' => $buyer->company_name,
                    'address' => $buyer->address,
                    'verification_status' => $buyer->verification_status->value,
                    'is_active' => $buyer->is_active,
                    'verified_at' => $buyer->verified_at,
                ],
            ]);
        } catch (Throwable $e) {
            if ($e instanceof HttpException) {
                throw $e;
            }

            return ResponseHelper::serverError(
                'Gagal memuat detail calon mitra.',
                $e
            );
        }
    }

    /**
     * Submit a partnership request from the authenticated Vendor.
     */
    public function ajukanKerjaSama(Request $request, string $uuid): RedirectResponse|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user->isVendor() || ! $user->vendor_id) {
            abort(403, 'Hanya Vendor yang dapat mengajukan kerja sama.');
        }

        $validated = $request->validate([
            'message' => ['nullable', 'string', 'max:1000'],
        ], [
            'message.max' => 'Pesan pengantar maksimal 1000 karakter.',
        ]);

        try {
            $this->service->submitPartnership(
                (int) $user->vendor_id,
                $uuid,
                $validated['message'] ?? null
            );

            return redirect()
                ->route('kerja-sama.calon-mitra.index')
                ->with('success', 'Pengajuan kerja sama berhasil dikirim.');
        } catch (ValidationException $e) {
            throw $e;
        } catch (Throwable $e) {
            return ResponseHelper::serverError(
                'Gagal mengajukan kerja sama.',
                $e
            );
        }
    }

    /**
     * Respond to an incoming partnership invitation from a Buyer company via Calon Mitra modal.
     */
    public function tanggapiUndangan(Request $request, string $uuid): RedirectResponse|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user->isVendor() || ! $user->vendor_id) {
            abort(403, 'Hanya Vendor yang dapat menanggapi undangan kerja sama.');
        }

        $validated = $request->validate([
            'action' => ['required', 'in:accept,reject'],
            'rejection_reason' => ['nullable', 'string', 'max:1000', 'required_if:action,reject'],
        ], [
            'action.required' => 'Tindakan wajib dipilih.',
            'action.in' => 'Tindakan tidak valid.',
            'rejection_reason.required_if' => 'Alasan penolakan wajib diisi.',
            'rejection_reason.max' => 'Alasan penolakan maksimal 1000 karakter.',
        ]);

        try {
            $this->service->respondIncomingInvitationByTenantUuid(
                $user,
                $uuid,
                (string) $validated['action'],
                $validated['rejection_reason'] ?? null
            );

            return redirect()
                ->route('kerja-sama.calon-mitra.index')
                ->with('success', $validated['action'] === 'accept'
                    ? 'Undangan kemitraan berhasil diterima.'
                    : 'Undangan kemitraan telah ditolak.');
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Undangan kerja sama tidak ditemukan.', null, $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Gagal memproses respons undangan.', $e, $request);
        }
    }

    /**
     * Cancel an outgoing pending partnership request submitted by the Vendor.
     */
    public function batalkanPengajuan(Request $request, string $uuid): RedirectResponse|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user->isVendor() || ! $user->vendor_id) {
            abort(403, 'Hanya Vendor yang dapat membatalkan pengajuan kerja sama.');
        }

        try {
            $this->service->cancelOutgoingRequest($user, $uuid);

            return redirect()
                ->route('kerja-sama.calon-mitra.index')
                ->with('success', 'Pengajuan kerja sama berhasil dibatalkan.');
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Pengajuan kerja sama tidak ditemukan.', null, $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Gagal membatalkan pengajuan kerja sama.', $e, $request);
        }
    }

    /**
     * End an active partnership from the Vendor side when no active transactions remain.
     */
    public function akhiriKerjaSama(Request $request, string $uuid): RedirectResponse|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user->isVendor() || ! $user->vendor_id) {
            abort(403, 'Hanya Vendor yang dapat mengakhiri kemitraan.');
        }

        try {
            $this->service->endPartnership($user, $uuid);

            return redirect()
                ->route('kerja-sama.calon-mitra.index')
                ->with('success', 'Kemitraan dengan perusahaan telah diakhiri.');
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException) {
            return ResponseHelper::notFound('Kemitraan tidak ditemukan.', null, $request);
        } catch (Throwable $e) {
            return ResponseHelper::serverError('Gagal mengakhiri kemitraan.', $e, $request);
        }
    }

    public function incomingInvitations(
        Request $request,
        VendorInvitationService $service
    ) {
        Gate::authorize('viewAny', KerjaSama::class);

        $vendorId = (int) $request->user()->vendor_id;

        return inertia('KerjaSama/UndanganMasuk/Index', [
            'invitations' => $service->paginateIncoming($vendorId),
        ]);
    }

    public function showInvitation(
        Request $request,
        string $uuid,
        VendorInvitationService $service
    ) {
        $invitation = $service->findIncoming(
            $uuid,
            (int) $request->user()->vendor_id,
            $request->user()
        );

        abort_unless($invitation, 404);

        return inertia('KerjaSama/UndanganMasuk/Show', [
            'invitation' => $invitation,
        ]);
    }

    public function respondInvitation(
        Request $request,
        string $uuid,
        VendorInvitationService $service
    ) {
        $validated = $request->validate([
            'action' => ['required', 'in:accept,reject'],
            'rejection_reason' => [
                'nullable',
                'string',
                'max:1000',
                'required_if:action,reject',
            ],
        ], [
            'action.required' => 'Tindakan wajib dipilih.',
            'action.in' => 'Tindakan tidak valid.',
            'rejection_reason.required_if' => 'Alasan penolakan wajib diisi.',
            'rejection_reason.max' => 'Alasan penolakan maksimal 1000 karakter.',
        ]);

        $service->respond(
            $request->user(),
            $uuid,
            $validated['action'],
            $validated['rejection_reason'] ?? null
        );

        return redirect()
            ->route('kerja-sama.undangan-masuk.index')
            ->with('success', $validated['action'] === 'accept'
                ? 'Undangan kerja sama berhasil diterima.'
                : 'Undangan kerja sama berhasil ditolak.');
    }
}
