import { expect } from '@playwright/test';

/** Pick an option of a Combobox wrapped by `#id` (the PO form wraps comboboxes in a focusable div). */
async function pickFromWrapper(page, wrapperId, optionName) {
    await page.locator(`#${wrapperId}`).getByRole('combobox').click();
    await page.getByRole('option', { name: optionName }).first().click();
}

/**
 * Fill and save a purchase order draft as Purchasing/Owner. Resolves with the PO uuid from the redirect.
 * @param {import('@playwright/test').Page} page signed in as a role that may create POs
 * @param {{vendor: string, items: {commodity: string, qty: number|string, price: number|string}[], note?: string}} spec
 */
export async function createDraftPo(page, { vendor, items, note }) {
    await page.goto('/purchase-order/create');
    await pickFromWrapper(page, 'vendor_uuid', vendor);

    for (const [index, item] of items.entries()) {
        if (index > 0) await page.getByRole('button', { name: 'Tambah Baris' }).click();
        await pickFromWrapper(page, `items_${index}_komoditas_uuid`, item.commodity);
        await page.locator(`#items_${index}_jumlah_pesanan`).fill(String(item.qty));
        await page.locator(`#items_${index}_harga_satuan_po`).fill(String(item.price));
    }

    if (note) await page.locator('#catatan').fill(note);

    await page.getByRole('button', { name: 'Simpan Draf' }).click();
    await page.waitForURL(/\/purchase-order\/[0-9a-f-]{36}$/);

    return page.url().split('/').at(-1);
}

/** Confirm a draft from its detail page: draft → negotiation. */
export async function confirmDraft(page, uuid) {
    await page.goto(`/purchase-order/${uuid}`);
    await page.getByRole('button', { name: /Konfirmasi & Negosiasi/ }).click();
    await page.getByRole('button', { name: 'Ya, Ajukan PO' }).click();
    await expect(page.getByRole('link', { name: /Buka Negosiasi/ })).toBeVisible();
}

/** The card (<li>) of one commodity on the negotiation page. */
export const itemCard = (page, commodity) => page.getByRole('listitem').filter({ hasText: commodity }).filter({ has: page.locator('text=/Subtotal|Menunggu|Ajuan/') }).first();
