import { expect, request as playwrightRequest, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { BASE_URL } from '../support/env.js';

test.describe('Halaman publik & routing', () => {
    test('[NAV-01] halaman beranda publik dapat dimuat tanpa login', async ({ page }) => {
        const response = await page.goto('/');

        expect(response?.status()).toBe(200);
        await expect(page.locator('h1').first()).toBeVisible();
    });

    test('[NAV-02] halaman Syarat dan Ketentuan dapat dimuat', async ({ page }) => {
        const response = await page.goto('/syarat-dan-ketentuan');

        expect(response?.status()).toBe(200);
        await expect(page.locator('h1').first()).toBeVisible();
    });

    test('[NAV-03] alamat yang tidak ada menampilkan halaman 404, bukan error server', async ({ page }) => {
        const response = await page.goto('/halaman-yang-tidak-ada-xyz');

        expect(response?.status()).toBe(404);
        await expect(page.getByText(/404|tidak ditemukan/i).first()).toBeVisible();
    });

    test('[NAV-04] UUID yang tidak valid pada rute terlindungi tidak menyebabkan error 500', async ({ browser }) => {
        const context = await browser.newContext({ storageState: statePath('purchasing') });
        const api = context.request;

        try {
            for (const path of ['/purchase-order/bukan-uuid', '/purchase-order/00000000-0000-4000-8000-000000000000']) {
                const response = await api.get(`${BASE_URL}${path}`, { maxRedirects: 0 });
                expect(response.status(), path).not.toBeGreaterThanOrEqual(500);
            }
        } finally {
            await context.close();
        }
    });
});

// Menu sidebar mengikuti hak akses role (PRD §3). Hanya menu yang tegas dinyatakan PRD yang diuji.
const SIDEBAR = [
    ['NAV-05', 'superadmin', { visible: ['Komoditas', 'Mitra Industri', 'Role & Akses', 'Pengaturan'], hidden: ['Purchase Order', 'Verifikasi Tagihan', 'Invoice'] }],
    ['NAV-06', 'owner', { visible: ['Purchase Order', 'Verifikasi Tagihan', 'Pengguna'], hidden: ['Mitra Industri', 'Pengaturan', 'Invoice'] }],
    ['NAV-07', 'purchasing', { visible: ['Purchase Order', 'Verifikasi Tagihan'], hidden: ['Pengguna', 'Mitra Industri', 'Pengaturan', 'Invoice'] }],
    ['NAV-08', 'qc', { visible: ['Inspeksi QC'], hidden: ['Verifikasi Tagihan', 'Pengguna', 'Mitra Industri', 'Invoice'] }],
    ['NAV-09', 'vendor', { visible: ['Purchase Order', 'Pengiriman', 'Invoice', 'Calon Mitra'], hidden: ['Verifikasi Tagihan', 'Mitra Industri', 'Pengaturan', 'Rekanan Vendor', 'Pengguna'] }],
];

test.describe('Sidebar per role', () => {
    for (const [id, role, { visible, hidden }] of SIDEBAR) {
        test(`[${id}] menu sidebar ${role} sesuai hak akses`, async ({ browser }) => {
            const context = await browser.newContext({ storageState: statePath(role) });
            const page = await context.newPage();

            try {
                await page.goto('/dashboard');
                const sidebar = page.locator('[data-sidebar="sidebar"]').first();

                for (const name of visible) {
                    await expect(sidebar.getByRole('link', { name, exact: true }), `${role} melihat ${name}`).toBeVisible();
                }
                for (const name of hidden) {
                    await expect(sidebar.getByRole('link', { name, exact: true }), `${role} tidak melihat ${name}`).toHaveCount(0);
                }
            } finally {
                await context.close();
            }
        });
    }
});

test.describe('Notifikasi (UC-23)', () => {
    test.use({ storageState: statePath('purchasing') });

    test('[NOTIF-01] menu Notifikasi memuat log dan jumlah belum dibaca dapat diambil lewat API', async ({ page }) => {
        await page.goto('/notifikasi');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        const response = await page.request.get('/notifications/unread-count', { headers: { Accept: 'application/json' } });
        expect(response.status()).toBe(200);
        expect(JSON.stringify(await response.json())).toMatch(/\d/);
    });

    test('[NOTIF-02] "Tandai Semua Terbaca" mengosongkan jumlah belum dibaca', async ({ page }) => {
        await page.goto('/notifikasi');
        const markAll = page.getByRole('button', { name: /Tandai Semua Terbaca/ });

        await expect
            .poll(
                async () => {
                    const response = await page.request.get('/notifications/unread-count', { headers: { Accept: 'application/json' } });
                    const body = JSON.stringify(await response.json());

                    if (/:\s*0\b/.test(body)) {
                        return true;
                    }

                    if (await markAll.count()) {
                        await markAll.click().catch(() => {});
                    }

                    return false;
                },
                { timeout: 20_000 },
            )
            .toBe(true);
    });

    test('[NOTIF-03] pengguna tidak dapat menandai notifikasi milik pengguna lain', async () => {
        const api = await playwrightRequest.newContext({ baseURL: BASE_URL, storageState: statePath('qc') });

        try {
            await api.get('/dashboard');
            const cookies = (await api.storageState()).cookies;
            const token = decodeURIComponent(cookies.find((c) => c.name === 'XSRF-TOKEN')?.value ?? '');
            const response = await api.post('/notifications/00000000-0000-4000-8000-000000000000/read', {
                headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
                maxRedirects: 0,
            });

            expect([403, 404]).toContain(response.status());
        } finally {
            await api.dispose();
        }
    });
});

test.describe('Menu akun', () => {
    test('[NAV-10] Owner membuka Profil Perusahaan dari menu akun di sidebar', async ({ browser }) => {
        const context = await browser.newContext({ storageState: statePath('owner') });
        const page = await context.newPage();

        try {
            await page.goto('/dashboard');
            await page.locator('[data-sidebar="sidebar"]').first().getByRole('button', { name: /owner@pagora\.test/ }).click();
            await page.getByRole('menuitem', { name: 'Profil Perusahaan' }).click();

            await expect(page).toHaveURL(/\/manajemen\/perusahaan$/);
        } finally {
            await context.close();
        }
    });

    test('[NAV-11] peran selain Owner tidak melihat Profil Perusahaan di menu akun', async ({ browser }) => {
        const context = await browser.newContext({ storageState: statePath('purchasing') });
        const page = await context.newPage();

        try {
            await page.goto('/dashboard');
            await page.locator('[data-sidebar="sidebar"]').first().getByRole('button', { name: /buyer@pagora\.test/ }).click();

            await expect(page.getByRole('menuitem', { name: 'Profil Perusahaan' })).toHaveCount(0);
        } finally {
            await context.close();
        }
    });
});
