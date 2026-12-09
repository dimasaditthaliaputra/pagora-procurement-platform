import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { fixture } from '../support/fixtures.js';
import { uniqueName } from '../support/ui.js';

const SEARCH = 'Cari nama perusahaan atau email...';

function newVendor(partnership, prefix) {
    const name = uniqueName(prefix);

    return fixture('vendor-partner', { name, email: `${name.replace(/\s/g, '.').toLowerCase()}@pagora.test`, partnership });
}

async function openReview(page, company) {
    await page.goto('/master/vendor');
    await page.getByPlaceholder(SEARCH).fill(company);
    const row = page.getByRole('row').filter({ hasText: company });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Tinjau' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
}

async function vendorOptionsForPo(browser) {
    const context = await browser.newContext({ storageState: statePath('purchasing') });
    const page = await context.newPage();
    await page.goto('/purchase-order/create');
    await page.locator('#vendor_uuid').getByRole('combobox').click();

    return { page, context };
}

test.describe('Kemitraan Vendor dari sisi Tenant (UC-10, FR-13, FR-14)', () => {
    test.use({ storageState: statePath('manajemen') });

    test('[TKS-01] Manajemen menerima pengajuan vendor: vendor dapat dipilih untuk PO baru (BR-03)', async ({ page, browser }) => {
        const vendor = newVendor('pending-vendor', 'Vendor Diterima');

        await openReview(page, vendor.company);
        await page.getByRole('dialog').getByRole('button', { name: 'Terima Kemitraan' }).click();
        await expect(page.getByRole('dialog')).toBeHidden();

        const { page: purchasing, context } = await vendorOptionsForPo(browser);
        try {
            await expect(purchasing.getByRole('option', { name: new RegExp(vendor.company) }).first()).toBeVisible();
        } finally {
            await context.close();
        }
    });

    test('[TKS-02] Manajemen menolak pengajuan tanpa alasan ditolak validasi, dengan alasan berhasil', async ({ page }) => {
        const vendor = newVendor('pending-vendor', 'Vendor Ditolak');

        await openReview(page, vendor.company);
        await page.getByRole('dialog').getByRole('button', { name: 'Tolak', exact: true }).click();
        await page.getByRole('button', { name: 'Konfirmasi Penolakan' }).click();
        await expect(page.locator('#partnership_rejection_reason')).toHaveAttribute('aria-invalid', 'true');

        await page.locator('#partnership_rejection_reason').fill('Belum sesuai kebutuhan pasokan kami (uji E2E).');
        await Promise.all([
            page.waitForResponse((response) => response.request().method() !== 'GET' && response.url().includes('/master/vendor')),
            page.getByRole('button', { name: 'Konfirmasi Penolakan' }).click(),
        ]);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(page.getByRole('row').filter({ hasText: vendor.company })).toContainText('Ditolak');

        await openReview(page, vendor.company);
        await expect(page.getByRole('dialog').getByText('Belum sesuai kebutuhan pasokan kami (uji E2E).')).toBeVisible();
    });

    test('[TKS-03] Manajemen mengakhiri kemitraan: vendor tidak dapat lagi dipilih untuk PO baru (BR-03)', async ({ page, browser }) => {
        const vendor = newVendor('agreed', 'Vendor Diakhiri');

        await openReview(page, vendor.company);
        await page.getByRole('dialog').getByRole('button', { name: 'Akhiri Kemitraan' }).click();
        await page.getByRole('button', { name: 'Ya, Akhiri Kemitraan' }).click();
        await expect(page.getByRole('dialog')).toBeHidden();

        const { page: purchasing, context } = await vendorOptionsForPo(browser);
        try {
            await expect(purchasing.getByRole('option', { name: /Mitra Agro/ }).first()).toBeVisible();
            await expect(purchasing.getByRole('option', { name: new RegExp(vendor.company) })).toHaveCount(0);
        } finally {
            await context.close();
        }
    });
});

test.describe('Kemitraan Vendor: pembatasan akses (FR-13)', () => {
    test('[TKS-04] Purchasing tidak dapat merespons pengajuan kemitraan vendor (POST ditolak)', async ({ browser }) => {
        const vendor = newVendor('pending-vendor', 'Vendor Akses');
        const context = await browser.newContext({ storageState: statePath('purchasing') });

        try {
            await context.request.get('/dashboard');
            const token = decodeURIComponent((await context.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN')?.value ?? '');
            const response = await context.request.post(`/master/vendor/${vendor.vendor_uuid}/kemitraan/respon`, {
                headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
                form: { action: 'accept' },
                maxRedirects: 0,
            });

            expect([403, 404]).toContain(response.status());
        } finally {
            await context.close();
        }
    });
});

test.describe('Rekanan Vendor: hanya vendor terverifikasi (tenant)', () => {
    test.use({ storageState: statePath('manajemen') });

    test('[TKS-05] vendor yang belum diverifikasi Superadmin tidak tampil di Rekanan Vendor tenant', async ({ page }) => {
        const unverified = fixture('vendor-partner', {
            name: uniqueName('Vendor Belum Verif'),
            email: `belum.verif.${Date.now().toString(36)}@pagora.test`,
            unverified: true,
        });
        const verified = newVendor(null, 'Vendor Sudah Verif');

        await page.goto('/master/vendor');
        await page.getByPlaceholder(SEARCH).fill(verified.company);
        await expect(page.getByRole('row').filter({ hasText: verified.company })).toBeVisible();

        await page.getByPlaceholder(SEARCH).fill(unverified.company);
        await expect(page.getByRole('row').filter({ hasText: verified.company })).toHaveCount(0);
        await expect(page.getByRole('row').filter({ hasText: unverified.company })).toHaveCount(0);
    });
});
