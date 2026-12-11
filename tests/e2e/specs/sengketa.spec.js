import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { fixture } from '../support/fixtures.js';

let disputeUuid;

async function openFirstDispute(page) {
    await page.goto(`/log-sengketa/${disputeUuid}`);
    await expect(page.getByText('Detail Sengketa').first()).toBeVisible();
}

test.describe.serial('Penyelesaian sengketa (UC-18)', () => {
    test.beforeAll(() => {
        disputeUuid = fixture('dispute').uuid;
    });

    test.describe('Manajemen', () => {
        test.use({ storageState: statePath('manajemen') });

        test('[SENG-01] catatan tinjauan kosong ditolak validasi', async ({ page }) => {
            await openFirstDispute(page);
            await page.getByRole('button', { name: 'Simpan Catatan' }).click();

            await expect(page.locator('#review_message')).toHaveAttribute('aria-invalid', 'true');
        });

        test('[SENG-02] catatan tinjauan tersimpan dan tampil di riwayat sengketa', async ({ page }) => {
            const note = `Catatan tinjauan E2E ${Date.now().toString(36)}`;

            await openFirstDispute(page);
            await page.locator('#review_message').fill(note);
            await page.getByRole('button', { name: 'Simpan Catatan' }).click();
            await page.getByRole('button', { name: 'Ya, Simpan Catatan' }).click();

            await expect(page.getByText(note).first()).toBeVisible();
        });

        test('[SENG-03] pengajuan penyelesaian tanpa jenis dan alasan ditolak validasi', async ({ page }) => {
            await openFirstDispute(page);
            await page.getByRole('link', { name: /Ajukan Penyelesaian|Ubah Penyelesaian/ }).first().click();
            await page.getByRole('button', { name: 'Kirim ke Vendor' }).click();

            await expect(page).toHaveURL(/\/penyelesaian$/);
            await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
        });

        test('[SENG-04] sengketa tanpa penyelesaian belum menampilkan tombol Tetapkan Selesai', async ({ page }) => {
            await openFirstDispute(page);

            await expect(page.getByRole('button', { name: 'Tetapkan Selesai' })).toHaveCount(0);
        });
    });

    test.describe('Vendor', () => {
        test.use({ storageState: statePath('vendor') });

        test('[SENG-05] Vendor menanggapi sengketa miliknya dan tanggapan tampil di riwayat', async ({ page }) => {
            const reply = `Tanggapan vendor E2E ${Date.now().toString(36)}`;

            await openFirstDispute(page);
            await page.locator('#review_message').fill(reply);
            await page.getByRole('button', { name: 'Kirim Tanggapan' }).click();
            await page.getByRole('button', { name: 'Ya, Kirim Tanggapan' }).click();

            await expect(page.getByText(reply).first()).toBeVisible();
        });
    });
});
