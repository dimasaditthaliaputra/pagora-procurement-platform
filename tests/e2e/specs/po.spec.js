import { expect, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { fixture } from '../support/fixtures.js';
import { confirmDraft, createDraftPo } from '../support/po.js';

const VENDOR = 'CV Mitra Agro Sejahtera';

test.describe('Purchase Order: draf (UC-12) sebagai Purchasing', () => {
    test.use({ storageState: statePath('purchasing') });

    test('[PO-01] buat draf PO multi-item: tersimpan berstatus Draft dengan total benar', async ({ page }) => {
        const uuid = await createDraftPo(page, {
            vendor: VENDOR,
            note: 'Draf uji PO-01',
            items: [
                { commodity: 'Beras Premium', qty: 100, price: 12500 },
                { commodity: 'Bawang Merah', qty: 50, price: 29000 },
            ],
        });

        expect(uuid).toMatch(/^[0-9a-f-]{36}$/);
        await expect(page.getByText('Draft').first()).toBeVisible();
        await expect(page.getByText('Beras Premium').first()).toBeVisible();
        await expect(page.getByText('Bawang Merah').first()).toBeVisible();
        // 100 × 12.500 + 50 × 29.000 = 2.700.000
        await expect(page.getByText(/2\.700\.000/).first()).toBeVisible();
    });

    test('[PO-02] form kosong ditolak: vendor dan minimal satu komoditas wajib', async ({ page }) => {
        await page.goto('/purchase-order/create');
        await page.getByRole('button', { name: 'Simpan Draf' }).click();

        await expect(page).toHaveURL(/\/purchase-order\/create$/);
        await expect(page.getByText('Vendor wajib dipilih.')).toBeVisible();
    });

    test('[PO-03] kuantitas 0 dan harga 0 ditolak (edge case)', async ({ page }) => {
        await page.goto('/purchase-order/create');
        await page.locator('#vendor_uuid').getByRole('combobox').click();
        await page.getByRole('option', { name: VENDOR }).first().click();
        await page.locator('#items_0_komoditas_uuid').getByRole('combobox').click();
        await page.getByRole('option', { name: 'Beras Premium' }).first().click();
        await page.locator('#items_0_jumlah_pesanan').fill('0');
        await page.locator('#items_0_harga_satuan_po').fill('0');
        await page.getByRole('button', { name: 'Simpan Draf' }).click();

        await expect(page.getByText('Kuantitas harus lebih dari 0.')).toBeVisible();
        await expect(page.getByText('Harga harus lebih dari 0.')).toBeVisible();
        await expect(page).toHaveURL(/\/purchase-order\/create$/);
    });

    test('[PO-04] komoditas yang sama di dua baris ditolak', async ({ page }) => {
        await page.goto('/purchase-order/create');
        await page.locator('#vendor_uuid').getByRole('combobox').click();
        await page.getByRole('option', { name: VENDOR }).first().click();
        for (const index of [0, 1]) {
            if (index === 1) await page.getByRole('button', { name: 'Tambah Baris' }).click();
            await page.locator(`#items_${index}_komoditas_uuid`).getByRole('combobox').click();
            await page.getByRole('option', { name: 'Beras Premium' }).first().click();
            await page.locator(`#items_${index}_jumlah_pesanan`).fill('10');
            await page.locator(`#items_${index}_harga_satuan_po`).fill('12000');
        }
        await page.getByRole('button', { name: 'Simpan Draf' }).click();

        await expect(page.getByText('Komoditas sudah ada di baris lain.')).toBeVisible();
    });

    test('[PO-05] vendor yang kemitraannya belum disepakati (pending) tidak dapat dipilih (BR-03)', async ({ page }) => {
        await page.goto('/purchase-order/create');
        await page.locator('#vendor_uuid').getByRole('combobox').click();

        await expect(page.getByRole('option', { name: VENDOR }).first()).toBeVisible();
        await expect(page.getByRole('option', { name: /Berkah Tani/ })).toHaveCount(0);
    });

    test('[PO-06] ubah draf: perubahan kuantitas tersimpan', async ({ page }) => {
        const po = fixture('po', { status: 'draft', note: 'Draf untuk diubah' });

        await page.goto(`/purchase-order/${po.uuid}/edit`);
        await page.locator('#items_0_jumlah_pesanan').fill('777');
        await page.getByRole('button', { name: 'Simpan Perubahan' }).click();

        await page.goto(`/purchase-order/${po.uuid}`);
        await expect(page.getByText('777').first()).toBeVisible();
    });

    test('[PO-07] hapus draf (soft delete): PO hilang dari daftar', async ({ page }) => {
        const po = fixture('po', { status: 'draft', note: 'Draf untuk dihapus' });

        await page.goto(`/purchase-order/${po.uuid}`);
        await page.getByRole('button', { name: 'Hapus Draf' }).click();
        await page.getByRole('button', { name: /Ya, Hapus|Hapus/ }).last().click();

        await expect(page).toHaveURL(/\/purchase-order$/);
        await page.goto(`/purchase-order/${po.uuid}`);
        await expect(page.getByText(po.number)).toHaveCount(0);
    });

    test('[PO-08] konfirmasi draf mengubah status ke Negosiasi dan draf tidak dapat diubah lagi (BR-04)', async ({ page }) => {
        const po = fixture('po', { status: 'draft' });

        await confirmDraft(page, po.uuid);
        await expect(page.getByText('Negosiasi').first()).toBeVisible();
        await expect(page.getByRole('button', { name: 'Hapus Draf' })).toHaveCount(0);

        const edit = await page.request.get(`/purchase-order/${po.uuid}/edit`, { maxRedirects: 0 });
        expect(edit.status()).not.toBe(200);
    });
});
