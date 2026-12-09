/**
 * Arquivos avulsos que não são documentos (perfis, faixa de opções, símbolos,
 * modelos de relatório): no desktop, pelos diálogos do sistema; no navegador,
 * por download e pelo seletor de arquivos.
 */
import { desktopApi } from '../desktop/api.ts';

export interface AnyFile {
  name: string;
  bytes: Uint8Array;
}

export async function saveAnyFile(bytes: Uint8Array, suggested: string, filter: { name: string; extension: string }): Promise<boolean> {
  const api = desktopApi();
  if (api) {
    const saved = await api.save({ bytes, suggested, filters: [{ name: filter.name, extensions: [filter.extension.replace(/^\./, '')] }], ask: true, backup: false, verify: false, projectFolder: false });
    return saved !== undefined;
  }
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = suggested;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function openAnyFile(filter: { name: string; extension: string }): Promise<AnyFile | undefined> {
  const api = desktopApi();
  if (api) {
    const f = await api.open([{ name: filter.name, extensions: [filter.extension.replace(/^\./, '')] }]);
    return f ? { name: f.name, bytes: f.bytes } : undefined;
  }
  return new Promise((done) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = filter.extension;
    input.onchange = async () => {
      const f = input.files?.[0];
      done(f ? { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) } : undefined);
    };
    input.click();
  });
}
