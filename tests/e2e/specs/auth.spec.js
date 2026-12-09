import { expect, test } from '@playwright/test';
import { ACCOUNTS, PASSWORD } from '../support/accounts.js';
import { fixture } from '../support/fixtures.js';
import { latestResetLinkFor } from '../support/mail.js';
import { statePath } from '../support/auth.js';

async function login(page, email, password = PASSWORD) {
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
}

test.describe('Autentikasi: login', () => {
    for (const [id, role] of [
        ['AUTH-01', 'superadmin'],
        ['AUTH-02', 'owner'],
        ['AUTH-03', 'manajemen'],
        ['AUTH-04', 'purchasing'],
        ['AUTH-05', 'qc'],
        ['AUTH-06', 'vendor'],
    ]) {
        test(`[${id}] login berhasil sebagai ${role} dan diarahkan ke dashboard`, async ({ page }) => {
            await login(page, ACCOUNTS[role].email);

            await expect(page).toHaveURL(/\/dashboard$/);
            await expect(page.getByText(ACCOUNTS[role].email).first()).toBeVisible();
        });
    }

    test('[AUTH-07] kata sandi salah ditolak dengan pesan error dan tetap di halaman login', async ({ page }) => {
        await login(page, ACCOUNTS.purchasing.email, 'salah-total-123');

        await expect(page.getByText('Kata sandi yang Anda masukkan salah.')).toBeVisible();
        await expect(page).toHaveURL(/\/login$/);
    });

    test('[AUTH-08] email yang belum terdaftar ditolak', async ({ page }) => {
        await login(page, 'tidak.ada@pagora.test');

        await expect(page.locator('#email-error')).toHaveText('Alamat email belum terdaftar dalam sistem.');
        await expect(page).toHaveURL(/\/login$/);
    });

    test('[AUTH-09] form kosong menampilkan validasi wajib diisi tanpa request ke server', async ({ page }) => {
        await page.goto('/login');
        await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();

        await expect(page.getByText('Alamat email wajib diisi.')).toBeVisible();
        await expect(page.getByText('Kata sandi wajib diisi.')).toBeVisible();
    });

    test('[AUTH-10] format email tidak valid ditolak', async ({ page }) => {
        await login(page, 'bukan-email');

        await expect(page.getByText('Format alamat email tidak valid.')).toBeVisible();
    });

    test('[AUTH-11] akun dinonaktifkan ditolak (PRD UC-04 3c)', async ({ page }) => {
        const email = `nonaktif.${Date.now().toString(36)}@pagora.test`;
        fixture('user', { email, role: 'purchasing', active: false, verified: true });

        await login(page, email);

        await expect(page.getByText('Akun Anda dinonaktifkan. Silakan hubungi administrator.')).toBeVisible();
        await expect(page).toHaveURL(/\/login$/);
    });

    test('[AUTH-11b] akun nonaktif milik vendor yang belum terverifikasi tetap ditolak', async ({ page }) => {
        await login(page, ACCOUNTS.inactive.email);

        await expect(page).toHaveURL(/\/login$/);
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[AUTH-12] tombol mata menampilkan dan menyembunyikan kata sandi', async ({ page }) => {
        await page.goto('/login');
        const password = page.locator('#password');

        await expect(password).toHaveAttribute('type', 'password');
        await page.getByRole('button', { name: 'Tampilkan kata sandi' }).click();
        await expect(password).toHaveAttribute('type', 'text');
        await page.getByRole('button', { name: 'Sembunyikan kata sandi' }).click();
        await expect(password).toHaveAttribute('type', 'password');
    });

    test('[AUTH-13] percobaan login gagal berulang dibatasi (rate limit)', async ({ page }) => {
        const email = 'throttle.target@pagora.test';

        for (let attempt = 0; attempt < 5; attempt++) {
            await login(page, email);
            await expect(page.locator('#email-error')).toHaveText('Alamat email belum terdaftar dalam sistem.');
        }

        await login(page, email);
        await expect(page.locator('#email-error')).toContainText('Terlalu banyak percobaan masuk');
    });

    test('[AUTH-14] "Ingat saya" menghasilkan cookie remember me', async ({ page, context }) => {
        await page.goto('/login');
        await page.locator('#email').fill(ACCOUNTS.manajemen.email);
        await page.locator('#password').fill(PASSWORD);
        await page.locator('#remember').click();
        await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
        await expect(page).toHaveURL(/\/dashboard$/);

        const cookies = await context.cookies();
        expect(cookies.some((cookie) => cookie.name.startsWith('remember_web_'))).toBe(true);
    });
});

test.describe('Autentikasi: sesi & logout', () => {
    test('[AUTH-15] tamu yang membuka halaman terlindungi diarahkan ke login', async ({ page }) => {
        for (const path of ['/dashboard', '/purchase-order', '/master/komoditas', '/profil']) {
            await page.goto(path);
            await expect(page).toHaveURL(/\/login$/);
        }
    });

    test.describe('pengguna sudah login', () => {
        test.use({ storageState: statePath('purchasing') });

        test('[AUTH-16] pengguna login yang membuka /login diarahkan ke dashboard', async ({ page }) => {
            await page.goto('/login');

            await expect(page).toHaveURL(/\/dashboard$/);
        });
    });

    // Logout mematikan sesi di server, jadi memakai login sendiri agar sesi bersama role lain tetap valid.
    test('[AUTH-17] logout mengakhiri sesi dan halaman terlindungi kembali tertutup', async ({ page }) => {
        const email = 'logout.target@pagora.test';
        fixture('user', { email, role: 'purchasing' });

        await login(page, email);
        await expect(page).toHaveURL(/\/dashboard$/);
        await page.getByText(email).first().click();
        await page.getByRole('menuitem', { name: 'Keluar' }).click();

        await expect(page).toHaveURL(/\/login$/);

        await page.goto('/dashboard');
        await expect(page).toHaveURL(/\/login$/);
    });
});

test.describe('Autentikasi: lupa & atur ulang kata sandi', () => {
    test('[AUTH-18] alur lupa kata sandi: kirim tautan, atur sandi baru, login dengan sandi baru', async ({ page }) => {
        const email = 'reset.target@pagora.test';
        fixture('user', { email, role: 'purchasing' });

        await page.goto('/forgot-password');
        await page.locator('#email').fill(email);
        await page.getByRole('button', { name: 'Kirim Tautan Atur Ulang' }).click();

        await expect.poll(() => latestResetLinkFor(email), { timeout: 15_000 }).not.toBeNull();
        const link = latestResetLinkFor(email);

        await page.goto(new URL(link).pathname + new URL(link).search);
        await expect(page.getByRole('heading', { name: 'Atur Ulang Kata Sandi' })).toBeVisible();
        await page.locator('#password').fill('KataSandiBaru#2026');
        await page.locator('#password_confirmation').fill('KataSandiBaru#2026');
        await page.getByRole('button', { name: 'Simpan Kata Sandi Baru' }).click();

        await expect(page).toHaveURL(/\/login$/);
        await login(page, email, 'KataSandiBaru#2026');
        await expect(page).toHaveURL(/\/dashboard$/);
    });

    test('[AUTH-19] token reset yang tidak valid ditolak dan sandi tidak berubah', async ({ page }) => {
        const email = 'reset.invalid@pagora.test';
        fixture('user', { email, role: 'purchasing' });

        await page.goto(`/reset-password/token-palsu-123?email=${encodeURIComponent(email)}`);
        await page.locator('#password').fill('KataSandiBaru#2026');
        await page.locator('#password_confirmation').fill('KataSandiBaru#2026');
        await page.getByRole('button', { name: 'Simpan Kata Sandi Baru' }).click();

        await expect(page).toHaveURL(/reset-password/);

        await login(page, email, PASSWORD);
        await expect(page).toHaveURL(/\/dashboard$/);
    });

    test('[AUTH-20] email format salah pada lupa kata sandi ditolak', async ({ page }) => {
        await page.goto('/forgot-password');
        await page.locator('#email').fill('bukan-email');
        await page.getByRole('button', { name: 'Kirim Tautan Atur Ulang' }).click();

        await expect(page.getByText(/Format (alamat )?email tidak valid|email wajib/i).first()).toBeVisible();
    });
});
