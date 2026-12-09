import { expect, test } from '@playwright/test';
import path from 'node:path';
import { statePath } from '../support/auth.js';
import { ROOT } from '../support/env.js';
import { latestOtpFor } from '../support/mail.js';

const SAMPLE_PDF = path.join(ROOT, 'tests/e2e/fixtures/sample.pdf');
const next = (page) => page.getByRole('button', { name: 'Lanjut ke langkah berikutnya' });

async function fillAccountStep(page, { name, email, password = 'KataSandi#2026', confirmation = password }) {
    await page.goto('/register');
    await page.locator('#name').fill(name);
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('#password_confirmation').fill(confirmation);
}

test.describe('Registrasi Tenant (UC-01)', () => {
    test('[REG-01] langkah akun: form kosong ditolak dan tidak lanjut ke OTP', async ({ page }) => {
        await page.goto('/register');
        await next(page).click();

        await expect(page.getByRole('heading', { name: 'Daftar Akun Tenant' })).toBeVisible();
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[REG-02] konfirmasi kata sandi tidak cocok ditolak', async ({ page }) => {
        await fillAccountStep(page, { name: 'Calon Tenant', email: 'reg.mismatch@tenant-baru.test', confirmation: 'BerbedaSekali#1' });
        await next(page).click();

        await expect(page.getByRole('heading', { name: 'Daftar Akun Tenant' })).toBeVisible();
        await expect(page.locator('#password_confirmation-error, p.text-destructive').first()).toBeVisible();
    });

    test('[REG-03] email yang sudah terdaftar tidak dapat dipakai mendaftar', async ({ page }) => {
        await fillAccountStep(page, { name: 'Calon Tenant', email: 'owner@pagora.test' });
        await next(page).click();

        await expect(page.getByRole('heading', { name: 'Verifikasi Email Bisnis' })).toHaveCount(0);
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[REG-04] kata sandi kurang dari 8 karakter ditolak (edge case)', async ({ page }) => {
        await fillAccountStep(page, { name: 'Calon Tenant', email: 'reg.pendek@tenant-baru.test', password: 'Ab1#xyz' });
        await next(page).click();

        await expect(page.getByRole('heading', { name: 'Verifikasi Email Bisnis' })).toHaveCount(0);
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });
});

test.describe.serial('Registrasi Tenant → verifikasi Superadmin → login (UC-01, UC-21, BR-21)', () => {
    test.describe.configure({ retries: 1 });
    const email = `tenant.${Date.now().toString(36)}@perusahaan-baru.test`;
    const companyName = `PT Tenant Baru ${Date.now().toString(36)}`;

    test('[REG-05] pendaftaran lengkap 4 langkah (akun, OTP, perusahaan, legalitas) berhasil', async ({ page }, testInfo) => {
        test.setTimeout(150_000);
        if (testInfo.retry > 0) {
            // Kirim OTP dibatasi 6x/menit per IP; tunggu jendela throttle reset.
            await page.waitForTimeout(62_000);
        }
        await fillAccountStep(page, { name: 'Owner Tenant Baru', email });
        await next(page).click();

        await expect(page.getByRole('heading', { name: 'Verifikasi Email Bisnis' })).toBeVisible();
        await expect.poll(() => latestOtpFor(email), { timeout: 15_000 }).not.toBeNull();
        await page.locator('input[inputmode="numeric"], input[autocomplete="one-time-code"]').first().fill(latestOtpFor(email));

        await page.locator('#nama_perusahaan').fill(companyName);
        await page.locator('#telepon').fill('081234500123');
        await page.locator('#alamat').fill('Jl. Uji E2E No. 1');
        await page.locator('#kota').fill('Jakarta Selatan');
        await page.locator('#provinsi').click();
        await page.getByRole('option', { name: /DKI Jakarta/i }).click();
        await page.locator('#kode_pos').fill('12940');
        await next(page).click();

        await page.locator('#nomor_npwp').fill('02.345.678.9-123.000');
        await page.locator('#tenant_nomor_nib').fill('1234567890123');
        await page.locator('#tenant_nomor_ktp').fill('3171012345670001');
        for (const index of [0, 1, 2]) {
            await page.locator('input[type="file"]').nth(index).setInputFiles(SAMPLE_PDF);
        }
        await page.locator('#terms-tenant').click();
        await page.getByRole('button', { name: 'Daftarkan Tenant' }).click();

        await expect(page).toHaveURL(/\/register\/sukses/);
    });

    test('[REG-06] tenant baru belum bisa login sebelum diverifikasi Superadmin (BR-21)', async ({ page }) => {
        await page.goto('/login');
        await page.locator('#email').fill(email);
        await page.locator('#password').fill('KataSandi#2026');
        await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();

        await expect(page).toHaveURL(/\/login$/);
        await expect(page.locator('p.text-destructive').first()).toContainText(/peninjauan|menunggu verifikasi|ditangguhkan|diaktifkan/i);
    });

    test('[REG-07] Superadmin menyetujui tenant lalu pemilik dapat login', async ({ browser }) => {
        const adminContext = await browser.newContext({ storageState: statePath('superadmin') });
        const admin = await adminContext.newPage();

        try {
            await admin.goto('/master/tenant/verifikasi-dokumen');
            await admin.getByPlaceholder('Cari nama perusahaan, NPWP, email...').fill(companyName);
            const row = admin.getByRole('row').filter({ hasText: companyName });
            await expect(row).toBeVisible();
            await row.getByRole('button', { name: 'Tinjau' }).click();
            await admin.getByRole('dialog').getByRole('button', { name: 'Setujui', exact: true }).click();
            await admin.getByRole('button', { name: 'Ya, Setujui Tenant' }).click();
            await admin.waitForLoadState('networkidle');
        } finally {
            await adminContext.close();
        }

        const context = await browser.newContext();
        const page = await context.newPage();
        try {
            await page.goto('/login');
            await page.locator('#email').fill(email);
            await page.locator('#password').fill('KataSandi#2026');
            await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();

            await expect(page).toHaveURL(/\/dashboard$/);
        } finally {
            await context.close();
        }
    });
});
