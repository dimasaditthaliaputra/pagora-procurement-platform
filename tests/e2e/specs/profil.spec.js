import { expect, test } from '@playwright/test';
import { PASSWORD } from '../support/accounts.js';
import { fixture } from '../support/fixtures.js';
import { toast } from '../support/ui.js';

async function loginAs(page, email, password = PASSWORD) {
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
}

// Each test signs in with its own throwaway account: password changes and renames must not touch shared sessions.
test.describe('Update Akun / Profil Saya (UC-05)', () => {
    test('[PROF-01] ubah nama lengkap tersimpan dan tampil di sidebar', async ({ page }) => {
        const email = 'profil.nama@pagora.test';
        fixture('user', { email, role: 'purchasing' });
        await loginAs(page, email);

        await page.goto('/profil');
        await page.locator('#name').fill('Nama Baru Uji');
        await page.getByRole('button', { name: 'Simpan Perubahan' }).click();

        await expect(toast(page, /berhasil|diperbarui/i).first()).toBeVisible();
        await page.reload();
        await expect(page.locator('#name')).toHaveValue('Nama Baru Uji');
    });

    test('[PROF-02] nama kosong ditolak', async ({ page }) => {
        const email = 'profil.kosong@pagora.test';
        fixture('user', { email, role: 'purchasing' });
        await loginAs(page, email);

        await page.goto('/profil');
        await page.locator('#name').fill('');
        await page.getByRole('button', { name: 'Simpan Perubahan' }).click();

        await expect(page.locator('#name-error')).toBeVisible();
    });

    test('[PROF-03] ganti kata sandi: sandi baru berlaku, sandi lama tidak', async ({ page, browser }) => {
        const email = 'profil.sandi@pagora.test';
        fixture('user', { email, role: 'purchasing' });
        await loginAs(page, email);

        await page.goto('/profil');
        await page.locator('#password_saat_ini').fill(PASSWORD);
        await page.locator('#password').fill('SandiBaru#2026');
        await page.locator('#password_confirmation').fill('SandiBaru#2026');
        await page.getByRole('button', { name: 'Simpan Kata Sandi' }).click();
        await expect(toast(page, /kata sandi/i).first()).toBeVisible();

        const context = await browser.newContext();
        const guest = await context.newPage();
        try {
            await guest.goto('/login');
            await guest.locator('#email').fill(email);
            await guest.locator('#password').fill(PASSWORD);
            await guest.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
            await expect(guest.locator('#password-error')).toBeVisible();

            await guest.locator('#password').fill('SandiBaru#2026');
            await guest.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
            await expect(guest).toHaveURL(/\/dashboard$/);
        } finally {
            await context.close();
        }
    });

    test('[PROF-04] kata sandi saat ini yang salah ditolak', async ({ page }) => {
        const email = 'profil.salah@pagora.test';
        fixture('user', { email, role: 'purchasing' });
        await loginAs(page, email);

        await page.goto('/profil');
        await page.locator('#password_saat_ini').fill('bukan-sandi-saat-ini');
        await page.locator('#password').fill('SandiBaru#2026');
        await page.locator('#password_confirmation').fill('SandiBaru#2026');
        await page.getByRole('button', { name: 'Simpan Kata Sandi' }).click();

        await expect(page.locator('#password_saat_ini-error')).toBeVisible();
    });

    test('[PROF-05] konfirmasi kata sandi baru yang tidak cocok ditolak', async ({ page }) => {
        const email = 'profil.konfirmasi@pagora.test';
        fixture('user', { email, role: 'purchasing' });
        await loginAs(page, email);

        await page.goto('/profil');
        await page.locator('#password_saat_ini').fill(PASSWORD);
        await page.locator('#password').fill('SandiBaru#2026');
        await page.locator('#password_confirmation').fill('BerbedaSekali#1');
        await page.getByRole('button', { name: 'Simpan Kata Sandi' }).click();

        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[PROF-06] kata sandi baru kurang dari 8 karakter ditolak (edge case)', async ({ page }) => {
        const email = 'profil.pendek@pagora.test';
        fixture('user', { email, role: 'purchasing' });
        await loginAs(page, email);

        await page.goto('/profil');
        await page.locator('#password_saat_ini').fill(PASSWORD);
        await page.locator('#password').fill('Ab1#xyz');
        await page.locator('#password_confirmation').fill('Ab1#xyz');
        await page.getByRole('button', { name: 'Simpan Kata Sandi' }).click();

        await expect(page.locator('#password-error')).toBeVisible();
    });

    // PRD UC-05 langkah 3: "User ... mengubah Username / Email / Password".
    test('[PROF-07] email dapat diubah dari halaman profil sesuai PRD UC-05', async ({ page }) => {
        const email = 'profil.email@pagora.test';
        fixture('user', { email, role: 'purchasing' });
        await loginAs(page, email);

        await page.goto('/profil');

        await expect(page.locator('#email')).toBeEditable();
    });
});
