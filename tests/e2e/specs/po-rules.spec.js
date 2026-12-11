import { expect, request as playwrightRequest, test } from '@playwright/test';
import { statePath } from '../support/auth.js';
import { BASE_URL } from '../support/env.js';
import { fixture } from '../support/fixtures.js';

const negotiationUrl = (uuid) => `/purchase-order/${uuid}/negosiasi`;

async function asRole(browser, role) {
    const context = await browser.newContext({ storageState: statePath(role) });
    return { context, page: await context.newPage() };
}

test.describe('Negosiasi PO per item (UC-12, UC-13, BR-05..08)', () => {
    test('[NEG-01] penawaran bolak-balik: Purchasing ajukan, Vendor tawar lain, Purchasing setujui tawaran Vendor', async ({ browser }) => {
        const po = fixture('po', { status: 'negotiation' });
        const purchasing = await asRole(browser, 'purchasing');
        const vendor = await asRole(browser, 'vendor');

        try {
            const card = (page) => page.getByRole('listitem').filter({ hasText: 'Beras Premium' }).first();

            await purchasing.page.goto(negotiationUrl(po.uuid));
            await card(purchasing.page).getByRole('button', { name: /Ajukan (harga|ulang)/ }).click();
            await purchasing.page.locator('#offer_amount').fill('12000');
            await purchasing.page.getByRole('button', { name: 'Kirim tawaran' }).click();

            await vendor.page.goto(negotiationUrl(po.uuid));
            await card(vendor.page).getByRole('button', { name: 'Ajukan harga lain' }).click();
            await vendor.page.locator('#offer_amount').fill('13000');
            await vendor.page.getByRole('button', { name: 'Kirim tawaran' }).click();

            await purchasing.page.goto(negotiationUrl(po.uuid));
            await card(purchasing.page).getByRole('button', { name: /Setujui/ }).click();
            await purchasing.page.getByRole('button', { name: 'Ya, setujui' }).click();

            await expect(card(purchasing.page).getByText('Disepakati').first()).toBeVisible();
            await expect(card(purchasing.page).getByText(/13\.000/).first()).toBeVisible();
        } finally {
            await purchasing.context.close();
            await vendor.context.close();
        }
    });

    test('[NEG-02] tawaran bernilai 0 ditolak (edge case)', async ({ browser }) => {
        const po = fixture('po', { status: 'negotiation' });
        const purchasing = await asRole(browser, 'purchasing');

        try {
            await purchasing.page.goto(negotiationUrl(po.uuid));
            await purchasing.page.getByRole('button', { name: /Ajukan (harga|ulang)/ }).first().click();
            await purchasing.page.locator('#offer_amount').fill('0');
            await purchasing.page.getByRole('button', { name: 'Kirim tawaran' }).click();

            await expect(purchasing.page.locator('p.text-destructive').first()).toBeVisible();
            await expect(purchasing.page.locator('#offer_amount')).toBeVisible();
        } finally {
            await purchasing.context.close();
        }
    });

    test('[NEG-03] mengeluarkan item yang gagal sepakat tidak membatalkan PO (BR-06)', async ({ browser }) => {
        const po = fixture('po', { status: 'negotiation' });
        const purchasing = await asRole(browser, 'purchasing');

        try {
            await purchasing.page.goto(negotiationUrl(po.uuid));
            const card = purchasing.page.getByRole('listitem').filter({ hasText: 'Bawang Merah' }).first();
            await card.getByRole('button', { name: 'Keluarkan' }).click();
            await purchasing.page.getByRole('button', { name: 'Ya, keluarkan' }).click();

            await expect(card.getByText('Dikeluarkan').first()).toBeVisible();
            await purchasing.page.goto(`/purchase-order/${po.uuid}`);
            await expect(purchasing.page.getByText('Negosiasi').first()).toBeVisible();
            await expect(purchasing.page.getByText('Dibatalkan')).toHaveCount(0);
        } finally {
            await purchasing.context.close();
        }
    });

    test('[NEG-04] membatalkan PO saat negosiasi mengubah status menjadi Dibatalkan', async ({ browser }) => {
        const po = fixture('po', { status: 'negotiation' });
        const purchasing = await asRole(browser, 'purchasing');

        try {
            await purchasing.page.goto(negotiationUrl(po.uuid));
            await purchasing.page.getByRole('button', { name: 'Batalkan PO' }).click();
            await purchasing.page.locator('#alasan_pembatalan').fill('Anggaran dipotong (uji E2E)');
            await purchasing.page.getByRole('button', { name: 'Ya, batalkan PO' }).click();

            await purchasing.page.goto(`/purchase-order/${po.uuid}`);
            await expect(purchasing.page.getByText('Dibatalkan').first()).toBeVisible();
        } finally {
            await purchasing.context.close();
        }
    });

    test('[NEG-05] chat negosiasi menjadi hanya-baca setelah PO Disepakati (BR-08)', async ({ browser }) => {
        const po = fixture('po', { status: 'agreed' });
        const vendor = await asRole(browser, 'vendor');

        try {
            await vendor.page.goto(negotiationUrl(po.uuid));

            await expect(vendor.page.getByPlaceholder(/Tulis pesan/)).toHaveCount(0);
            await expect(vendor.page.getByRole('button', { name: 'Kirim pesan' })).toHaveCount(0);
        } finally {
            await vendor.context.close();
        }
    });

    test('[NEG-06] log negosiasi hanya menerima penawaran item dan catatan penawaran tampil di pihak lawan', async ({ browser }) => {
        const po = fixture('po', { status: 'negotiation' });
        const purchasing = await asRole(browser, 'purchasing');
        const vendor = await asRole(browser, 'vendor');

        try {
            await purchasing.page.goto(negotiationUrl(po.uuid));
            await expect(purchasing.page.getByPlaceholder(/Tulis pesan/)).toHaveCount(0);
            await expect(purchasing.page.getByRole('button', { name: 'Kirim pesan' })).toHaveCount(0);

            const card = purchasing.page.getByRole('listitem').filter({ hasText: 'Beras Premium' }).first();
            await card.getByRole('button', { name: /Ajukan (harga|ulang)/ }).click();
            await purchasing.page.locator('#offer_amount').fill('12500');
            await purchasing.page.locator('#offer_message').fill('Mohon kirim sampel dulu (uji E2E)');
            await purchasing.page.getByRole('button', { name: 'Kirim tawaran' }).click();

            await vendor.page.goto(negotiationUrl(po.uuid));
            await expect(vendor.page.getByText('Mohon kirim sampel dulu (uji E2E)')).toBeVisible();
        } finally {
            await purchasing.context.close();
            await vendor.context.close();
        }
    });
});

test.describe('Kerahasiaan Harga Pagu & isolasi vendor (BR-02, NFR-02)', () => {
    test('[PORULE-01] Vendor tidak melihat Harga Pagu maupun estimasi anggaran di UI', async ({ browser }) => {
        const po = fixture('po', { status: 'negotiation' });
        const vendor = await asRole(browser, 'vendor');

        try {
            for (const url of [`/purchase-order/${po.uuid}`, negotiationUrl(po.uuid)]) {
                await vendor.page.goto(url);
                await expect(vendor.page.getByText('Harga Pagu')).toHaveCount(0);
                await expect(vendor.page.getByText('Estimasi anggaran')).toHaveCount(0);
            }
        } finally {
            await vendor.context.close();
        }
    });

    test('[PORULE-02] respons server ke Vendor tidak memuat data Harga Pagu/estimasi (payload Inertia)', async () => {
        const po = fixture('po', { status: 'negotiation' });
        const api = await playwrightRequest.newContext({ baseURL: BASE_URL, storageState: statePath('vendor') });

        try {
            for (const url of [`/purchase-order/${po.uuid}`, negotiationUrl(po.uuid)]) {
                const body = await (await api.get(url)).text();
                // Fixture memberi Harga Pagu acuan 7654321 dan estimasi 12500/29000; nilai itu tidak boleh sampai ke Vendor.
                expect(body, url).not.toContain('7654321');
                expect(body, url).not.toMatch(/ceiling_price|estimated_unit_price|prediksi_harga/);
            }
        } finally {
            await api.dispose();
        }
    });

    test('[PORULE-03] Vendor lain tidak dapat membuka PO milik vendor berbeda', async () => {
        const po = fixture('po', { status: 'negotiation' }); // milik vendor1
        const api = await playwrightRequest.newContext({ baseURL: BASE_URL, storageState: statePath('vendor2') });

        try {
            for (const url of [`/purchase-order/${po.uuid}`, negotiationUrl(po.uuid)]) {
                const response = await api.get(url, { maxRedirects: 0, headers: { Accept: 'application/json' } });
                expect(response.status(), url).not.toBe(200);
            }
        } finally {
            await api.dispose();
        }
    });

    test('[PORULE-04] Vendor lain tidak dapat menawar atau menyetujui item PO yang bukan miliknya', async ({ page, context }) => {
        const po = fixture('po', { status: 'negotiation' });
        const owner = await playwrightRequest.newContext({ baseURL: BASE_URL, storageState: statePath('vendor2') });

        try {
            await page.goto('/dashboard'); // dummy to keep fixtures isolated from the default context
            const cookies = JSON.parse(JSON.stringify((await owner.storageState()).cookies));
            const token = decodeURIComponent(cookies.find((c) => c.name === 'XSRF-TOKEN')?.value ?? '');
            const response = await owner.post(`${negotiationUrl(po.uuid)}/item/${po.items[0].uuid}/tawar`, {
                headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
                form: { offer_amount: '1000' },
                maxRedirects: 0,
            });

            expect([403, 404]).toContain(response.status());
        } finally {
            await owner.dispose();
        }
    });
});
