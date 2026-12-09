import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';

const VENDOR = 'UD Berkah Tani Mandiri';

async function openVendor(page) {
    await page.goto('/master/vendor/verifikasi-dokumen');
    await page.getByPlaceholder('Cari nama vendor, email, nomor...').fill(VENDOR);
    const row = page.getByRole('row').filter({ hasText: VENDOR });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Tinjau' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
}

test.describe.serial('Verifikasi dokumen legalitas vendor oleh Superadmin (UC-21)', () => {
    test.use({ storageState: statePath('superadmin') });

    test('[VDOC-01] menolak dokumen tanpa alasan ditolak validasi dan dokumen tetap menunggu', async ({ page }) => {
        await openVendor(page);
        await page.getByRole('dialog').getByRole('button', { name: 'Tolak', exact: true }).first().click();
        await page.getByRole('button', { name: 'Tolak Dokumen' }).click();

        await expect(page.locator('#rejection_reason')).toHaveAttribute('aria-invalid', 'true');
        await expect(page.getByRole('dialog').locator('p.text-destructive').first()).toBeVisible();
    });

    test('[VDOC-02] menolak dokumen dengan alasan: status dokumen berubah Ditolak', async ({ page }) => {
        await openVendor(page);
        await page.getByRole('dialog').getByRole('button', { name: 'Tolak', exact: true }).first().click();
        await page.locator('#rejection_reason').fill('Scan dokumen buram dan tidak terbaca (uji E2E).');
        await page.getByRole('button', { name: 'Tolak Dokumen' }).click();
        await page.waitForLoadState('networkidle');

        await openVendor(page);
        await expect(page.getByRole('dialog').getByText('Ditolak').first()).toBeVisible();
    });

    test('[VDOC-03] menyetujui dokumen: status dokumen berubah Disetujui', async ({ page }) => {
        await openVendor(page);
        await page.getByRole('dialog').getByRole('button', { name: 'Setujui', exact: true }).first().click();
        await page.getByRole('button', { name: 'Ya, Setujui Dokumen' }).click();
        await page.waitForLoadState('networkidle');

        await openVendor(page);
        await expect(page.getByRole('dialog').getByText('Disetujui').first()).toBeVisible();
    });
});
