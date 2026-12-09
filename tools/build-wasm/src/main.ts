/**
 * Compila o núcleo (crate sf-wasm) para wasm32-unknown-unknown em modo
 * release e copia o binário para packages/sim/wasm/sf_core.wasm.
 * Uso: npm run build:wasm
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const target = 'wasm32-unknown-unknown';

// O cargo instalado pelo rustup pode não estar no PATH do terminal.
const env = { ...process.env };
const pathKey = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
env[pathKey] = [join(homedir(), '.cargo', 'bin'), env[pathKey] ?? ''].join(delimiter);

const result = spawnSync('cargo', ['build', '-p', 'sf-wasm', '--target', target, '--release'], { cwd: root, env, stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const built = join(root, 'target', target, 'release', 'sf_wasm.wasm');
const outDir = join(root, 'packages', 'sim', 'wasm');
mkdirSync(outDir, { recursive: true });
const out = join(outDir, 'sf_core.wasm');
copyFileSync(built, out);
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} KiB`);
