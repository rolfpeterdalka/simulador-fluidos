import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadFile, savePageFile, writeFileAtomic } from '../src/node/index.ts';
import { samplePage } from './fixtures.ts';

let dir = '';
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'sfd-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('gravação atômica (19.7 regra 1)', () => {
  it('grava, verifica, faz cópia de segurança e relê', async () => {
    const path = join(dir, 'pagina.sfdc');
    await writeFile(path, 'versão anterior');
    await savePageFile(path, samplePage(), { verify: true, backup: true });
    expect(await readFile(`${path}.bak`, 'utf8')).toBe('versão anterior');
    const d = await loadFile(path);
    expect(d.kind).toBe('page');
    expect((await readdir(dir)).sort()).toEqual(['pagina.sfdc', 'pagina.sfdc.bak']);
  });

  it('falha na verificação mantém o arquivo anterior e apaga o temporário', async () => {
    const path = join(dir, 'x.sfdc');
    await writeFile(path, 'original');
    await expect(
      writeFileAtomic(path, new TextEncoder().encode('<quebrado'), {
        verify: () => {
          throw new Error('inválido');
        },
      }),
    ).rejects.toThrow('inválido');
    expect(await readFile(path, 'utf8')).toBe('original');
    expect(await readdir(dir)).toEqual(['x.sfdc']);
  });
});
