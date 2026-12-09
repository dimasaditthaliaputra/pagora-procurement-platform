import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { fixture } from '../support/fixtures.js';
import { readMailLog } from '../support/mail.js';
import { uniqueName } from '../support/ui.js';

const REKANAN_SEARCH = 'Cari nama perusahaan atau email...';

async function openVendorReview(page, vendorName) {
    await page.goto('/master/vendor');
    await page.getByPlaceholder(REKANAN_SEARCH).fill(vendorName);
    const row = page.getByRole('row').filter({ hasText: vendorName });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Tinjau' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
}

async function xsrf(context) {
    return decodeURIComponent((await context.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN')?.value ?? '');
}

test.describe('Pemblokiran vendor per Tenant (UC-19, BR-03, BR-20) sebagai Manajemen', () => {
    test.use({ storageState: statePath('manajemen') });

    // PRD FR-32: Manajemen/Owner memblokir vendor per Tenant (alasan wajib). Aksi ini tidak lagi tersedia di UI Rekanan Vendor.
    test('[VEN-01] Manajemen dapat memblokir vendor rekanan dari UI Rekanan Vendor (FR-32)', async ({ page }) => {
        const vendor = fixture('vendor-partner', { name: uniqueName('Vendor Blokir UI'), email: `blokir.ui.${Date.now().toString(36)}@pagora.test`, partnership: 'agreed' });

        await openVendorReview(page, vendor.company);

        await expect(page.getByRole('dialog').getByRole('button', { name: /Blokir/ })).toBeVisible();
    });

    test('[VEN-02] vendor diblokir (via endpoint) tidak dapat dipilih untuk PO baru dan pulih setelah blokir dibuka', async ({ page, browser }) => {
        const vendor = fixture('vendor-partner', { name: uniqueName('Vendor Blokir PO'), email: `blokir.po.${Date.now().toString(36)}@pagora.test`, partnership: 'agreed' });
        await page.goto('/dashboard');

        const blocked = await page.context().request.post(`/master/vendor/${vendor.vendor_uuid}/blokir`, {
            headers: { 'X-XSRF-TOKEN': await xsrf(page.context()), Accept: 'application/json' },
            form: { block_reason: 'Wanprestasi pengiriman (uji E2E)' },
        });
        expect(blocked.ok(), `blokir: ${blocked.status()}`).toBeTruthy();

        const purchasingContext = await browser.newContext({ storageState: statePath('purchasing') });
        const purchasing = await purchasingContext.newPage();

        try {
            await purchasing.goto('/purchase-order/create');
            await purchasing.locator('#vendor_uuid').getByRole('combobox').click();
            await expect(purchasing.getByRole('option', { name: /Mitra Agro/ }).first()).toBeVisible();
            await expect(purchasing.getByRole('option', { name: new RegExp(vendor.company) })).toHaveCount(0);

            const unblocked = await page.context().request.post(`/master/vendor/${vendor.vendor_uuid}/buka-blokir`, {
                headers: { 'X-XSRF-TOKEN': await xsrf(page.context()), Accept: 'application/json' },
            });
            expect(unblocked.ok()).toBeTruthy();

            await purchasing.goto('/purchase-order/create');
            await purchasing.locator('#vendor_uuid').getByRole('combobox').click();
            await expect(purchasing.getByRole('option', { name: new RegExp(vendor.company) }).first()).toBeVisible();
        } finally {
            await purchasingContext.close();
        }
    });
});

test.describe('Undang vendor baru (UC-20) sebagai Manajemen', () => {
    test.use({ storageState: statePath('manajemen') });

    async function openInviteDialog(page) {
        await page.goto('/master/vendor');
        await page.getByRole('button', { name: /Undang Vendor Baru/ }).click();
        await expect(page.locator('#undang_email')).toBeVisible();
    }

    test('[VEN-03] email undangan tidak valid atau kosong ditolak', async ({ page }) => {
        await openInviteDialog(page);
        await page.locator('#undang_email').fill('bukan-email');
        await page.getByRole('button', { name: 'Kirim Undangan', exact: true }).click();

        await expect(page.locator('#undang_email')).toBeVisible();
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[VEN-04] email yang sudah terdaftar sebagai vendor ditolak', async ({ page }) => {
        await openInviteDialog(page);
        await page.locator('#undang_company_name').fill('PT Duplikat Uji');
        await page.locator('#undang_email').fill('kontak@mitra-agro.test');
        await page.getByRole('button', { name: 'Kirim Undangan', exact: true }).click();

        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[VEN-05] undangan valid mengirim email berisi tautan registrasi', async ({ page }) => {
        const email = `calon.${Date.now().toString(36)}@vendor-baru.test`;
        await openInviteDialog(page);
        await page.locator('#undang_company_name').fill('PT Calon Vendor Uji');
        await page.locator('#undang_email').fill(email);
        await page.getByRole('combobox').filter({ hasText: /Pilih kategori komoditas utama/ }).click();
        await page.getByRole('option').first().click();
        await page.getByRole('button', { name: 'Kirim Undangan', exact: true }).click();

        await expect.poll(() => readMailLog().includes(email), { timeout: 15_000 }).toBe(true);
    });
});

test.describe('Pemblokiran vendor: pembatasan akses', () => {
    test('[VEN-06] Vendor tidak dapat memblokir vendor lain (POST ditolak)', async ({ browser }) => {
        const context = await browser.newContext({ storageState: statePath('vendor') });
        const page = await context.newPage();

        try {
            await page.goto('/dashboard');
            const token = decodeURIComponent((await context.cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? '');
            const response = await context.request.post('/master/vendor/00000000-0000-4000-8000-000000000000/blokir', {
                headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
                form: { block_reason: 'coba-coba' },
                maxRedirects: 0,
            });

            expect([403, 404]).toContain(response.status());
        } finally {
            await context.close();
        }
    });
});
