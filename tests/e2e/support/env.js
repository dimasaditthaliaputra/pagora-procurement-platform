import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../../..');
export const RUNTIME_DIR = path.join(ROOT, 'tests/e2e/.runtime');
export const SQLITE_PATH = path.join(RUNTIME_DIR, 'e2e.sqlite');
export const STORAGE_DIR = path.join(RUNTIME_DIR, 'storage');
export const LARAVEL_LOG = path.join(STORAGE_DIR, 'logs/laravel.log');
export const AUTH_DIR = path.join(RUNTIME_DIR, 'auth');

export const PORT = process.env.E2E_PORT ?? '8100';
export const BASE_URL = `http://127.0.0.1:${PORT}`;

for (const dir of ['logs', 'framework/cache', 'framework/sessions', 'framework/views', 'app/public']) {
    mkdirSync(path.join(STORAGE_DIR, dir), { recursive: true });
}

/** Laravel reads LARAVEL_STORAGE_PATH from $_ENV, which php.ini setups without "E" in variables_order leave empty. */
export const PHP_FLAGS = ['-d', 'variables_order=EGPCS'];

/**
 * Environment for every PHP process started by the E2E suite (server, migrate, fixtures).
 *
 * Laravel still reads the developer `.env` (it holds SMTP, R2, Midtrans and DB credentials), but real
 * process variables win over it. Every setting that could reach an external system or the developer
 * database is therefore pinned here. `assertIsolated()` re-checks the result before anything destructive runs.
 */
export function phpEnv() {
    // A fresh key per run: nothing in the suite depends on a fixed secret.
    process.env.E2E_APP_KEY ??= `base64:${randomBytes(32).toString('base64')}`;

    return {
        ...process.env,
        APP_ENV: 'testing', // demo seeders only run on local/testing
        APP_DEBUG: 'false',
        APP_KEY: process.env.E2E_APP_KEY,
        APP_URL: BASE_URL,
        LARAVEL_STORAGE_PATH: STORAGE_DIR, // logs (OTP mails), compiled views and uploads stay out of ./storage
        DB_CONNECTION: 'sqlite',
        DB_DATABASE: SQLITE_PATH,
        DB_URL: '',
        DB_FOREIGN_KEYS: 'true',
        SESSION_DRIVER: 'database',
        SESSION_SECURE_COOKIE: 'false',
        CACHE_STORE: 'database',
        QUEUE_CONNECTION: 'sync',
        MAIL_MAILER: 'log',
        LOG_CHANNEL: 'single',
        LOG_STACK: 'single',
        LOG_LEVEL: 'debug',
        UPLOAD_STORAGE: 'local',
        FILESYSTEM_DISK: 'local',
        BCRYPT_ROUNDS: '4',
        // External integrations are cut off: no price service, fake Midtrans and Google credentials.
        PRICE_SERVICE_URL: '',
        PRICE_SERVICE_API_KEY: '',
        MIDTRANS_MERCHANT_ID: 'e2e-disabled',
        MIDTRANS_CLIENT_KEY: 'e2e-disabled',
        MIDTRANS_SERVER_KEY: 'e2e-disabled',
        MIDTRANS_IS_PRODUCTION: 'false',
        GOOGLE_CLIENT_ID: 'e2e-disabled',
        GOOGLE_CLIENT_SECRET: 'e2e-disabled',
        PHP_CLI_SERVER_WORKERS: '1',
        PAGORA_E2E: '1',
    };
}

/** Refuse to continue unless the PHP environment cannot touch anything but the throwaway SQLite file. */
export function assertIsolated(env = phpEnv()) {
    const problems = [];

    if (env.DB_CONNECTION !== 'sqlite') problems.push('DB_CONNECTION must be sqlite');
    if (!env.DB_DATABASE.startsWith(RUNTIME_DIR + path.sep)) problems.push('DB_DATABASE must live under tests/e2e/.runtime');
    if (env.UPLOAD_STORAGE !== 'local') problems.push('UPLOAD_STORAGE must be local');
    if (env.MAIL_MAILER !== 'log') problems.push('MAIL_MAILER must be log');
    if (env.LARAVEL_STORAGE_PATH !== STORAGE_DIR) problems.push('LARAVEL_STORAGE_PATH must be tests/e2e/.runtime/storage');
    if (env.APP_ENV === 'production') problems.push('APP_ENV must not be production');

    if (problems.length > 0) {
        throw new Error(`E2E isolation check failed:\n - ${problems.join('\n - ')}`);
    }
}
