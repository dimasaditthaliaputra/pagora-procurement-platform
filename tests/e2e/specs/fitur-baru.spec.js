import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { uniqueName } from '../support/ui.js';

async function xsrf(context) {
    const cookies = await context.cookies();

    return decodeURIComponent(cookies.find((cookie) => cookie.name === 'XSRF-TOKEN')?.value ?? '');
}

test.describe('Role & Hak Akses (Superadmin)', () => {
    test.use({ storageState: statePath('superadmin') });

    test('[RA-01] daftar role tampil lengkap dengan jumlah pengguna dan hak akses', async ({ page }) => {
        await page.goto('/manajemen/role-akses');

        await expect(page.getByRole('heading', { name: 'Role & Hak Akses', level: 1 })).toBeVisible();
        for (const label of ['Superadmin', 'Owner', 'Manajemen', 'Purchasing', 'Vendor']) {
            await expect(page.getByRole('button', { name: new RegExp(label) }).first()).toBeVisible();
        }
        await expect(page.getByText(/\d+ hak akses/).first()).toBeVisible();
    });

    test('[RA-02] role Superadmin terkunci: ada pemberitahuan permanen dan tidak ada tombol simpan', async ({ page }) => {
        await page.goto('/manajemen/role-akses');
        await page.getByRole('button', { name: /^Superadmin/ }).click();

        await expect(page.getByText('Hak akses pengelola platform bersifat permanen')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Simpan Hak Akses' })).toHaveCount(0);
        const boxes = page.getByRole('checkbox');
        await expect(boxes.first()).toBeDisabled();
    });

    test('[RA-03] role lain dapat diedit: tombol simpan baru aktif setelah ada perubahan', async ({ page }) => {
        await page.goto('/manajemen/role-akses');
        await page.getByRole('button', { name: /^Purchasing/ }).click();

        const save = page.getByRole('button', { name: 'Simpan Hak Akses' });
        await expect(save).toBeVisible();
        await expect(save).toBeDisabled();

        const editable = page.getByRole('checkbox').and(page.locator(':not([disabled])')).first();
        await editable.click();
        await expect(save).toBeEnabled();
    });

    test('[RA-04] API menolak perubahan hak akses role Superadmin dan role yang tidak dikenal', async ({ page, context }) => {
        await page.goto('/manajemen/role-akses');
        const headers = { 'X-XSRF-TOKEN': await xsrf(context), Accept: 'application/json' };

        const unknown = await context.request.put('/manajemen/role-akses/bukan-role', { headers, data: { permissions: [] } });
        expect(unknown.status()).toBe(404);

        const lockout = await context.request.put('/manajemen/role-akses/superadmin', { headers, data: { permissions: [] } });
        expect([403, 422]).toContain(lockout.status());
    });
});

test.describe('Role & Hak Akses: batas akses halaman', () => {
    for (const role of ['owner', 'purchasing', 'qc', 'vendor']) {
        test(`[RA-05-${role}] ${role} tidak dapat membuka /manajemen/role-akses`, async ({ browser }) => {
            const context = await browser.newContext({ storageState: statePath(role) });

            try {
                const response = await context.request.get('/manajemen/role-akses', { maxRedirects: 0 });
                expect([302, 403]).toContain(response.status());
            } finally {
                await context.close();
            }
        });
    }
});

test.describe('Manajemen Pengguna: filter & modal (Superadmin)', () => {
    test.use({ storageState: statePath('superadmin') });

    test('[PGN-01] pencarian email menyaring tabel dan Reset Filter mengembalikan daftar', async ({ page }) => {
        await page.goto('/manajemen/pengguna');
        const search = page.getByPlaceholder('Cari nama pengguna atau email...');

        await search.fill('owner@pagora.test');
        await expect(page.getByRole('row').filter({ hasText: 'owner@pagora.test' })).toBeVisible();
        await expect(page.getByRole('row').filter({ hasText: 'buyer@pagora.test' })).toHaveCount(0);

        await page.getByRole('button', { name: 'Reset Filter' }).click();
        await expect(search).toHaveValue('');
    });

    test('[PGN-02] filter status Non-aktif tidak menampilkan akun aktif seeder', async ({ page }) => {
        await page.goto('/manajemen/pengguna');

        await page.getByRole('combobox').filter({ hasText: 'Semua Status' }).click();
        await page.getByRole('option', { name: 'Non-aktif' }).click();

        await expect(page.getByRole('button', { name: 'Reset Filter' })).toBeVisible();
        await expect(page.getByRole('row').filter({ hasText: 'owner@pagora.test' })).toHaveCount(0);
    });

    test('[PGN-03] filter perusahaan dan role tersedia untuk Superadmin', async ({ page }) => {
        await page.goto('/manajemen/pengguna');

        await expect(page.getByRole('combobox').filter({ hasText: 'Semua Perusahaan' })).toBeVisible();
        await expect(page.getByRole('combobox').filter({ hasText: 'Semua Role' })).toBeVisible();
    });

    test('[PGN-04] modal Tambah Pengguna: form kosong ditolak dan modal dapat dibatalkan', async ({ page }) => {
        await page.goto('/manajemen/pengguna');
        await page.getByRole('button', { name: 'Tambah Pengguna' }).click();

        const dialog = page.getByRole('dialog');
        await expect(dialog.locator('#name')).toBeVisible();
        await dialog.getByRole('button', { name: /Simpan|Tambah/ }).last().click();
        await expect(dialog).toBeVisible();
        await expect(dialog.locator('#name')).toHaveAttribute('aria-invalid', 'true');

        await dialog.getByRole('button', { name: 'Batal' }).click();
        await expect(dialog).toBeHidden();
    });
});

test.describe('Manajemen Pengguna: Owner', () => {
    test.use({ storageState: statePath('owner') });

    test('[PGN-05] Owner hanya melihat pengguna perusahaannya dan tanpa filter perusahaan', async ({ page }) => {
        await page.goto('/manajemen/pengguna');

        await expect(page.getByRole('combobox').filter({ hasText: 'Semua Perusahaan' })).toHaveCount(0);
        await expect(page.getByRole('row').filter({ hasText: 'vendor1@pagora.test' })).toHaveCount(0);
        await expect(page.getByRole('row').filter({ hasText: 'superadmin@pagora.test' })).toHaveCount(0);
    });
});

test.describe('Master Komoditas: SKU & Impor dari BI (Superadmin)', () => {
    test.use({ storageState: statePath('superadmin') });

    test('[KOM-IMP-01] dialog Impor dari BI menjelaskan proses dan dapat dibatalkan tanpa mengimpor', async ({ page }) => {
        await page.goto('/master/komoditas');
        await page.getByRole('button', { name: 'Impor dari BI' }).click();

        const dialog = page.getByRole('alertdialog');
        await expect(dialog.getByText('Impor Komoditas Bank Indonesia')).toBeVisible();
        await expect(dialog.getByText(/tanpa mengubah\s+data yang sudah ada/)).toBeVisible();

        await dialog.getByRole('button', { name: 'Batal' }).click();
        await expect(dialog).toBeHidden();
    });

    test('[KOM-IMP-02] SKU tersimpan dan dapat dicari dari daftar komoditas', async ({ page }) => {
        const name = uniqueName('Komoditas SKU');
        const sku = `SKU-${Date.now().toString(36).toUpperCase()}`;

        await page.goto('/master/komoditas/create');
        await page.locator('#name').fill(name);
        await page.locator('#sku').fill(sku);
        await page.getByRole('combobox').filter({ hasText: 'Pilih satuan...' }).click();
        await page.getByRole('option', { name: 'KG' }).first().click();
        await page.getByRole('combobox').filter({ hasText: 'Pilih kategori bahan...' }).click();
        await page.getByRole('option').first().click();
        await page.getByRole('button', { name: 'Simpan Komoditas' }).click();

        await expect(page).toHaveURL(/\/master\/komoditas$/);
        await page.getByPlaceholder('Cari nama atau SKU komoditas...').fill(sku);
        await expect(page.getByRole('row').filter({ hasText: name })).toContainText(sku);
    });

    test('[KOM-IMP-03] kolom SKU dibatasi maksimal 50 karakter', async ({ page }) => {
        await page.goto('/master/komoditas/create');
        await page.locator('#sku').fill('X'.repeat(60));

        await expect(page.locator('#sku')).toHaveValue('X'.repeat(50));
    });
});

test.describe('Dashboard per role: isi kartu', () => {
    for (const [role, pattern] of [
        ['manajemen', /Purchase Order|Tagihan|Vendor/i],
        ['qc', /Inspeksi|Pengiriman|QC/i],
        ['vendor', /Purchase Order|Pengiriman|Tagihan|Kerja Sama/i],
        ['purchasing', /Purchase Order|Pengiriman|Tagihan/i],
    ]) {
        test(`[DASH-ISI-${role}] dashboard ${role} menampilkan kartu ringkasan sesuai perannya`, async ({ browser }) => {
            const context = await browser.newContext({ storageState: statePath(role) });
            const page = await context.newPage();

            try {
                await page.goto('/dashboard');
                await expect(page.locator('main, body').getByText(pattern).first()).toBeVisible();
            } finally {
                await context.close();
            }
        });
    }
});

test.describe('Mitra Industri: tab Tenant dan Vendor (Superadmin)', () => {
    test.use({ storageState: statePath('superadmin') });

    test('[MIT-01] tab Tenant aktif secara bawaan dan tab Vendor menampilkan antrean vendor', async ({ page }) => {
        await page.goto('/manajemen/mitra-industri');

        await expect(page.locator('button:has(> span:text-is("Tenant"))')).toBeVisible();
        await expect(page.locator('button:has(> span:text-is("Vendor"))')).toBeVisible();
        await expect(page).not.toHaveURL(/tab=vendor/);

        await page.locator('button:has(> span:text-is("Vendor"))').click();
        await expect(page).toHaveURL(/tab=vendor/);
        await expect(page.getByRole('table').first()).toBeVisible();
    });

    test('[MIT-02] kembali ke tab Tenant memuat tabel tenant', async ({ page }) => {
        await page.goto('/manajemen/mitra-industri?tab=vendor');
        await page.locator('button:has(> span:text-is("Tenant"))').click();

        await expect(page).toHaveURL(/tab=tenant/);
        await expect(page.getByRole('table').first()).toBeVisible();
    });
});
