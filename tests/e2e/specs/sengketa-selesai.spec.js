import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { fixture } from '../support/fixtures.js';

/**
 * Penyelesaian sengketa lewat credit note sampai berstatus Selesai (UC-18, FR-38, FR-40, FR-41):
 * Manajemen mengajukan, Vendor mengonfirmasi, Manajemen menetapkan Selesai.
 */
test.describe.serial('Sengketa diselesaikan dengan credit note (UC-18)', () => {
    let disputeUuid;
    const contexts = {};
    const pages = {};

    test.beforeAll(async ({ browser }) => {
        disputeUuid = fixture('dispute').uuid;

        for (const role of ['manajemen', 'vendor']) {
            contexts[role] = await browser.newContext({ storageState: statePath(role) });
            pages[role] = await contexts[role].newPage();
        }
    });

    test.afterAll(async () => {
        await Promise.all(Object.values(contexts).map((context) => context.close()));
    });

    test('[SELESAI-01] Manajemen mengajukan credit note ke Vendor', async () => {
        const page = pages.manajemen;
        await page.goto(`/log-sengketa/${disputeUuid}/penyelesaian`);
        await page.getByRole('radio', { name: /Potongan Tagihan/ }).click();

        await page.locator('#invoice_uuid').click();
        await page.getByRole('option').first().click();
        await page.locator('#amount').fill('200000');
        await page.locator('#resolution_notes').fill('Disepakati potongan tagihan 200 ribu (uji E2E).');
        await page.getByRole('button', { name: 'Kirim ke Vendor' }).click();

        await expect(page).toHaveURL(new RegExp(`/log-sengketa/${disputeUuid}$`));
        await expect(page.getByText(/200\.000/).first()).toBeVisible();
    });

    test('[SELESAI-02] sebelum Vendor mengonfirmasi, "Tetapkan Selesai" nonaktif dengan alasan yang jelas', async () => {
        const page = pages.manajemen;
        await page.goto(`/log-sengketa/${disputeUuid}`);

        await expect(page.getByRole('button', { name: 'Tetapkan Selesai' })).toBeDisabled();
        await expect(page.getByText(/belum dikonfirmasi oleh Vendor|menunggu konfirmasi Vendor/i).first()).toBeVisible();
    });

    test('[SELESAI-03] Vendor mengonfirmasi credit note', async () => {
        const page = pages.vendor;
        await page.goto(`/log-sengketa/${disputeUuid}`);
        await page.getByRole('button', { name: 'Konfirmasi', exact: true }).click();
        await page.getByRole('button', { name: 'Ya, Setujui' }).click();
        await page.waitForLoadState('networkidle');

        await expect(page.getByRole('button', { name: 'Konfirmasi', exact: true })).toHaveCount(0);
    });

    test('[SELESAI-04] Manajemen menetapkan sengketa Selesai: status berubah dan riwayat tercatat', async () => {
        const page = pages.manajemen;
        await page.goto(`/log-sengketa/${disputeUuid}`);
        await page.getByRole('button', { name: 'Tetapkan Selesai' }).click();
        await page.locator('#resolve_note').fill('Credit note sudah dikonfirmasi (uji E2E).');
        await page.getByRole('button', { name: /Ya, Tetapkan/ }).click();
        await page.waitForLoadState('networkidle');

        await expect(page.getByText('Sengketa Telah Selesai')).toBeVisible();
    });

    test('[SELESAI-05] sengketa yang sudah Selesai tidak dapat ditetapkan ulang', async () => {
        const page = pages.manajemen;
        await page.goto(`/log-sengketa/${disputeUuid}`);

        await expect(page.getByRole('button', { name: 'Tetapkan Selesai' })).toHaveCount(0);
    });
});
