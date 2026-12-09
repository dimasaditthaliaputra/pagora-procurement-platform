import path from 'node:path';
import { AUTH_DIR } from './env.js';

export const statePath = (role) => path.join(AUTH_DIR, `${role}.json`);
