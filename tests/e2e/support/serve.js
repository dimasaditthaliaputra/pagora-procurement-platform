import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AUTH_DIR, PHP_FLAGS, PORT, ROOT, RUNTIME_DIR, SQLITE_PATH, STORAGE_DIR, assertIsolated, phpEnv } from './env.js';

/**
 * Playwright `webServer` entry point: build a clean, isolated database, then serve the app.
 * Preparation lives here (not in globalSetup) because the server must not start on an empty database.
 */
const env = phpEnv();
assertIsolated(env);

if (!existsSync(path.join(ROOT, 'public/build/manifest.json'))) {
    console.error('public/build/manifest.json not found. Run `npm run build` before the E2E suite.');
    process.exit(1);
}

// Own docroot: `public/` mirrored by symlinks, minus `hot` and `index.php`. A running Vite dev server (public/hot)
// would otherwise make the app load assets from it; the E2E run must use the built assets.
const docroot = path.join(RUNTIME_DIR, 'public');
rmSync(docroot, { recursive: true, force: true });
mkdirSync(docroot, { recursive: true });
for (const entry of readdirSync(path.join(ROOT, 'public'))) {
    if (!['hot', 'index.php', 'storage', '.DS_Store'].includes(entry)) {
        symlinkSync(path.join(ROOT, 'public', entry), path.join(docroot, entry));
    }
}
copyFileSync(path.join(import.meta.dirname, 'index.php'), path.join(docroot, 'index.php'));

rmSync(AUTH_DIR, { recursive: true, force: true });
rmSync(SQLITE_PATH, { force: true });
rmSync(path.join(STORAGE_DIR, 'logs/laravel.log'), { force: true });
rmSync(path.join(STORAGE_DIR, 'app'), { recursive: true, force: true });
writeFileSync(SQLITE_PATH, '');

const migrate = spawnSync('php', [...PHP_FLAGS, 'artisan', 'migrate:fresh', '--database=sqlite', '--seed', '--force', '--no-interaction'], {
    cwd: ROOT,
    env,
    stdio: 'inherit',
});

if (migrate.status !== 0) {
    console.error('E2E database preparation failed.');
    process.exit(migrate.status ?? 1);
}

const baseline = spawnSync('php', [...PHP_FLAGS, 'tests/e2e/support/fixture.php', 'baseline'], { cwd: ROOT, env, stdio: 'inherit' });

if (baseline.status !== 0) {
    console.error('E2E baseline fixture failed.');
    process.exit(baseline.status ?? 1);
}

const router = path.join(ROOT, 'vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php');
const server = spawn('php', [...PHP_FLAGS, '-S', `127.0.0.1:${PORT}`, router], {
    cwd: docroot,
    env,
    stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(signal, () => server.kill(signal));
}

server.on('exit', (code) => process.exit(code ?? 0));
