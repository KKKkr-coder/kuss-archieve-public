import fs from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const isLocal = process.argv.includes('--local');
const localPath = resolve(import.meta.dirname, '..', 'cloudflare.local.json');
let dbId = process.env.D1_DATABASE_ID || '';

if (!dbId && fs.existsSync(localPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(localPath, 'utf8'));
    dbId = parsed.d1DatabaseId || '';
  } catch {
    // ignore
  }
}

if (!dbId) {
  console.error('Missing d1DatabaseId in cloudflare.local.json or D1_DATABASE_ID env var.');
  process.exit(1);
}

const args = ['d1', 'migrations', 'apply', dbId, '--dir', './migrations'];
if (isLocal) args.push('--local');

const cmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const res = spawnSync(cmd, ['cf', ...args], { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(res.status ?? 1);
