<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Helpers\LocationHelper;
use App\Helpers\ResponseHelper;
use App\Http\Requests\Auth\SendVendorOtpRequest;
use App\Http\Requests\Auth\StoreVendorRegistrationRequest;
use App\Http\Requests\Auth\VerifyVendorOtpRequest;
use App\Services\PengaturanService;
use App\Services\VendorRegistrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class VendorRegistrationController extends Controller
{
    public function __construct(
        private readonly VendorRegistrationService $service
    ) {}

    /**
     * Tampilkan formulir pendaftaran calon vendor mitra.
     */
    public function create(Request $request, PengaturanService $pengaturanService): Response
    {
        $commodityCategories = $this->service->getActiveCommodityCategories();
        $invitation = null;
        $invitationError = null;
        $token = $request->query('invitation');

        if (is_string($token) && $token !== '') {
            $undangan = $this->service->findValidInvitationByToken($token);

            if ($undangan !== null) {
                $matchedCategoryUuid = null;
                if (filled($undangan->kategori_komoditas)) {
                    $matchedCategory = collect($commodityCategories)
                        ->firstWhere('name', $undangan->kategori_komoditas);
                    $matchedCategoryUuid = $matchedCategory['uuid'] ?? null;
                }

                $invitation = [
                    'token' => $undangan->token,
                    'company_name' => $undangan->company_name,
                    'contact_email' => $undangan->email,
                    'kategori_komoditas' => $undangan->kategori_komoditas,
                    'commodity_category_uuid' => $matchedCategoryUuid,
                ];
            } else {
                $invitationError = 'Tautan undangan pendaftaran vendor tidak valid atau sudah kedaluwarsa.';
            }
        }

        return Inertia::render('Auth/RegisterVendor', [
            'commodity_categories' => $commodityCategories,
            'kategori_options' => VendorRegistrationService::KATEGORI_OPTIONS,
            'province_options' => LocationHelper::getOfficialProvinces(),
            'status' => session('status'),
            'invitation' => $invitation,
            'invitation_error' => $invitationError,
            'google_user' => session('google_user'),
            'acceptance' => $pengaturanService->termsAcceptance(),
        ]);
    }

    /**
     * Kirim kode OTP ke email bisnis untuk memastikan email tersebut asli.
     */
    public function sendOtp(SendVendorOtpRequest $request): JsonResponse
    {
        try {
            $this->service->sendEmailOtp((string) $request->validated('contact_email'));

            return response()->json([
                'success' => true,
                'message' => 'Kode OTP telah dikirim ke email bisnis Anda.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan validasi data.',
                'errors' => $e->errors(),
            ], 422);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal mengirim kode OTP.',
            ], 500);
        }
    }

    /**
     * Verifikasi kode OTP email bisnis calon vendor sebelum lanjut ke langkah berikutnya.
     */
    public function verifyOtp(VerifyVendorOtpRequest $request): JsonResponse
    {
        try {
            $this->service->verifyEmailOtp(
                (string) $request->validated('contact_email'),
                (string) $request->validated('otp')
            );

            return response()->json([
                'success' => true,
                'message' => 'Kode OTP berhasil diverifikasi.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan validasi data.',
                'errors' => $e->errors(),
            ], 422);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal memverifikasi kode OTP.',
            ], 500);
        }
    }

    /**
     * Tampilkan halaman konfirmasi setelah pendaftaran berhasil dikirim.
     */
    public function success(Request $request): Response
    {
        $email = session('registered_email') ?: (string) $request->query('email', '');

        return Inertia::render('Auth/RegisterSuccess', [
            'email' => $email !== '' ? $email : null,
        ]);
    }

    /**
     * Proses penyimpanan registrasi calon vendor mitra baru.
     */
    public function store(StoreVendorRegistrationRequest $request): JsonResponse|RedirectResponse
    {
        try {
            $this->service->register($request->validated());

            $registeredEmail = (string) ($request->validated('contact_email') ?: $request->validated('email') ?: $request->input('contact_email') ?: $request->input('email', ''));
            session()->put('registered_email', $registeredEmail);
            session()->flash('registered_email', $registeredEmail);

            if ($request->expectsJson()) {
                return ResponseHelper::success(
                    'Pendaftaran sukses! Akun dan dokumen legalitas Anda sedang menunggu verifikasi.',
                    redirectTo: route('register.success'),
                    request: $request
                );
            }

            return redirect()->route('register.success')->with('status', 'Pendaftaran sukses! Akun dan dokumen legalitas Anda sedang menunggu verifikasi.');
        } catch (ValidationException $e) {
            return ResponseHelper::validationError($e->errors());
        } catch (Throwable $e) {
            return ResponseHelper::serverError(
                'Terjadi kesalahan saat memproses pendaftaran vendor.',
                $e
            );
        }
    }
}
