/**
 * Gravação atômica em disco (19.7, regra 1): só módulos do Node, para o
 * processo principal do aplicativo de desktop poder usá-la sem o resto do
 * pacote. Verificação opcional e cópia de segurança (4.8).
 */
import { randomBytes } from 'node:crypto';
import { copyFile, open, readFile, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

export interface AtomicWriteOptions {
  /** Reler o temporário e conferir antes de renomear ("verificar a gravação", 4.8). */
  verify?: (written: Uint8Array) => void;
  /** Guardar a versão anterior como `<arquivo>.bak` ("criar cópia de segurança", 4.8). */
  backup?: boolean;
}

/** Grava num temporário da mesma pasta e renomeia no fim. */
export async function writeFileAtomic(path: string, bytes: Uint8Array, opts: AtomicWriteOptions = {}): Promise<void> {
  const tmp = join(dirname(path), `.${basename(path)}.${randomBytes(6).toString('hex')}.tmp`);
  try {
    const fh = await open(tmp, 'w');
    try {
      await fh.writeFile(bytes);
      await fh.sync();
    } finally {
      await fh.close();
    }
    if (opts.verify) {
      const back = new Uint8Array(await readFile(tmp));
      if (back.length !== bytes.length || back.some((b, i) => b !== bytes[i])) {
        throw new Error('verificação da gravação falhou: o arquivo relido difere do gravado');
      }
      opts.verify(back);
    }
    if (opts.backup) await copyFile(path, `${path}.bak`).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== 'ENOENT') throw e;
    });
    await rename(tmp, path);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
}
