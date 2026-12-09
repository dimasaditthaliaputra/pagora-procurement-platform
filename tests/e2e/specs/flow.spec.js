import { expect, test } from '@playwright/test';
import path from 'node:path';
import { statePath } from '../support/auth.js';
import { ROOT } from '../support/env.js';
import { confirmDraft, createDraftPo } from '../support/po.js';

const SAMPLE_PDF = path.join(ROOT, 'tests/e2e/fixtures/sample.pdf');

/**
 * Alur transaksi utama (PRD §5.1) dari draf PO sampai invoice siap dibayar, dijalankan lewat UI oleh
 * tiap aktor dengan sesi masing-masing. Test berurutan dan berbagi satu PO; hanya file ini yang berbagi state.
 */
test.describe.serial('Siklus pengadaan end-to-end (PRD §5.1)', () => {
    let poUuid;
    let poNumber;
    let invoiceUuid;
    const contexts = {};
    const pages = {};

    test.beforeAll(async ({ browser }) => {
        for (const role of ['purchasing', 'vendor', 'qc']) {
            contexts[role] = await browser.newContext({ storageState: statePath(role) });
            pages[role] = await contexts[role].newPage();
        }
    });

    test.afterAll(async () => {
        await Promise.all(Object.values(contexts).map((context) => context.close()));
    });

    test('[FLOW-01] Purchasing membuat draf PO dan mengonfirmasinya menjadi Negosiasi', async () => {
        const page = pages.purchasing;
        poUuid = await createDraftPo(page, {
            vendor: 'CV Mitra Agro Sejahtera',
            note: 'Alur E2E lengkap',
            items: [{ commodity: 'Beras Premium', qty: 100, price: 12000 }],
        });
        poNumber = (await page.locator('h1').first().textContent())?.match(/PO-[\w-]+/)?.[0];

        await confirmDraft(page, poUuid);
        await expect(page.getByText('Negosiasi').first()).toBeVisible();
    });

    test('[FLOW-02] Purchasing mengajukan harga, Vendor menyetujui: PO menjadi Disepakati dan terkunci', async () => {
        const purchasing = pages.purchasing;
        await purchasing.goto(`/purchase-order/${poUuid}/negosiasi`);
        await purchasing.getByRole('button', { name: 'Ajukan harga' }).click();
        await purchasing.locator('#offer_amount').fill('12500');
        await purchasing.getByRole('button', { name: 'Kirim tawaran' }).click();
        await expect(purchasing.getByText(/12\.500/).first()).toBeVisible();

        const vendor = pages.vendor;
        await vendor.goto(`/purchase-order/${poUuid}/negosiasi`);
        await vendor.getByRole('button', { name: /Setujui/ }).click();
        await vendor.getByRole('button', { name: 'Ya, setujui' }).click();

        await vendor.goto(`/purchase-order/${poUuid}`);
        await expect(vendor.getByText('Disepakati').first()).toBeVisible();
    });

    test('[FLOW-03] Vendor melaporkan pengiriman: PO menjadi Dalam Pengiriman', async () => {
        const page = pages.vendor;
        await page.goto('/pengiriman/create');
        await page.locator('#purchase_order_uuid').getByRole('combobox').click();
        await page.getByRole('option').first().click();
        await page.locator('#route').click();
        await page.getByRole('option', { name: 'Darat' }).click();
        await page.locator('#estimated_arrival_date').fill(new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10));
        await page.locator('#carrier_name').fill('Truk Uji E2E');
        await page.locator('#vehicle_plate_number').fill('B 1234 E2E');
        await page.getByRole('button', { name: 'Simpan Pengiriman' }).click();
        await page.getByRole('button', { name: 'Ya, Konfirmasi & Simpan' }).click();
        await page.waitForLoadState('networkidle');

        await page.goto(`/purchase-order/${poUuid}`);
        await expect(page.getByText('Dalam Pengiriman').first()).toBeVisible();
    });

    test('[FLOW-04] QC Gudang menyetujui semua item: PO menjadi Diterima', async () => {
        const page = pages.qc;
        await page.goto('/inspeksi-qc/create');
        await page.getByRole('combobox').first().click();
        await page.getByRole('option').first().click();
        await page.locator('#matched_plate_number').fill('B 1234 E2E');
        await page.getByRole('button', { name: 'Disetujui' }).first().click();
        await page.getByRole('button', { name: 'Simpan Form Persetujuan' }).click();
        await page.getByRole('button', { name: 'Ya, Simpan Form Persetujuan' }).click();
        await page.waitForLoadState('networkidle');

        await pages.purchasing.goto(`/purchase-order/${poUuid}`);
        await expect(pages.purchasing.getByText(/Diterima (Gudang|Lengkap)/).first()).toBeVisible();
    });

    test('[FLOW-05] Vendor menerbitkan invoice untuk item lolos QC: PO menjadi Ditagih', async () => {
        const page = pages.vendor;
        await page.goto('/invoice/create');
        await page.getByRole('button').filter({ hasText: /PO-/ }).first().click();
        await page.getByRole('button', { name: /Lanjut Preview/ }).click();

        await page.locator('#nomor_invoice_vendor').fill(`INV-E2E-${Date.now()}`);
        await page.locator('#file_invoice').setInputFiles(SAMPLE_PDF);
        await page.getByRole('button', { name: 'Konfirmasi & Terbitkan Invoice' }).click();

        await expect(page).toHaveURL(/\/invoice\/[0-9a-f-]{36}$/);
        invoiceUuid = page.url().split('/').at(-1);
        await pages.purchasing.goto(`/purchase-order/${poUuid}`);
        await expect(pages.purchasing.getByText('Ditagih').first()).toBeVisible();
    });

    test('[FLOW-06] Purchasing menjalankan 3-Way Matching: invoice Sesuai dan PO Siap Dibayar', async () => {
        const page = pages.purchasing;
        await page.goto(`/verifikasi-tagihan/${invoiceUuid}`);
        await page.getByRole('button', { name: /Eksekusi Verifikasi 3-Way Matching/ }).click();
        await page.getByRole('button', { name: 'Setujui & Tandai Sesuai' }).click();

        await expect(page.getByText('Sesuai').first()).toBeVisible();
        await page.goto(`/purchase-order/${poUuid}`);
        await expect(page.getByText('Siap Dibayar').first()).toBeVisible();
    });
});

// PRD §9.1 menetapkan label UI status `received` = "Diterima Lengkap".
test('[FLOW-07] label UI status PO "received" sesuai PRD §9.1 ("Diterima Lengkap")', async ({ browser }) => {
    const { fixture } = await import('../support/fixtures.js');
    const po = fixture('po', { status: 'received' });
    const context = await browser.newContext({ storageState: statePath('purchasing') });
    const page = await context.newPage();

    try {
        await page.goto(`/purchase-order/${po.uuid}`);
        await expect(page.getByText('Diterima Lengkap').first()).toBeVisible();
    } finally {
        await context.close();
    }
});
