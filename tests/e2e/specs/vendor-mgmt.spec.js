import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { readMailLog } from '../support/mail.js';

const searchBox = (page) => page.getByPlaceholder('Cari nama, email, komoditas...');

async function openVendorMenu(page, vendorName) {
    await searchBox(page).fill(vendorName);
    const row = page.getByRole('row').filter({ hasText: vendorName });
    await expect(row).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: 'CV Mitra Agro Sejahtera' })).toHaveCount(vendorName.includes('Mitra Agro') ? 1 : 0);
    await row.getByRole('button', { name: 'Menu aksi' }).click();
}

test.describe('Pemblokiran vendor per Tenant (UC-19, BR-03, BR-20) sebagai Manajemen', () => {
    test.use({ storageState: statePath('manajemen') });

    test('[VEN-01] blokir tanpa alasan ditolak', async ({ page }) => {
        await page.goto('/master/vendor');
        await openVendorMenu(page, 'PT Sumber Pangan Utama');
        await page.getByRole('menuitem', { name: 'Blokir Vendor' }).click();
        await page.getByRole('button', { name: 'Konfirmasi Blokir' }).click();

        await expect(page.getByRole('alertdialog')).toBeVisible();
        await expect(page.getByRole('alertdialog').locator('p.text-destructive, [id$="error"]').first()).toBeVisible();
    });

    test('[VEN-02] vendor diblokir tidak dapat dipilih untuk PO baru dan pulih setelah blokir dibuka', async ({ page, browser }) => {
        await page.goto('/master/vendor');
        await openVendorMenu(page, 'PT Sumber Pangan Utama');
        await page.getByRole('menuitem', { name: 'Blokir Vendor' }).click();
        await page.locator('#block_reason').fill('Wanprestasi pengiriman (uji E2E)');
        await page.getByRole('button', { name: 'Konfirmasi Blokir' }).click();
        await page.waitForLoadState('networkidle');

        const purchasingContext = await browser.newContext({ storageState: statePath('purchasing') });
        const purchasing = await purchasingContext.newPage();

        try {
            await purchasing.goto('/purchase-order/create');
            await purchasing.locator('#vendor_uuid').getByRole('combobox').click();
            await expect(purchasing.getByRole('option', { name: /Mitra Agro/ }).first()).toBeVisible();
            await expect(purchasing.getByRole('option', { name: /Sumber Pangan/ })).toHaveCount(0);
        } finally {
            // Cleanup: blokir dibuka kembali agar test lain tidak terpengaruh.
            await page.goto('/master/vendor');
            await openVendorMenu(page, 'PT Sumber Pangan Utama');
            await page.getByRole('menuitem', { name: 'Buka Blokir' }).click();
            await page.getByRole('button', { name: 'Pulihkan & Buka Blokir' }).click();
            await page.waitForLoadState('networkidle');
        }

        await purchasing.goto('/purchase-order/create');
        await purchasing.locator('#vendor_uuid').getByRole('combobox').click();
        await expect(purchasing.getByRole('option', { name: /Sumber Pangan/ }).first()).toBeVisible();
        await purchasingContext.close();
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
        await page.getByRole('button', { name: 'Kirim Undangan Email' }).click();

        await expect(page.locator('#undang_email')).toBeVisible();
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[VEN-04] email yang sudah terdaftar sebagai vendor ditolak', async ({ page }) => {
        await openInviteDialog(page);
        await page.locator('#undang_company_name').fill('PT Duplikat Uji');
        await page.locator('#undang_email').fill('kontak@mitra-agro.test');
        await page.getByRole('button', { name: 'Kirim Undangan Email' }).click();

        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[VEN-05] undangan valid mengirim email berisi tautan registrasi', async ({ page }) => {
        const email = `calon.${Date.now().toString(36)}@vendor-baru.test`;
        await openInviteDialog(page);
        await page.locator('#undang_company_name').fill('PT Calon Vendor Uji');
        await page.locator('#undang_email').fill(email);
        await page.getByRole('combobox').filter({ hasText: /Pilih kategori komoditas utama/ }).click();
        await page.getByRole('option').first().click();
        await page.getByRole('button', { name: 'Kirim Undangan Email' }).click();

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
