import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { latestOtpFor, latestTemporaryPasswordFor } from '../support/mail.js';
import { openRowMenu, toast, uniqueName } from '../support/ui.js';

const searchBox = (page) => page.getByPlaceholder('Cari nama pengguna atau email...');

test.describe('Manajemen Anggota Perusahaan (UC-08) sebagai Owner', () => {
    test.use({ storageState: statePath('owner') });

    async function openAddModal(page) {
        await page.goto('/manajemen/pengguna');
        await page.getByRole('button', { name: 'Tambah Pengguna', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Tambah Pengguna', exact: true })).toBeVisible();
    }

    async function pickRole(page, label) {
        await page.locator('#role').click();
        await page.getByRole('option', { name: label }).click();
    }

    async function addEmployee(page, { name, email, role }, { expectSuccess = true } = {}) {
        await openAddModal(page);
        await page.locator('#name').fill(name);
        await page.locator('#email').fill(email);
        await pickRole(page, role);
        await page.getByRole('button', { name: 'Simpan Pengguna' }).click();
        if (expectSuccess) {
            await expect(page.getByRole('heading', { name: 'Tambah Pengguna', exact: true })).toBeHidden();
            await page.waitForLoadState('networkidle');
        }
    }

    test('[PEG-01] Owner menambah pegawai: akun terbuat dan kata sandi sementara terkirim ke email', async ({ page }) => {
        const email = `${uniqueName('pegawai').replace(/\s/g, '.')}@pagora.test`.toLowerCase();

        await addEmployee(page, { name: 'Pegawai Baru Uji', email, role: 'Purchasing' });

        await searchBox(page).fill(email);
        await expect(page.getByRole('row').filter({ hasText: email })).toBeVisible();
        await expect.poll(() => latestTemporaryPasswordFor(email), { timeout: 15_000 }).not.toBeNull();
    });

    test('[PEG-02] pegawai baru login pertama: aktivasi OTP lalu masuk ke dashboard', async ({ page, browser }) => {
        const email = `${uniqueName('aktivasi').replace(/\s/g, '.')}@pagora.test`.toLowerCase();
        await addEmployee(page, { name: 'Pegawai Aktivasi', email, role: 'QC Gudang' });
        await expect.poll(() => latestTemporaryPasswordFor(email), { timeout: 15_000 }).not.toBeNull();
        const password = latestTemporaryPasswordFor(email);

        const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
        const guest = await context.newPage();

        try {
            await guest.goto('/login');
            await guest.locator('#email').fill(email);
            await guest.locator('#password').fill(password);
            await guest.getByRole('button', { name: 'Masuk ke Dashboard' }).click();

            await expect(guest.getByRole('heading', { name: 'Verifikasi Akun' })).toBeVisible();
            await expect.poll(() => latestOtpFor(email), { timeout: 15_000 }).not.toBeNull();

            await guest.locator('input[inputmode="numeric"], input[autocomplete="one-time-code"]').first().fill(latestOtpFor(email));
            await guest.getByRole('button', { name: 'Aktifkan & Masuk' }).click();

            await expect(guest).toHaveURL(/\/dashboard$/);
        } finally {
            await context.close();
        }
    });

    test('[PEG-03] OTP aktivasi yang salah ditolak dan akun tetap belum aktif', async ({ page, browser }) => {
        const email = `${uniqueName('otpsalah').replace(/\s/g, '.')}@pagora.test`.toLowerCase();
        await addEmployee(page, { name: 'Pegawai OTP Salah', email, role: 'Manajemen' });
        await expect.poll(() => latestTemporaryPasswordFor(email), { timeout: 15_000 }).not.toBeNull();

        const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
        const guest = await context.newPage();

        try {
            await guest.goto('/login');
            await guest.locator('#email').fill(email);
            await guest.locator('#password').fill(latestTemporaryPasswordFor(email));
            await guest.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
            await expect(guest.getByRole('heading', { name: 'Verifikasi Akun' })).toBeVisible();
            await expect.poll(() => latestOtpFor(email), { timeout: 15_000 }).not.toBeNull();

            const real = latestOtpFor(email);
            const wrong = real === '000000' ? '111111' : '000000';
            await guest.locator('input[inputmode="numeric"], input[autocomplete="one-time-code"]').first().fill(wrong);
            await guest.getByRole('button', { name: 'Aktifkan & Masuk' }).click();

            await expect(guest).not.toHaveURL(/\/dashboard$/);
            await expect(guest.locator('p.text-destructive').first()).toBeVisible();
        } finally {
            await context.close();
        }
    });

    test('[PEG-04] form kosong ditolak: nama, email, dan role wajib diisi', async ({ page }) => {
        await openAddModal(page);
        await page.getByRole('button', { name: 'Simpan Pengguna' }).click();

        await expect(page.getByRole('heading', { name: 'Tambah Pengguna', exact: true })).toBeVisible();
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[PEG-05] email yang sudah terdaftar ditolak', async ({ page }) => {
        await addEmployee(page, { name: 'Pegawai Duplikat', email: 'buyer@pagora.test', role: 'Manajemen' }, { expectSuccess: false });

        await expect(page.getByRole('heading', { name: 'Tambah Pengguna', exact: true })).toBeVisible();
        await expect(page.locator('p.text-destructive').filter({ hasText: /email/i }).first()).toBeVisible();
    });

    test('[PEG-06] Owner tidak dapat memberi role Superadmin (BR-22): opsi tidak tersedia', async ({ page }) => {
        await openAddModal(page);
        await page.locator('#role').click();

        const options = await page.getByRole('option').allTextContents();
        const labels = options.map((text) => text.trim());
        expect(labels).toHaveLength(3);
        expect(labels.some((label) => /^Manajemen/.test(label))).toBe(true);
        expect(labels.some((label) => /^Purchasing/.test(label))).toBe(true);
        expect(labels.some((label) => /^QC Gudang/.test(label))).toBe(true);
        expect(options.join('|')).not.toMatch(/Superadmin/i);
        expect(options.join('|')).not.toMatch(/Owner/i);
    });

    test('[PEG-07] Owner menghapus pegawai (soft delete) setelah konfirmasi', async ({ page }) => {
        const email = `${uniqueName('hapus').replace(/\s/g, '.')}@pagora.test`.toLowerCase();
        await addEmployee(page, { name: 'Pegawai Dihapus', email, role: 'QC Gudang' });

        await searchBox(page).fill(email);
        await expect(page.getByRole('row').filter({ hasText: 'buyer@pagora.test' })).toHaveCount(0);
        await openRowMenu(page, email);
        await page.getByRole('menuitem', { name: 'Hapus Pengguna' }).click();
        await page.getByRole('button', { name: 'Ya, Hapus Akun' }).click();

        await expect(page.getByRole('row').filter({ hasText: email })).toHaveCount(0);
    });

    test('[PEG-08] Owner tidak dapat menghapus akunnya sendiri', async ({ page }) => {
        await page.goto('/manajemen/pengguna');
        await searchBox(page).fill('owner@pagora.test');
        await expect(page.getByRole('row').filter({ hasText: 'buyer@pagora.test' })).toHaveCount(0);
        await openRowMenu(page, 'owner@pagora.test');

        await expect(page.getByRole('menuitem', { name: 'Hapus Pengguna' })).toHaveCount(0);
    });
});
