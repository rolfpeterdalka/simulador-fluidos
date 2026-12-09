/**
 * Onde os arquivos são lidos e gravados (4.2, 19.7). A interface só fala com
 * o `FileHost`. No navegador: a API de acesso a arquivos, quando existe
 * (grava no mesmo arquivo; a gravação vai para um temporário que só
 * substitui o arquivo ao fechar, como pede 19.7), e senão um campo de
 * arquivo para abrir e um download para gravar. No aplicativo de desktop
 * (D112): diálogos do sistema e gravação atômica pelo processo principal,
 * com a cópia de segurança, a verificação e a pasta por projeto (4.8).
 */
import { FORMAT } from '@sf/document';
import { type DesktopApi, desktopApi, type DesktopFilter, type DesktopFolder, type DesktopRemembered } from '../desktop/api.ts';

/** Arquivo aberto ou gravado: o nome mostrado e o que o host precisa para gravar de novo no mesmo lugar. */
export interface FileRef {
  name: string;
  /** Caminho completo, quando o host sabe (desktop). */
  path?: string;
  /** Alça do arquivo (API de acesso a arquivos do navegador). */
  handle?: unknown;
  /** Data da última gravação conhecida (%PageFileDateTime). */
  modified?: Date;
}

export interface OpenedFile {
  ref: FileRef;
  bytes: Uint8Array;
}

/** Documentos do programa, que ele abre. */
export type DocumentKind = 'page' | 'project' | 'library' | 'frame';
/** Arquivos que a exportação (6.11) e a impressão em arquivo (6.10) gravam. */
export type ExportKind = 'png' | 'jpeg' | 'bmp' | 'tiff' | 'gif' | 'svg' | 'pdf' | 'wmf';
export type FileKind = DocumentKind | ExportKind;

const DOCUMENT_KINDS: readonly DocumentKind[] = ['page', 'project', 'library', 'frame'];

export const KIND_LABEL: Record<FileKind, string> = {
  page: 'Página de circuito',
  project: 'Projeto',
  library: 'Biblioteca de símbolos',
  frame: 'Quadro de desenho',
  png: 'Imagem PNG',
  jpeg: 'Imagem JPEG',
  bmp: 'Imagem BMP',
  tiff: 'Imagem TIFF',
  gif: 'Imagem GIF',
  svg: 'Desenho SVG',
  pdf: 'Documento PDF',
  wmf: 'Metarquivo WMF',
};

export const KIND_EXTENSION: Record<FileKind, string> = {
  page: FORMAT.extensions.page,
  project: FORMAT.extensions.project,
  library: FORMAT.extensions.library,
  frame: FORMAT.extensions.frame,
  png: '.png',
  jpeg: '.jpg',
  bmp: '.bmp',
  tiff: '.tif',
  gif: '.gif',
  svg: '.svg',
  pdf: '.pdf',
  wmf: '.wmf',
};

/** Opções de gravação (4.8) que o host atende conforme `capabilities`. */
export interface SaveOptions {
  /** Guardar a versão anterior como `.bak`. */
  backup?: boolean;
  /** Reler o arquivo gravado e conferir com o que se mandou gravar. */
  verify?: boolean;
  /** Projeto novo: numa pasta com o nome dele. */
  projectFolder?: boolean;
}

/**
 * Pasta de símbolos aberta (4.3): os arquivos de página dela (caminhos
 * relativos em partes) e, se aceita gravação, as operações dentro dela.
 */
export interface SymbolFolder {
  name: string;
  /** Caminho completo (desktop), para lembrar entre as sessões. */
  path?: string;
  writable: boolean;
  dirs: string[][];
  files: { rel: string[]; bytes: Uint8Array }[];
  write(rel: readonly string[], bytes: Uint8Array): Promise<void>;
  /** Para a lixeira do sistema. */
  trash(rel: readonly string[]): Promise<void>;
  rename(rel: readonly string[], to: string): Promise<void>;
  mkdir(rel: readonly string[]): Promise<void>;
}

export interface FileHost {
  /** Escolher e ler um arquivo (Abrir); undefined se cancelado. */
  open(kinds: readonly FileKind[]): Promise<OpenedFile | undefined>;
  /** Escolher e ler vários arquivos (Adicionar símbolos existentes, 4.3); vazio se cancelado. */
  openMany(kinds: readonly FileKind[]): Promise<OpenedFile[]>;
  /** Escolher uma pasta de símbolos (4.3); ausente onde não há acesso a pastas. */
  openFolder?(): Promise<SymbolFolder | undefined>;
  /** Reabrir uma pasta de símbolos lembrada (desktop). */
  readFolder?(path: string): Promise<SymbolFolder | undefined>;
  /** Bibliotecas abertas na sessão anterior (desktop). */
  remembered?(): Promise<DesktopRemembered>;
  remember?(list: DesktopRemembered): void;
  /** Ler um caminho recebido de fora (linha de comando do desktop); só onde há caminhos. */
  read?(path: string): Promise<OpenedFile | undefined>;
  /**
   * Gravar: com `ref` e sem `ask`, no mesmo arquivo; senão pergunta onde
   * (Salvar como). Devolve o arquivo gravado, ou undefined se cancelado.
   */
  save(bytes: Uint8Array, suggested: string, kind: FileKind, ref?: FileRef, ask?: boolean, options?: SaveOptions): Promise<FileRef | undefined>;
  /** Cópia de segurança (.bak) e pasta por projeto novo (4.8): só onde há sistema de arquivos. */
  readonly capabilities: { backup: boolean; folders: boolean; inPlace: boolean };
}

/** Partes da API de acesso a arquivos usadas aqui (Chromium). */
interface PickerType {
  description: string;
  accept: Record<string, string[]>;
}
interface WritableLike {
  write(data: Uint8Array): Promise<void>;
  close(): Promise<void>;
}
interface FileHandleLike {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<WritableLike>;
}
interface DirectoryHandleLike {
  kind: 'directory';
  name: string;
  values(): AsyncIterable<FileHandleLike & { kind: 'file' } | DirectoryHandleLike>;
}
interface PickerWindow {
  showDirectoryPicker?: (o?: { mode?: 'read' | 'readwrite' }) => Promise<DirectoryHandleLike>;
  showOpenFilePicker?: (o: { types: PickerType[]; multiple: boolean; excludeAcceptAllOption: boolean }) => Promise<FileHandleLike[]>;
  showSaveFilePicker?: (o: { types: PickerType[]; suggestedName: string; excludeAcceptAllOption: boolean }) => Promise<FileHandleLike>;
}

/** Extensões aceitas ao abrir: o projeto também pelo modelo de projeto (19.1). */
/** Páginas antigas (`.ct`, 19.1): mesma estrutura de seções, outra geração da raiz; o leitor confere. */
export const OLD_PAGE_EXTENSIONS = ['.ct'] as const;
const openExtensions = (kind: FileKind): string[] =>
  kind === 'project' ? [KIND_EXTENSION.project, FORMAT.extensions.projectTemplate] : kind === 'page' ? [KIND_EXTENSION.page, ...OLD_PAGE_EXTENSIONS] : [KIND_EXTENSION[kind]];

const pickerTypes = (kinds: readonly FileKind[]): PickerType[] => kinds.map((k) => ({ description: KIND_LABEL[k], accept: { 'application/octet-stream': openExtensions(k) } }));

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

/** Nome com a extensão do tipo. */
export function withExtension(name: string, kind: FileKind): string {
  const ext = KIND_EXTENSION[kind];
  return name.toLowerCase().endsWith(ext) ? name : `${name.replace(/\.[^./\\]*$/, '')}${ext}`;
}

/** Host do navegador. */
export function browserHost(): FileHost {
  const w = (typeof window === 'undefined' ? {} : window) as PickerWindow;
  return {
    capabilities: { backup: false, folders: false, inPlace: !!w.showSaveFilePicker },
    async open(kinds) {
      if (w.showOpenFilePicker) {
        try {
          const [handle] = await w.showOpenFilePicker({ types: pickerTypes(kinds), multiple: false, excludeAcceptAllOption: false });
          if (!handle) return undefined;
          const file = await handle.getFile();
          return { ref: { name: file.name, handle, modified: new Date(file.lastModified) }, bytes: new Uint8Array(await file.arrayBuffer()) };
        } catch (e) {
          if (isAbort(e)) return undefined;
          throw e;
        }
      }
      return (await pickWithInput(kinds, false))[0];
    },
    async openMany(kinds) {
      if (w.showOpenFilePicker) {
        try {
          const handles = await w.showOpenFilePicker({ types: pickerTypes(kinds), multiple: true, excludeAcceptAllOption: false });
          return Promise.all(
            handles.map(async (handle) => {
              const file = await handle.getFile();
              return { ref: { name: file.name, handle, modified: new Date(file.lastModified) }, bytes: new Uint8Array(await file.arrayBuffer()) };
            }),
          );
        } catch (e) {
          if (isAbort(e)) return [];
          throw e;
        }
      }
      return pickWithInput(kinds, true);
    },
    ...(w.showDirectoryPicker ? { openFolder: () => browserFolder(w) } : {}),
    async save(bytes, suggested, kind, ref, ask) {
      const name = withExtension(suggested, kind);
      if (w.showSaveFilePicker) {
        try {
          const handle = (!ask && (ref?.handle as FileHandleLike | undefined)) || (await w.showSaveFilePicker({ types: pickerTypes([kind]), suggestedName: name, excludeAcceptAllOption: false }));
          const out = await handle.createWritable();
          await out.write(bytes);
          await out.close();
          return { name: handle.name, handle, modified: new Date() };
        } catch (e) {
          if (isAbort(e)) return undefined;
          // Depois de uma espera longa (exportação), o navegador recusa o diálogo sem um clique recente: baixa o arquivo.
          if (!(e instanceof DOMException && e.name === 'SecurityError')) throw e;
        }
      }
      download(bytes, name);
      return { name, modified: new Date() };
    },
  };
}

/** Sem a API: campo de arquivo escondido. */
function pickWithInput(kinds: readonly FileKind[], multiple: boolean): Promise<OpenedFile[]> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = multiple;
    input.accept = kinds.flatMap(openExtensions).join(',');
    input.addEventListener('change', () => {
      const files = [...(input.files ?? [])];
      Promise.all(files.map(async (file) => ({ ref: { name: file.name, modified: new Date(file.lastModified) }, bytes: new Uint8Array(await file.arrayBuffer()) }))).then(resolve, reject);
    });
    input.addEventListener('cancel', () => resolve([]));
    input.click();
  });
}

const readOnly = () => Promise.reject(new Error('A pasta só pode ser lida.'));

/** Pasta de símbolos no navegador (API de acesso a arquivos): só leitura. */
async function browserFolder(w: PickerWindow): Promise<SymbolFolder | undefined> {
  let root: DirectoryHandleLike;
  try {
    root = await (w.showDirectoryPicker as NonNullable<PickerWindow['showDirectoryPicker']>)({ mode: 'read' });
  } catch (e) {
    if (isAbort(e)) return undefined;
    throw e;
  }
  const dirs: string[][] = [];
  const files: SymbolFolder['files'] = [];
  const visit = async (dir: DirectoryHandleLike, rel: string[]) => {
    const entries = [];
    for await (const e of dir.values()) entries.push(e);
    entries.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
    for (const e of entries) {
      if (e.kind === 'directory') {
        if (rel.length >= 6) continue;
        dirs.push([...rel, e.name]);
        await visit(e, [...rel, e.name]);
      } else if (e.name.toLowerCase().endsWith(FORMAT.extensions.page) && files.length < 2000) {
        files.push({ rel: [...rel, e.name], bytes: new Uint8Array(await (await e.getFile()).arrayBuffer()) });
      }
    }
  };
  await visit(root, []);
  return { name: root.name, writable: false, dirs, files, write: readOnly, trash: readOnly, rename: readOnly, mkdir: readOnly };
}

function download(bytes: Uint8Array, name: string): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Host do aplicativo de desktop: tudo pelo processo principal (D112). */
export function desktopHost(api: DesktopApi): FileHost {
  const filters = (kinds: readonly FileKind[], opening: boolean): DesktopFilter[] =>
    kinds.map((k) => ({ name: KIND_LABEL[k], extensions: (opening ? openExtensions(k) : [KIND_EXTENSION[k]]).map((e) => e.slice(1)) }));
  const refOf = (f: { path: string; name: string; modified: number }): FileRef => ({ name: f.name, path: f.path, modified: new Date(f.modified) });
  return {
    capabilities: { backup: true, folders: true, inPlace: true },
    async open(kinds) {
      const f = await api.open(filters(kinds, true));
      return f && { ref: refOf(f), bytes: f.bytes };
    },
    async read(path) {
      const f = await api.read(path);
      return f && { ref: refOf(f), bytes: f.bytes };
    },
    async openMany(kinds) {
      return (await api.openMany(filters(kinds, true))).map((f) => ({ ref: refOf(f), bytes: f.bytes }));
    },
    async openFolder() {
      const f = await api.openFolder([FORMAT.extensions.page.slice(1)]);
      return f && desktopFolder(api, f);
    },
    async readFolder(path) {
      const f = await api.readFolder(path, [FORMAT.extensions.page.slice(1)]);
      return f && desktopFolder(api, f);
    },
    remembered: () => api.remembered(),
    remember: (list) => api.remember(list),
    async save(bytes, suggested, kind, ref, ask, options = {}) {
      const saved = await api.save({
        bytes,
        suggested: withExtension(suggested, kind),
        filters: filters([kind], false),
        ...(ref?.path ? { path: ref.path } : {}),
        ask: ask === true || !ref?.path,
        backup: options.backup === true,
        verify: options.verify === true,
        projectFolder: kind === 'project' && options.projectFolder === true && !ref?.path,
      });
      return saved && refOf(saved);
    },
  };
}

/** Pasta de símbolos do desktop: as mudanças passam pelo processo principal, que confere se ficam dentro dela. */
function desktopFolder(api: DesktopApi, f: DesktopFolder): SymbolFolder {
  const run = async (ok: Promise<boolean>, what: string) => {
    if (!(await ok)) throw new Error(`Não foi possível ${what} na pasta ${f.name}.`);
  };
  return {
    name: f.name,
    path: f.path,
    writable: f.writable,
    dirs: f.dirs,
    files: f.files,
    write: (rel, bytes) => run(api.folderOp({ op: 'write', root: f.path, rel: [...rel], bytes }), 'gravar'),
    trash: (rel) => run(api.folderOp({ op: 'trash', root: f.path, rel: [...rel] }), 'excluir'),
    rename: (rel, to) => run(api.folderOp({ op: 'rename', root: f.path, rel: [...rel], to }), 'renomear'),
    mkdir: (rel) => run(api.folderOp({ op: 'mkdir', root: f.path, rel: [...rel] }), 'criar a pasta'),
  };
}

/** O host do ambiente: o do desktop quando o preload expôs a ponte, senão o do navegador. */
export function defaultHost(): FileHost {
  const api = desktopApi();
  return api ? desktopHost(api) : browserHost();
}

/** Tipo pelo nome do arquivo; páginas da referência e projetos antigos pela raiz (19.1). */
export function kindOfName(name: string): DocumentKind | undefined {
  const lower = name.toLowerCase();
  for (const k of DOCUMENT_KINDS) if (lower.endsWith(KIND_EXTENSION[k])) return k;
  if (lower.endsWith(FORMAT.extensions.projectTemplate)) return 'project';
  return undefined;
}
