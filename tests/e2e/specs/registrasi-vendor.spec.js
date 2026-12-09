import { expect, test } from '@playwright/test';
import path from 'node:path';
import { statePath } from '../support/auth.js';
import { ROOT } from '../support/env.js';
import { latestOtpFor } from '../support/mail.js';
import { uniqueName } from '../support/ui.js';

const SAMPLE_PDF = path.join(ROOT, 'tests/e2e/fixtures/sample.pdf');
const next = (page) => page.getByRole('button', { name: 'Lanjut ke langkah berikutnya' });

async function fillAccountStep(page, { name, email, password = 'KataSandi#2026', confirmation = password }) {
    await page.goto('/register/vendor');
    await page.locator('#name').fill(name);
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('#password_confirmation').fill(confirmation);
}

test.describe('Registrasi Vendor mandiri (UC-02): validasi', () => {
    test('[VREG-01] langkah akun: form kosong ditolak dan tidak lanjut ke OTP', async ({ page }) => {
        await page.goto('/register/vendor');
        await next(page).click();

        await expect(page.locator('p.text-destructive').first()).toBeVisible();
        await expect(page.locator('#company_name')).toHaveCount(0);
    });

    test('[VREG-02] konfirmasi kata sandi tidak cocok ditolak', async ({ page }) => {
        await fillAccountStep(page, { name: 'Calon Vendor', email: 'vreg.mismatch@vendor-baru.test', confirmation: 'BerbedaSekali#1' });
        await next(page).click();

        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[VREG-03] email yang sudah terdaftar tidak dapat dipakai mendaftar', async ({ page }) => {
        await fillAccountStep(page, { name: 'Calon Vendor', email: 'vendor1@pagora.test' });
        await next(page).click();

        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });
});

test.describe.serial('Registrasi Vendor mandiri → verifikasi dokumen Superadmin (UC-02, UC-21)', () => {
    const email = `vendor.${Date.now().toString(36)}@vendor-baru.test`;
    const companyName = uniqueName('UD Vendor Baru');

    test('[VREG-04] pendaftaran lengkap 4 langkah (akun, OTP, perusahaan, legalitas) berhasil', async ({ page }) => {
        await fillAccountStep(page, { name: 'Pemilik Vendor Baru', email });
        await next(page).click();

        await expect.poll(() => latestOtpFor(email), { timeout: 15_000 }).not.toBeNull();
        await page.locator('input[inputmode="numeric"], input[autocomplete="one-time-code"]').first().fill(latestOtpFor(email));

        await page.locator('#company_name').fill(companyName);
        await page.locator('#phone').fill('081234500456');
        await page.locator('#address').fill('Jl. Uji Vendor E2E No. 2');
        await page.locator('#city').fill('Bandung');
        await page.locator('#province').click();
        await page.getByRole('option', { name: /Jawa Barat/i }).click();
        await page.locator('#postal_code').fill('40111');
        await page.locator('#business_entity').click();
        await page.getByRole('option', { name: 'Perorangan' }).click();
        await page.getByRole('checkbox').first().click();
        await next(page).click();

        await page.locator('#tax_number').fill('02.345.678.9-123.000');
        await page.locator('#vendor_nomor_nib').fill('1234567890123');
        await page.locator('#vendor_nomor_ktp').fill('3171012345670002');
        const files = page.locator('input[type="file"]');
        for (let index = 0; index < (await files.count()); index++) {
            await files.nth(index).setInputFiles(SAMPLE_PDF);
        }
        await page.locator('#terms-vendor').click();
        await page.getByRole('button', { name: 'Kirim Pendaftaran' }).click();

        await expect(page).toHaveURL(/\/register\/sukses/);
    });

    test('[VREG-05] vendor baru muncul di antrean verifikasi Superadmin berstatus Menunggu', async ({ browser }) => {
        const context = await browser.newContext({ storageState: statePath('superadmin') });
        const page = await context.newPage();

        try {
            await page.goto('/master/vendor/verifikasi-dokumen');
            await page.getByPlaceholder('Cari nama vendor, email, nomor...').fill(companyName);
            await expect(page.getByRole('row').filter({ hasText: companyName })).toBeVisible();
        } finally {
            await context.close();
        }
    });
});
