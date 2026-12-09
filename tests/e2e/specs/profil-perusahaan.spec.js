import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';

test.describe.serial('Ubah profil perusahaan oleh Owner (UC-07, FR-08)', () => {
    test.use({ storageState: statePath('owner') });

    test('[COMP-01] nama perusahaan kosong ditolak dan data tidak berubah', async ({ page }) => {
        await page.goto('/manajemen/perusahaan');
        const original = await page.locator('#company_name').inputValue();

        await page.locator('#company_name').fill('');
        await page.getByRole('button', { name: 'Simpan Perubahan' }).click();

        await expect(page.locator('#company_name')).toHaveAttribute('aria-invalid', 'true');
        await page.reload();
        await expect(page.locator('#company_name')).toHaveValue(original);
    });

    test('[COMP-02] perubahan alamat tersimpan dan bertahan setelah halaman dimuat ulang', async ({ page }) => {
        const address = `Jl. Uji E2E No. ${Date.now() % 1000}, Jakarta`;

        await page.goto('/manajemen/perusahaan');
        await page.locator('#address').fill(address);
        await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
        await page.waitForLoadState('networkidle');

        await page.reload();
        await expect(page.locator('#address')).toHaveValue(address);
    });
});

test.describe('Profil perusahaan: peran selain Owner (UC-07)', () => {
    for (const role of ['manajemen', 'purchasing', 'qc']) {
        test(`[COMP-03-${role}] ${role} tidak dapat membuka maupun mengubah profil perusahaan`, async ({ browser }) => {
            const context = await browser.newContext({ storageState: statePath(role) });

            try {
                const pageResponse = await context.request.get('/manajemen/perusahaan', { maxRedirects: 0 });
                expect(pageResponse.status(), `GET /manajemen/perusahaan sebagai ${role}`).toBe(403);

                const token = decodeURIComponent((await context.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN')?.value ?? '');
                const updateResponse = await context.request.put('/manajemen/perusahaan', {
                    headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
                    data: { company_name: 'Diubah Tanpa Hak', tax_number: '', address: 'x' },
                    maxRedirects: 0,
                });
                expect(updateResponse.status(), `PUT /manajemen/perusahaan sebagai ${role}`).toBe(403);
            } finally {
                await context.close();
            }
        });
    }
});
