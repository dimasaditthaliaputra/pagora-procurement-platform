import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { PHP_FLAGS, ROOT, assertIsolated, phpEnv } from './env.js';

/**
 * Create arranged data through the application's own factories (tests/e2e/support/fixture.php).
 * Use this for preconditions; the behaviour under test must still be driven through the UI.
 *
 * @param {string} scenario `baseline` | `po`
 * @param {Record<string, unknown>} [options]
 */
export function fixture(scenario, options = {}) {
    const env = phpEnv();
    assertIsolated(env);

    const stdout = execFileSync('php', [...PHP_FLAGS, path.join(ROOT, 'tests/e2e/support/fixture.php'), scenario, JSON.stringify(options)], {
        cwd: ROOT,
        env,
        encoding: 'utf8',
    });

    return JSON.parse(stdout.trim().split('\n').at(-1));
}
