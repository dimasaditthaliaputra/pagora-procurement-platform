import { defineConfig, devices } from '@playwright/test';
import { BASE_URL } from './tests/e2e/support/env.js';

export default defineConfig({
    testDir: './tests/e2e/specs',
    outputDir: './tests/e2e/.runtime/test-results',
    globalSetup: './tests/e2e/support/global-setup.js',
    timeout: 45_000,
    expect: { timeout: 10_000 },
    fullyParallel: false,
    // One PHP worker + one SQLite file: parallel browsers would only queue on the server.
    workers: 1,
    retries: 0,
    forbidOnly: !!process.env.CI,
    reporter: [
        ['list'],
        ['html', { outputFolder: 'tests/e2e/.runtime/report', open: 'never' }],
        ['json', { outputFile: 'tests/e2e/.runtime/results.json' }],
    ],
    use: {
        baseURL: BASE_URL,
        locale: 'id-ID',
        timezoneId: 'Asia/Jakarta',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'off',
    },
    webServer: {
        command: 'node tests/e2e/support/serve.js',
        url: `${BASE_URL}/login`,
        reuseExistingServer: false,
        timeout: 180_000,
        stdout: 'pipe',
        stderr: 'pipe',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } }],
});
