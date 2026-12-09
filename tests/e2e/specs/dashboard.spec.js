import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';

const ROLES = ['superadmin', 'owner', 'manajemen', 'purchasing', 'qc', 'vendor'];

test.describe('Dashboard per role', () => {
    for (const [index, role] of ROLES.entries()) {
        test.describe(role, () => {
            test.use({ storageState: statePath(role) });

            test(`[DASH-${String(index + 1).padStart(2, '0')}] dashboard ${role} dimuat dengan sapaan tanpa error JavaScript`, async ({ page }) => {
                const pageErrors = [];
                page.on('pageerror', (error) => pageErrors.push(error.message));

                await page.goto('/dashboard');

                await expect(page.locator('h1').first()).toContainText(/Selamat/i);
                expect(pageErrors).toEqual([]);
            });
        });
    }

    test.describe('superadmin', () => {
        test.use({ storageState: statePath('superadmin') });

        test('[DASH-07] superadmin melihat kartu antrean verifikasi tenant, legalitas vendor, komoditas, dan aktivitas tata kelola', async ({ page }) => {
            await page.goto('/dashboard');

            for (const text of ['Antrean Verifikasi Tenant', 'Antrean Legalitas Vendor', 'Kategori Komoditas', 'Aktivitas Tata Kelola Terbaru']) {
                await expect(page.getByText(text, { exact: true })).toBeVisible();
            }
        });
    });

    test.describe('owner', () => {
        test.use({ storageState: statePath('owner') });

        test('[DASH-08] owner melihat ringkasan PO, tagihan, anggota internal, dan tautan Lihat Selengkapnya', async ({ page }) => {
            await page.goto('/dashboard');

            for (const text of ['Purchase Order Terbaru', 'Tagihan Vendor Terbaru', 'Daftar Staf Internal']) {
                await expect(page.getByText(text, { exact: true })).toBeVisible();
            }

            const more = page.getByRole('link', { name: 'Lihat Selengkapnya' });
            await expect(more).toHaveCount(4);
            const hrefs = await more.evaluateAll((links) => links.map((link) => new URL(link.href).pathname));
            expect(hrefs).toEqual(['/purchase-order', '/verifikasi-tagihan', '/manajemen/pengguna', '/master/vendor']);

            await more.first().click();
            await expect(page).toHaveURL(/\/purchase-order$/);
        });
    });
});
