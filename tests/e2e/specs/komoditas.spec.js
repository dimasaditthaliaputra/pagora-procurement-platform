import { expect, request as playwrightRequest, test } from '@playwright/test';
import { BASE_URL } from '../support/env.js';
import { statePath } from '../support/auth.js';
import { chooseOption, openRowMenu, toast, uniqueName } from '../support/ui.js';

test.describe('Master Komoditas (UC-09) sebagai Superadmin', () => {
    test.use({ storageState: statePath('superadmin') });

    /** Filter the table and wait until the debounced reload has replaced the rows. */
    async function search(page, text) {
        await page.getByPlaceholder('Cari nama atau SKU komoditas...').fill(text);
        await expect(page.getByRole('row').filter({ hasText: 'Beras Premium' })).toHaveCount(0);
        await expect(page.getByRole('row').filter({ hasText: text })).toBeVisible();
    }

    async function openCreateForm(page) {
        await page.goto('/master/komoditas/create');
        await expect(page.locator('#name')).toBeVisible();
    }

    async function fillValid(page, name, extra = {}) {
        await page.locator('#name').fill(name);
        await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Pilih satuan...' }), 'KG');
        await chooseOption(page, page.getByRole('combobox').filter({ hasText: 'Pilih kategori bahan...' }), '');
        if (extra.tolerance !== undefined) await page.locator('#default_shrinkage_tolerance').fill(extra.tolerance);
    }

    test('[KOM-01] tambah komoditas dengan data valid tersimpan dan tampil di daftar', async ({ page }) => {
        const name = uniqueName('Gula Uji');

        await openCreateForm(page);
        await fillValid(page, name, { tolerance: '2.5' });
        await page.getByRole('button', { name: 'Simpan Komoditas' }).click();

        await expect(page).toHaveURL(/\/master\/komoditas$/);
        await page.getByPlaceholder('Cari nama atau SKU komoditas...').fill(name);
        await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible();
    });

    test('[KOM-02] form kosong ditolak: nama dan satuan wajib diisi', async ({ page }) => {
        await openCreateForm(page);
        await page.getByRole('button', { name: 'Simpan Komoditas' }).click();

        await expect(page).toHaveURL(/\/master\/komoditas\/create$/);
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[KOM-03] nama komoditas duplikat ditolak', async ({ page }) => {
        await openCreateForm(page);
        await fillValid(page, 'Beras Premium'); // dibuat oleh fixture baseline
        await page.getByRole('button', { name: 'Simpan Komoditas' }).click();

        await expect(page).toHaveURL(/\/master\/komoditas\/create$/);
        await expect(page.locator('p.text-destructive').filter({ hasText: /sudah|digunakan|terdaftar/i }).first()).toBeVisible();
    });

    // Input Batas Susut menolak ketikan di luar format 0–100 bertitik: nilai tidak masuk ke field.
    for (const [id, value] of [['KOM-04', '101'], ['KOM-05', '-1'], ['KOM-06', '2,5'], ['KOM-07', 'abc']]) {
        test(`[${id}] input toleransi susut "${value}" ditolak oleh guard input (field tetap kosong)`, async ({ page }) => {
            await openCreateForm(page);
            await page.locator('#default_shrinkage_tolerance').fill(value);

            await expect(page.locator('#default_shrinkage_tolerance')).toHaveValue('');
        });
    }

    test('[KOM-08] toleransi susut batas 0 dan 100 diterima (edge case)', async ({ page }) => {
        for (const value of ['0', '100']) {
            const name = uniqueName(`Batas ${value}`);
            await openCreateForm(page);
            await fillValid(page, name, { tolerance: value });
            await page.getByRole('button', { name: 'Simpan Komoditas' }).click();

            await expect(page).toHaveURL(/\/master\/komoditas$/);
        }
    });

    test('[KOM-09] pencarian memfilter daftar sesuai kata kunci', async ({ page }) => {
        await page.goto('/master/komoditas');
        await page.getByPlaceholder('Cari nama atau SKU komoditas...').fill('Bawang Merah');

        await expect(page.getByRole('row').filter({ hasText: 'Bawang Merah' })).toBeVisible();
        await expect(page.getByRole('row').filter({ hasText: 'Beras Premium' })).toHaveCount(0);
    });

    test('[KOM-10] pencarian tanpa hasil menampilkan keadaan kosong', async ({ page }) => {
        await page.goto('/master/komoditas');
        await page.getByPlaceholder('Cari nama atau SKU komoditas...').fill('zzz-tidak-ada-zzz');

        await expect(page.getByRole('row').filter({ hasText: 'Beras Premium' })).toHaveCount(0);
        await expect(page.getByText(/tidak ditemukan|tidak ada data|belum ada/i).first()).toBeVisible();
    });

    test('[KOM-11] ubah komoditas menyimpan perubahan nama', async ({ page }) => {
        const original = uniqueName('Ubah Awal');
        const renamed = uniqueName('Ubah Akhir');

        await openCreateForm(page);
        await fillValid(page, original);
        await page.getByRole('button', { name: 'Simpan Komoditas' }).click();
        await expect(page).toHaveURL(/\/master\/komoditas$/);

        await search(page, original);
        await openRowMenu(page, original);
        await page.getByRole('menuitem', { name: 'Ubah Komoditas' }).click();

        await page.locator('#name').fill(renamed);
        await page.getByRole('button', { name: 'Simpan Perubahan' }).click();

        await expect(page).toHaveURL(/\/master\/komoditas$/);
        await page.getByPlaceholder('Cari nama atau SKU komoditas...').fill(renamed);
        await expect(page.getByRole('row').filter({ hasText: renamed })).toBeVisible();
    });

    test('[KOM-12] hapus komoditas: batal mempertahankan data, konfirmasi menghapus (soft delete)', async ({ page }) => {
        const name = uniqueName('Hapus Uji');

        await openCreateForm(page);
        await fillValid(page, name);
        await page.getByRole('button', { name: 'Simpan Komoditas' }).click();
        await expect(page).toHaveURL(/\/master\/komoditas$/);

        await search(page, name);
        await openRowMenu(page, name);
        await page.getByRole('menuitem', { name: 'Hapus Komoditas' }).click();
        await page.getByRole('button', { name: 'Batal' }).click();
        await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible();

        await openRowMenu(page, name);
        await page.getByRole('menuitem', { name: 'Hapus Komoditas' }).click();
        await page.getByRole('button', { name: 'Ya, Hapus' }).click();

        await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(0);
    });
});

test.describe('Master Komoditas: pembatasan aksi tulis', () => {
    for (const [id, role] of [['KOM-13', 'owner'], ['KOM-14', 'manajemen'], ['KOM-15', 'purchasing'], ['KOM-16', 'vendor']]) {
        test(`[${id}] ${role} tidak boleh membuat komoditas master (POST ditolak)`, async ({ browser }) => {
            const context = await browser.newContext({ storageState: statePath(role) });
            const page = await context.newPage();

            try {
                await page.goto('/dashboard');
                const token = decodeURIComponent((await context.cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? '');
                const response = await context.request.post(`${BASE_URL}/master/komoditas`, {
                    headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
                    form: { name: `Tidak Boleh ${role}`, unit: 'kg' },
                    maxRedirects: 0,
                });

                expect(response.status()).toBe(403);
            } finally {
                await context.close();
            }
        });
    }
});

test.describe('Master Komoditas: validasi sisi server', () => {
    test.use({ storageState: statePath('superadmin') });

    for (const [id, value] of [['KOM-17', 101], ['KOM-18', -1], ['KOM-19', 'abc']]) {
        test(`[${id}] server menolak toleransi susut ${value} (422) walau UI dilewati`, async ({ page, context }) => {
            await page.goto('/dashboard');
            const token = decodeURIComponent((await context.cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? '');

            const response = await context.request.post(`${BASE_URL}/master/komoditas`, {
                headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
                form: { name: `Server Uji ${id}`, unit: 'kg', default_shrinkage_tolerance: String(value) },
                maxRedirects: 0,
            });

            expect(response.status()).toBe(422);
            expect(JSON.stringify(await response.json())).toMatch(/default_shrinkage_tolerance/);
        });
    }
});
