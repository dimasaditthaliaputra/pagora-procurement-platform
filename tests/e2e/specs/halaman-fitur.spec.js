import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';

/**
 * Smoke test halaman fitur yang belum disentuh spec lain: tiap halaman dibuka oleh role yang berhak,
 * harus berstatus 200, tanpa error JavaScript, dan menampilkan konten (bukan halaman kosong/error).
 */
const PAGES = [
    ['superadmin', '/master/tenant/verifikasi-dokumen'],
    ['superadmin', '/master/vendor/verifikasi-dokumen'],
    ['superadmin', '/superadmin/verifikasi-dokumen'],
    ['superadmin', '/manajemen/mitra-industri'],
    ['superadmin', '/manajemen/role-akses'],
    ['superadmin', '/pengaturan'],
    ['superadmin', '/pengaturan/profil'],
    ['superadmin', '/pengaturan/integrasi'],
    ['owner', '/manajemen/internal-perusahaan'],
    ['vendor', '/kerja-sama/calon-mitra'],
    ['owner', '/analitik-harga'],
    ['owner', '/invoice'],
    ['owner', '/pengiriman'],
    ['qc', '/inspeksi-qc'],
    ['qc', '/inspeksi-qc/pesanan-in-transit'],
    ['qc', '/inspeksi-qc/laporan-kerusakan'],
    ['vendor', '/invoice'],
    ['vendor', '/pengiriman'],
    ['vendor', '/kerja-sama/undangan-masuk'],
];

test.describe('Smoke halaman fitur', () => {
    for (const [index, [role, path]] of PAGES.entries()) {
        test.describe(`${role} ${path}`, () => {
            test.use({ storageState: statePath(role) });

            test(`[PAGE-${String(index + 1).padStart(2, '0')}] ${role} dapat membuka ${path} tanpa error`, async ({ page }) => {
                const pageErrors = [];
                page.on('pageerror', (error) => pageErrors.push(error.message));

                const response = await page.goto(path);

                expect(response?.status(), `GET ${path} sebagai ${role}`).toBe(200);
                await expect(page.locator('h1').first()).toBeVisible();
                expect(pageErrors).toEqual([]);
            });
        });
    }
});
