import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { fixture } from '../support/fixtures.js';

test.describe('Verifikasi tagihan 3-Way Matching: invoice tidak sesuai (UC-17)', () => {
    test.use({ storageState: statePath('purchasing') });

    test('[MATCH-01] harga invoice di atas harga PO: ditandai Tidak Sesuai dan sengketa terbuka otomatis', async ({ page }) => {
        const { uuid, po_number: poNumber } = fixture('mismatch-invoice');

        await page.goto(`/verifikasi-tagihan/${uuid}`);
        await page.getByRole('button', { name: /Eksekusi Verifikasi 3-Way Matching/ }).click();
        await expect(page.getByText(/ketidaksesuaian/i).first()).toBeVisible();
        await page.getByRole('button', { name: 'Konfirmasi & Buka Sengketa' }).click();
        await page.waitForLoadState('networkidle');

        await expect(page.getByText(/Tidak Sesuai/i).first()).toBeVisible();

        await page.goto('/log-sengketa');
        await expect(page.getByRole('link', { name: poNumber })).toBeVisible();
    });

    test('[MATCH-02] Vendor tidak dapat membuka halaman verifikasi tagihan', async ({ browser }) => {
        const { uuid } = fixture('mismatch-invoice');
        const context = await browser.newContext({ storageState: statePath('vendor') });
        const response = await context.request.get(`/verifikasi-tagihan/${uuid}`, { maxRedirects: 0 });

        expect(response.status()).toBe(403);
        await context.close();
    });
});
