import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { fixture } from '../support/fixtures.js';
import { uniqueName } from '../support/ui.js';

const VENDOR_TAB_URL = '/manajemen/mitra-industri?tab=vendor';

/** Buka dialog "Tinjau" vendor pada tab Vendor halaman Mitra Industri. */
async function openVendorReview(page, company) {
    await page.goto(VENDOR_TAB_URL);
    await page.getByPlaceholder('Cari vendor, email, telepon, atau komoditas...').fill(company);
    const row = page.getByRole('row').filter({ hasText: company });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Tinjau' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
}

async function login(page, email) {
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill('password');
    await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
}

function newVendor(prefix) {
    const name = uniqueName(prefix);
    const email = `${name.replace(/\s/g, '.').toLowerCase()}@pagora.test`;
    fixture('vendor-partner', { name, email, invited: false });

    return { name, email };
}

async function setBlocked(page, name, reason) {
    await openVendorReview(page, name);
    await page.getByRole('button', { name: 'Blokir Vendor' }).click();
    await page.locator('#block_reason').fill(reason);
    await page.getByRole('button', { name: 'Konfirmasi Blokir' }).click();
    await page.waitForLoadState('networkidle');
}

test.describe('Blokir vendor global oleh Superadmin (UC-19, FR-37)', () => {
    test.use({ storageState: statePath('superadmin') });

    test('[GBLK-01] blokir global tanpa alasan ditolak', async ({ page }) => {
        const { name } = newVendor('Vendor Blokir Kosong');
        await openVendorReview(page, name);
        await page.getByRole('button', { name: 'Blokir Vendor' }).click();
        await page.getByRole('button', { name: 'Konfirmasi Blokir' }).click();

        await expect(page.locator('#block_reason')).toHaveAttribute('aria-invalid', 'true');
    });

    test('[GBLK-02] vendor diblokir global tidak dapat login; setelah blokir dibuka dapat login kembali', async ({ page, browser }) => {
        const { name, email } = newVendor('Vendor Blokir Login');
        const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
        const vendorPage = await context.newPage();

        try {
            await setBlocked(page, name, 'Pelanggaran regulasi (uji E2E)');

            await login(vendorPage, email);
            await expect(vendorPage).toHaveURL(/\/login$/);
            await expect(vendorPage.locator('p.text-destructive').first()).toBeVisible();

            await openVendorReview(page, name);
            await page.getByRole('button', { name: 'Buka Blokir' }).click();
            await page.getByRole('button', { name: 'Pulihkan & Buka Blokir' }).click();
            await page.waitForLoadState('networkidle');

            await login(vendorPage, email);
            await expect(vendorPage).toHaveURL(/\/dashboard$/);
        } finally {
            await context.close();
        }
    });

    // PRD FR-37: blokir global mencabut akses dan memutus semua sesi.
    test('[GBLK-03] sesi vendor yang sedang login terputus seketika setelah diblokir global', async ({ page, browser }) => {
        const { name, email } = newVendor('Vendor Blokir Sesi');
        const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
        const vendorPage = await context.newPage();

        try {
            await login(vendorPage, email);
            await expect(vendorPage).toHaveURL(/\/dashboard$/);

            await setBlocked(page, name, 'Pelanggaran regulasi (uji E2E)');

            await vendorPage.goto('/dashboard');
            await expect(vendorPage).toHaveURL(/\/login/);
        } finally {
            await context.close();
        }
    });
});
