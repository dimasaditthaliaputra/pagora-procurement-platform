import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { ACCOUNTS, PASSWORD, STATE_ROLES } from './accounts.js';
import { AUTH_DIR, BASE_URL } from './env.js';
import { statePath } from './auth.js';

/**
 * Logs in once per role through the real login form and stores the session,
 * so specs that are not about authentication start already signed in.
 */
export default async function globalSetup() {
    mkdirSync(AUTH_DIR, { recursive: true });

    const browser = await chromium.launch();

    try {
        for (const role of STATE_ROLES) {
            const context = await browser.newContext({ baseURL: BASE_URL, locale: 'id-ID' });
            const page = await context.newPage();

            await page.goto('/login');
            await page.getByLabel('Email Bisnis').fill(ACCOUNTS[role].email);
            await page.locator('#password').fill(PASSWORD);
            await page.getByRole('button', { name: 'Masuk ke Dashboard' }).click();
            await page.waitForURL('**/dashboard', { timeout: 30_000 });

            await context.storageState({ path: statePath(role) });
            await context.close();
        }
    } finally {
        await browser.close();
    }
}
