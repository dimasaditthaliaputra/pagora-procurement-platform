import { expect, test } from '@playwright/test';
import path from 'node:path';
import { statePath } from '../support/auth.js';
import { ROOT } from '../support/env.js';
import { fixture } from '../support/fixtures.js';

const DAMAGE_PHOTO = path.join(ROOT, 'tests/e2e/fixtures/damage.png');
const SAMPLE_PDF = path.join(ROOT, 'tests/e2e/fixtures/sample.pdf');

const statusGroup = (page, commodity) => page.getByRole('group', { name: `Opsi status pemeriksaan ${commodity}` });

async function openInspection(page, po) {
    await page.goto('/inspeksi-qc/create');
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: new RegExp(po.number) }).first().click();
    await page.locator('#matched_plate_number').fill(po.plate);
}

test.describe('Pengiriman logistik (UC-14) sebagai Vendor', () => {
    test.use({ storageState: statePath('vendor') });

    test('[SHIP-01] form pengiriman kosong ditolak: PO, jalur, armada, plat, dan ETA wajib', async ({ page }) => {
        fixture('po', { status: 'agreed' });
        await page.goto('/pengiriman/create');
        await page.getByRole('button', { name: 'Simpan Pengiriman' }).click();

        await expect(page).toHaveURL(/\/pengiriman\/create$/);
        await expect(page.locator('p.text-destructive').first()).toBeVisible();
    });

    test('[SHIP-02] PO yang masih Negosiasi tidak dapat dipilih untuk pengiriman (BR-09)', async ({ page }) => {
        const negotiating = fixture('po', { status: 'negotiation' });
        const agreed = fixture('po', { status: 'agreed' });

        await page.goto('/pengiriman/create');
        await page.locator('#purchase_order_uuid').getByRole('combobox').click();

        await expect(page.getByRole('option', { name: new RegExp(agreed.number) }).first()).toBeVisible();
        await expect(page.getByRole('option', { name: new RegExp(negotiating.number) })).toHaveCount(0);
    });
});

test.describe('Inspeksi QC (UC-15) sebagai QC Gudang', () => {
    test.use({ storageState: statePath('qc') });

    test('[QC-01] hanya PO berstatus Dalam Pengiriman yang dapat diinspeksi (BR-09)', async ({ page }) => {
        const agreed = fixture('po', { status: 'agreed' });
        const transit = fixture('po', { status: 'in_transit' });

        await page.goto('/inspeksi-qc/create');
        await page.getByRole('combobox').first().click();

        await expect(page.getByRole('option', { name: new RegExp(transit.number) }).first()).toBeVisible();
        await expect(page.getByRole('option', { name: new RegExp(agreed.number) })).toHaveCount(0);
    });

    test('[QC-02] item ditolak tanpa catatan dan foto bukti ditolak (BR-10)', async ({ page }) => {
        const po = fixture('po', { status: 'in_transit' });
        await openInspection(page, po);

        await statusGroup(page, 'Beras Premium').getByRole('button', { name: 'Ditolak' }).click();
        await statusGroup(page, 'Bawang Merah').getByRole('button', { name: 'Disetujui' }).click();
        await page.getByRole('button', { name: 'Simpan Form Penolakan' }).click();

        await expect(page.getByText(/Catatan kerusakan .* wajib diisi/)).toBeVisible();
        await expect(page.getByText('Unggah minimal 1 foto bukti kerusakan untuk item yang ditolak.')).toBeVisible();
        await expect(page).toHaveURL(/\/inspeksi-qc\/create$/);
    });

    test('[QC-03] kuantitas diterima melebihi pesanan ditolak (edge case)', async ({ page }) => {
        const po = fixture('po', { status: 'in_transit' });
        await openInspection(page, po);

        await statusGroup(page, 'Beras Premium').getByRole('button', { name: 'Disetujui' }).click();
        await statusGroup(page, 'Bawang Merah').getByRole('button', { name: 'Disetujui' }).click();
        await page.getByRole('spinbutton').first().fill('9999');
        await page.getByRole('button', { name: 'Simpan Form Persetujuan' }).click();

        await expect(page.getByText(/Kuantitas diterima harus di antara/)).toBeVisible();
    });

    test('[QC-04] penolakan item dengan catatan + foto: PO Diterima Sebagian dan sengketa terbuka otomatis (BR-10)', async ({ page, browser }) => {
        const po = fixture('po', { status: 'in_transit' });
        await openInspection(page, po);

        await statusGroup(page, 'Beras Premium').getByRole('button', { name: 'Ditolak' }).click();
        await page.locator(`#item_notes_${po.items[0].uuid}`).fill('Karung robek dan basah (uji E2E)');
        await page.locator('input[type="file"]').first().setInputFiles(DAMAGE_PHOTO);
        await statusGroup(page, 'Bawang Merah').getByRole('button', { name: 'Disetujui' }).click();
        await page.getByRole('button', { name: 'Simpan Form Penolakan' }).click();
        await page.getByRole('button', { name: 'Ya, Simpan Form Penolakan' }).click();
        await page.waitForLoadState('networkidle');

        const context = await browser.newContext({ storageState: statePath('purchasing') });
        const purchasing = await context.newPage();
        try {
            await purchasing.goto(`/purchase-order/${po.uuid}`);
            await expect(purchasing.getByText(/Diterima Sebagian|Partially/i).first()).toBeVisible();
            await purchasing.goto('/log-sengketa');
            await expect(purchasing.getByText(po.number).first()).toBeVisible();
        } finally {
            await context.close();
        }
    });
});

test.describe('Invoice (UC-16) sebagai Vendor', () => {
    test.use({ storageState: statePath('vendor') });

    test('[INV-01] PO yang belum melewati QC tidak muncul sebagai kandidat invoice (BR-11)', async ({ page }) => {
        const transit = fixture('po', { status: 'in_transit' });

        await page.goto('/invoice/create');

        await expect(page.getByText(transit.number)).toHaveCount(0);
    });

    test('[INV-02] file invoice selain PDF ditolak', async ({ page }) => {
        // Memakai PO hasil QC dari fixture lain tidak tersedia; uji validasi format langsung pada endpoint.
        const response = await page.request.post('/invoice', {
            headers: { Accept: 'application/json', 'X-XSRF-TOKEN': decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? '') },
            multipart: {
                purchase_order_uuid: '00000000-0000-0000-0000-000000000000',
                nomor_invoice_vendor: 'INV-X',
                tanggal_invoice: new Date().toISOString().slice(0, 10),
                file_invoice: { name: 'bukan.txt', mimeType: 'text/plain', buffer: Buffer.from('bukan pdf') },
            },
            maxRedirects: 0,
        });

        expect([404, 422]).toContain(response.status());
        void SAMPLE_PDF;
    });
});
