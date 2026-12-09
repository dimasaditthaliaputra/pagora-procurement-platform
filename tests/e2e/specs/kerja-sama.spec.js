import { expect, test } from '@playwright/test';
import { fixture } from '../support/fixtures.js';
import { uniqueName } from '../support/ui.js';

async function loginAs(browser, email) {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill('password');
    await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    return { context, page };
}

const tenantRow = (page) => page.getByRole('row').filter({ hasText: 'PT Pagora Nusantara' });

async function openTenantDetail(page) {
    await page.goto('/kerja-sama/calon-mitra');
    await expect(tenantRow(page)).toBeVisible();
    await tenantRow(page).getByRole('button', { name: 'Tinjau' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
}

function newVendor(invited) {
    const name = uniqueName(invited ? 'Vendor Undangan' : 'Vendor Mandiri');

    return fixture('vendor-partner', { name, email: `${name.replace(/\s/g, '.').toLowerCase()}@pagora.test`, invited });
}

test.describe('Kerja sama Vendor dengan Tenant (UC-10, UC-20)', () => {
    test('[KS-01] Vendor menerima undangan kerja sama dari Tenant', async ({ browser }) => {
        const vendor = newVendor(true);
        const { context, page } = await loginAs(browser, vendor.email);

        try {
            await page.goto('/kerja-sama/undangan-masuk');
            await expect(page.getByText('Menunggu Tanggapan')).toBeVisible();
            await page.getByRole('link', { name: 'Lihat Undangan' }).click();
            await page.getByRole('button', { name: 'Terima Undangan' }).click();
            await page.waitForLoadState('networkidle');

            await page.goto('/kerja-sama/undangan-masuk');
            await expect(page.getByText('Menunggu Tanggapan')).toHaveCount(0);
        } finally {
            await context.close();
        }
    });

    test('[KS-02] Vendor menolak undangan: tombol kirim nonaktif tanpa alasan, undangan ditolak setelah diisi', async ({ browser }) => {
        const vendor = newVendor(true);
        const { context, page } = await loginAs(browser, vendor.email);

        try {
            await page.goto('/kerja-sama/undangan-masuk');
            await page.getByRole('link', { name: 'Lihat Undangan' }).click();
            await page.getByRole('button', { name: 'Tolak Undangan' }).click();
            await expect(page.getByRole('button', { name: 'Kirim Penolakan' })).toBeDisabled();

            await page.locator('#rejection_reason').fill('Belum sesuai kapasitas kami (uji E2E).');
            await page.getByRole('button', { name: 'Kirim Penolakan' }).click();
            await page.waitForLoadState('networkidle');

            await page.goto('/kerja-sama/undangan-masuk');
            await expect(page.getByText('Menunggu Tanggapan')).toHaveCount(0);
        } finally {
            await context.close();
        }
    });

    test('[KS-03] Vendor mengajukan kerja sama ke Tenant: status berubah Pengajuan Menunggu', async ({ browser }) => {
        const vendor = newVendor(false);
        const { context, page } = await loginAs(browser, vendor.email);

        try {
            await openTenantDetail(page);
            await page.getByRole('button', { name: 'Ajukan Kerja Sama' }).click();
            await expect(page.getByRole('dialog')).toBeHidden();

            await page.goto('/kerja-sama/calon-mitra');
            await expect(tenantRow(page)).toContainText('Pengajuan Menunggu');
        } finally {
            await context.close();
        }
    });

    test('[KS-05] Vendor membatalkan pengajuan: status tidak lagi Pengajuan Menunggu (menjadi Berakhir)', async ({ browser }) => {
        const vendor = newVendor(false);
        const { context, page } = await loginAs(browser, vendor.email);

        try {
            await openTenantDetail(page);
            await page.getByRole('button', { name: 'Ajukan Kerja Sama' }).click();
            await expect(page.getByRole('dialog')).toBeHidden();

            await openTenantDetail(page);
            await page.getByRole('button', { name: 'Batalkan Pengajuan' }).click();
            await page.getByRole('button', { name: 'Ya, Batalkan Pengajuan' }).click();
            await expect(page.getByRole('dialog')).toBeHidden();

            await page.goto('/kerja-sama/calon-mitra');
            await expect(tenantRow(page)).toContainText('Berakhir');
            await expect(tenantRow(page)).not.toContainText('Pengajuan Menunggu');
        } finally {
            await context.close();
        }
    });

    test('[KS-06] Vendor mengakhiri kemitraan yang sudah disepakati', async ({ browser }) => {
        const vendor = fixture('vendor-partner', { name: uniqueName('Vendor Akhiri'), email: `akhiri.${Date.now().toString(36)}@pagora.test`, partnership: 'agreed' });
        const { context, page } = await loginAs(browser, vendor.email);

        try {
            await openTenantDetail(page);
            await page.getByRole('button', { name: 'Akhiri Kemitraan' }).click();
            await page.getByRole('button', { name: 'Ya, Akhiri Kemitraan' }).click();
            await expect(page.getByRole('dialog')).toBeHidden();

            await page.goto('/kerja-sama/calon-mitra');
            await expect(tenantRow(page)).toContainText('Berakhir');
        } finally {
            await context.close();
        }
    });

    // PRD UC-10: undangan menampilkan perusahaan pengundang. UI memakai fallback "Perusahaan Buyer" bila nama tidak terbaca.
    test('[KS-04] undangan masuk menampilkan nama perusahaan pengundang, bukan label generik', async ({ browser }) => {
        const vendor = newVendor(true);
        const { context, page } = await loginAs(browser, vendor.email);

        try {
            await page.goto('/kerja-sama/undangan-masuk');
            await expect(page.getByRole('heading', { name: 'PT Pagora Nusantara' })).toBeVisible();
        } finally {
            await context.close();
        }
    });
});
