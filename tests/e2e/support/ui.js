import { expect } from '@playwright/test';

/** Pick an option in the app's searchable Combobox (Popover + cmdk). */
export async function chooseOption(page, trigger, optionName) {
    await trigger.click();
    await page.getByRole('option', { name: optionName, exact: false }).first().click();
}

/** Toast raised through sonner (`notify.*`). */
export function toast(page, text) {
    return page.locator('[data-sonner-toast]').filter({ hasText: text });
}

/** Open the "⋯" row action menu of the table row containing `rowText`. */
export async function openRowMenu(page, rowText) {
    const row = page.getByRole('row').filter({ hasText: rowText });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Buka menu' }).click();
}

export const uniqueName = (prefix) => `${prefix} ${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`;
