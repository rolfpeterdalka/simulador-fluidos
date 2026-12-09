/**
 * Processo principal do aplicativo de desktop (D112). Uma janela com a
 * interface servida pelo protocolo próprio `app://bundle/` (módulos, Web
 * Workers e o WebAssembly carregam como de um servidor, sem `file://`);
 * diálogos e gravação de arquivos (atômica, com cópia de segurança e
 * verificação, 19.7 e 4.8); a pergunta de salvar antes de fechar (4.2);
 * uma instância só, com os arquivos da linha de comando abertos nela;
 * posição e tamanho da janela lembrados.
 * Desenvolvimento: `--dev-url=http://localhost:5173` usa o servidor do Vite.
 */
import { app, BrowserWindow, dialog, ipcMain, type IpcMainEvent, type IpcMainInvokeEvent, Menu, nativeTheme, protocol, screen, session, shell } from 'electron';
import { randomUUID } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, normalize, resolve, sep } from 'node:path';
import { writeFileAtomic } from '@sf/document/atomic';
import { registerOpcUa } from './opcua-ipc.ts';
import type { DesktopFile, DesktopFilter, DesktopFolder, DesktopFolderFile, DesktopFolderOp, DesktopPrinter, DesktopPrintRequest, DesktopPrintResult, DesktopRemembered, DesktopSaved, DesktopSaveRequest } from '../src/desktop/api.ts';

const SCHEME = 'app';
const ORIGIN = `${SCHEME}://bundle`;
const devUrl = process.argv.find((a) => a.startsWith('--dev-url='))?.slice('--dev-url='.length);

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);
app.enableSandbox();

const MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
};

/** Só o próprio pacote; estilos em linha (Fluent UI), WebAssembly, imagens embutidas. */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const bundleRoot = () => join(app.getAppPath(), 'dist');

async function serve(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    if (url.host !== 'bundle') return new Response(null, { status: 404 });
    const root = bundleRoot();
    const path = normalize(join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!path.startsWith(root + sep)) return new Response(null, { status: 403 });
    const body = await readFile(path);
    const type = MIME[extname(path).toLowerCase()] ?? 'application/octet-stream';
    return new Response(new Uint8Array(body), { headers: { 'content-type': type, ...(type.startsWith('text/html') ? { 'content-security-policy': CSP } : {}) } });
  } catch {
    return new Response(null, { status: 404 });
  }
}

const isOwnUrl = (url: string) => url.startsWith(`${ORIGIN}/`) || (devUrl !== undefined && url.startsWith(devUrl));

// ── Janela ───────────────────────────────────────────────────────────

interface WindowState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  maximized: boolean;
}

const windowStatePath = () => join(app.getPath('userData'), 'janela.json');

async function loadWindowState(): Promise<WindowState> {
  const fallback: WindowState = { width: 1280, height: 800, maximized: true };
  try {
    const s = JSON.parse(await readFile(windowStatePath(), 'utf8')) as Partial<WindowState>;
    if (typeof s.width !== 'number' || typeof s.height !== 'number') return fallback;
    const { x, y } = s;
    // Só volta à posição gravada se ela ainda cai numa tela.
    const visible =
      typeof x === 'number' &&
      typeof y === 'number' &&
      screen.getAllDisplays().some(({ workArea: a }) => x < a.x + a.width && x + (s.width as number) > a.x && y < a.y + a.height && y + (s.height as number) > a.y);
    return { ...(visible ? { x, y } : {}), width: Math.max(800, s.width), height: Math.max(560, s.height), maximized: s.maximized === true };
  } catch {
    return fallback;
  }
}

function saveWindowState(win: BrowserWindow): void {
  const b = win.getNormalBounds();
  void writeFile(windowStatePath(), JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, maximized: win.isMaximized() })).catch(() => undefined);
}

let main: BrowserWindow | undefined;
/** A interface atende o pedido de fechar e os arquivos a abrir (mandou `sf:ready`). */
let uiReady = false;
let closing = false;
const pending: string[] = [];

async function createWindow(): Promise<void> {
  const state = await loadWindowState();
  const win = new BrowserWindow({
    ...(state.x !== undefined && state.y !== undefined ? { x: state.x, y: state.y } : {}),
    width: state.width,
    height: state.height,
    minWidth: 800,
    minHeight: 560,
    show: false,
    // Fundo antes da interface carregar: o do tema do sistema (D165).
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#292929' : '#ffffff',
    title: 'Simulador de circuitos',
    webPreferences: { preload: join(app.getAppPath(), 'dist-electron', 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  main = win;
  if (state.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!isOwnUrl(url)) event.preventDefault();
  });
  win.webContents.on('did-start-loading', () => {
    uiReady = false;
  });
  win.webContents.on('render-process-gone', () => {
    uiReady = false;
  });
  if (devUrl)
    win.webContents.on('before-input-event', (_event, input) => {
      if (input.type === 'keyDown' && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) win.webContents.toggleDevTools();
    });
  // Fechar (4.2): a interface pergunta se salva e confirma; sem ela pronta, fecha direto.
  win.on('close', (event) => {
    saveWindowState(win);
    if (closing || !uiReady) return;
    event.preventDefault();
    win.webContents.send('sf:close-request');
  });
  win.on('closed', () => {
    if (main === win) main = undefined;
  });
  await win.loadURL(devUrl ?? `${ORIGIN}/index.html`).catch((e: unknown) => dialog.showErrorBox('Simulador de circuitos', `A interface não carregou: ${e instanceof Error ? e.message : String(e)}`));
}

/** Pedido vindo da janela principal e da interface do próprio pacote. */
function fromMain(event: IpcMainEvent | IpcMainInvokeEvent): BrowserWindow | undefined {
  if (!main || event.sender !== main.webContents) return undefined;
  const url = event.senderFrame?.url ?? '';
  return isOwnUrl(url) ? main : undefined;
}

// ── Arquivos ─────────────────────────────────────────────────────────

/** Caminhos que a interface pode ler ou regravar sem diálogo: escolhidos nos diálogos ou dados na linha de comando. */
const granted = new Set<string>();
const keyOf = (path: string) => {
  const p = normalize(resolve(path));
  return process.platform === 'win32' ? p.toLowerCase() : p;
};
let lastDir = '';
/** Pastas iniciais por extensão (opções, Pastas); vazias ficam de fora. */
let folderByExt: Record<string, string> = {};
/** Pasta em que o diálogo começa: a das opções para as extensões dele, senão a última usada ou Documentos. */
const startDir = (exts: readonly string[] = []) => {
  for (const e of exts) {
    const f = folderByExt[e.toLowerCase()];
    if (f && existsSync(f)) return f;
  }
  return lastDir || app.getPath('documents');
};

ipcMain.on('sf:folders', (event, map: unknown) => {
  if (!fromMain(event) || typeof map !== 'object' || map === null) return;
  folderByExt = Object.fromEntries(Object.entries(map).filter((e): e is [string, string] => typeof e[1] === 'string' && isAbsolute(e[1])));
});

function isFilters(v: unknown): v is DesktopFilter[] {
  return (
    Array.isArray(v) &&
    v.length <= 8 &&
    v.every((f: Partial<DesktopFilter> | null) => typeof f?.name === 'string' && Array.isArray(f.extensions) && f.extensions.every((e: unknown) => typeof e === 'string' && /^[a-z0-9]{1,10}$/i.test(e)))
  );
}

function isSaveRequest(v: unknown): v is DesktopSaveRequest {
  const r = v as Partial<DesktopSaveRequest> | null;
  return (
    !!r &&
    r.bytes instanceof Uint8Array &&
    typeof r.suggested === 'string' &&
    isFilters(r.filters) &&
    (r.path === undefined || typeof r.path === 'string') &&
    typeof r.ask === 'boolean' &&
    typeof r.backup === 'boolean' &&
    typeof r.verify === 'boolean' &&
    typeof r.projectFolder === 'boolean'
  );
}

async function readDesktopFile(path: string): Promise<DesktopFile> {
  const [bytes, info] = await Promise.all([readFile(path), stat(path)]);
  granted.add(keyOf(path));
  lastDir = dirname(path);
  return { path, name: basename(path), bytes: new Uint8Array(bytes), modified: info.mtimeMs };
}

ipcMain.handle('sf:open', async (event, filters: unknown): Promise<DesktopFile | undefined> => {
  const win = fromMain(event);
  if (!win || !isFilters(filters)) return undefined;
  const all = filters.flatMap((f) => f.extensions);
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile'],
    defaultPath: startDir(all),
    filters: [...(filters.length > 1 ? [{ name: 'Arquivos do simulador', extensions: all }] : []), ...filters, { name: 'Todos os arquivos', extensions: ['*'] }],
  });
  const path = r.canceled ? undefined : r.filePaths[0];
  return path ? readDesktopFile(path) : undefined;
});

ipcMain.handle('sf:open-many', async (event, filters: unknown): Promise<DesktopFile[]> => {
  const win = fromMain(event);
  if (!win || !isFilters(filters)) return [];
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile', 'multiSelections'],
    defaultPath: startDir(filters.flatMap((f) => f.extensions)),
    filters: [...filters, { name: 'Todos os arquivos', extensions: ['*'] }],
  });
  return r.canceled ? [] : Promise.all(r.filePaths.slice(0, MAX_FOLDER_FILES).map(readDesktopFile));
});

ipcMain.handle('sf:read', async (event, path: unknown): Promise<DesktopFile | undefined> => {
  if (!fromMain(event) || typeof path !== 'string' || !granted.has(keyOf(path))) return undefined;
  return readDesktopFile(path);
});

ipcMain.handle('sf:save', async (event, request: unknown): Promise<DesktopSaved | undefined> => {
  const win = fromMain(event);
  if (!win || !isSaveRequest(request)) return undefined;
  let target = !request.ask && request.path && granted.has(keyOf(request.path)) ? request.path : undefined;
  if (!target) {
    const r = await dialog.showSaveDialog(win, { defaultPath: join(request.path ? dirname(request.path) : startDir(request.filters.flatMap((f) => f.extensions)), basename(request.suggested)), filters: request.filters });
    if (r.canceled || !r.filePath) return undefined;
    target = r.filePath;
    // Pasta própria para o projeto novo (4.8): <pasta escolhida>\<nome>\<nome>.ext.
    if (request.projectFolder) {
      const stem = basename(target, extname(target));
      if (basename(dirname(target)) !== stem) {
        target = join(dirname(target), stem, basename(target));
        if (existsSync(target)) {
          const answer = await dialog.showMessageBox(win, { type: 'question', buttons: ['Substituir', 'Cancelar'], defaultId: 1, cancelId: 1, title: 'Salvar', message: `${target} já existe. Substituir?` });
          if (answer.response !== 0) return undefined;
        }
      }
    }
  }
  if (!isAbsolute(target)) return undefined;
  await mkdir(dirname(target), { recursive: true });
  await writeFileAtomic(target, request.bytes, { ...(request.verify ? { verify: () => undefined } : {}), ...(request.backup ? { backup: true } : {}) });
  granted.add(keyOf(target));
  lastDir = dirname(target);
  return { path: target, name: basename(target), modified: (await stat(target)).mtimeMs };
});

// ── Pastas de símbolos e bibliotecas lembradas (4.3) ──────────────────

/** Pastas de símbolos escolhidas no diálogo ou lembradas: só nelas a interface lê e grava. */
const grantedDirs = new Set<string>();
const MAX_FOLDER_FILES = 2000;
const MAX_FOLDER_DEPTH = 6;
const MAX_SYMBOL_BYTES = 32 * 1024 * 1024;

/** Nome de arquivo ou pasta sem separadores nem caracteres proibidos. */
const isPart = (p: unknown): p is string => typeof p === 'string' && p.length > 0 && p.length <= 200 && p !== '.' && p !== '..' && !/[\\/:*?"<>|\u0000-\u001f]/.test(p);
const isRel = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.length <= MAX_FOLDER_DEPTH + 1 && v.every(isPart);
const isExtensions = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 8 && v.every((e) => typeof e === 'string' && /^[a-z0-9]{1,10}$/i.test(e));

/** Caminho dentro de uma pasta liberada, ou undefined. */
function inside(root: unknown, rel: unknown): string | undefined {
  if (typeof root !== 'string' || !grantedDirs.has(keyOf(root)) || !isRel(rel)) return undefined;
  const base = normalize(resolve(root));
  const target = normalize(resolve(base, ...rel));
  return keyOf(target).startsWith(keyOf(base) + sep) ? target : undefined;
}

/** A pasta aceita gravação: cria e apaga um arquivo de teste. */
async function canWrite(dir: string): Promise<boolean> {
  const probe = join(dir, `.sf-${randomUUID()}.tmp`);
  try {
    await writeFile(probe, '');
    await unlink(probe);
    return true;
  } catch {
    return false;
  }
}

async function scanFolder(path: string, extensions: readonly string[]): Promise<DesktopFolder> {
  const wanted = new Set(extensions.map((e) => `.${e.toLowerCase()}`));
  const dirs: string[][] = [];
  const files: DesktopFolderFile[] = [];
  const visit = async (rel: string[]) => {
    if (rel.length > MAX_FOLDER_DEPTH) return;
    const entries = await readdir(join(path, ...rel), { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
    for (const e of entries) {
      if (files.length >= MAX_FOLDER_FILES) return;
      const sub = [...rel, e.name];
      if (e.isDirectory()) {
        dirs.push(sub);
        await visit(sub);
      } else if (e.isFile() && wanted.has(extname(e.name).toLowerCase())) {
        const full = join(path, ...sub);
        if ((await stat(full)).size <= MAX_SYMBOL_BYTES) files.push({ rel: sub, bytes: new Uint8Array(await readFile(full)) });
      }
    }
  };
  await visit([]);
  grantedDirs.add(keyOf(path));
  return { path, name: basename(path) || path, writable: await canWrite(path), dirs, files };
}

ipcMain.handle('sf:pick-folder', async (event, title: unknown): Promise<string | undefined> => {
  const win = fromMain(event);
  if (!win) return undefined;
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: startDir(), title: typeof title === 'string' ? title.slice(0, 120) : 'Pasta' });
  return r.canceled ? undefined : r.filePaths[0];
});

ipcMain.handle('sf:open-folder', async (event, extensions: unknown, title: unknown): Promise<DesktopFolder | undefined> => {
  const win = fromMain(event);
  if (!win || !isExtensions(extensions)) return undefined;
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'], defaultPath: startDir(), title: typeof title === 'string' ? title.slice(0, 120) : 'Pasta de símbolos' });
  const path = r.canceled ? undefined : r.filePaths[0];
  if (!path) return undefined;
  lastDir = path;
  return scanFolder(path, extensions);
});

ipcMain.handle('sf:read-folder', async (event, path: unknown, extensions: unknown): Promise<DesktopFolder | undefined> => {
  if (!fromMain(event) || typeof path !== 'string' || !grantedDirs.has(keyOf(path)) || !isExtensions(extensions)) return undefined;
  return scanFolder(path, extensions);
});

ipcMain.handle('sf:folder-op', async (event, request: unknown): Promise<boolean> => {
  const r = request as Partial<DesktopFolderOp> | null;
  if (!fromMain(event) || !r) return false;
  const target = inside(r.root, r.rel);
  if (!target) return false;
  switch (r.op) {
    case 'write':
      if (!(r.bytes instanceof Uint8Array)) return false;
      await mkdir(dirname(target), { recursive: true });
      await writeFileAtomic(target, r.bytes);
      return true;
    case 'trash':
      if (!existsSync(target)) return false;
      await shell.trashItem(target);
      return true;
    case 'rename': {
      if (!isPart(r.to)) return false;
      const to = join(dirname(target), r.to);
      if (existsSync(to)) return false;
      await rename(target, to);
      return true;
    }
    case 'mkdir':
      await mkdir(target, { recursive: true });
      return true;
    default:
      return false;
  }
});

// ── Impressão (6.10) ─────────────────────────────────────────────────

ipcMain.handle('sf:printers', async (event): Promise<DesktopPrinter[]> => {
  const win = fromMain(event);
  if (!win) return [];
  try {
    const list = await win.webContents.getPrintersAsync();
    return list.map((p) => {
      const info = p as unknown as { name: string; displayName?: string; isDefault?: boolean; options?: Record<string, string> };
      return { name: info.name, displayName: info.displayName || info.name, isDefault: info.isDefault === true || info.options?.['printer-is-default'] === 'true' };
    });
  } catch {
    return [];
  }
});

ipcMain.handle('sf:print', async (event, request: unknown): Promise<DesktopPrintResult> => {
  const win = fromMain(event);
  const r = request as Partial<DesktopPrintRequest> | null;
  const size = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 10 && v <= 5000;
  if (!win || !r || !size(r.width) || !size(r.height) || (r.printer !== undefined && (typeof r.printer !== 'string' || r.printer.length > 512))) return { ok: false, error: 'Pedido de impressão inválido.' };
  const microns = (mm: number) => Math.round(mm * 1000);
  // O papel vai em retrato com a orientação à parte; a interface já orientou as folhas.
  return new Promise((done) => {
    win.webContents.print(
      {
        silent: r.dialog !== true,
        printBackground: true,
        ...(r.printer ? { deviceName: r.printer } : {}),
        margins: { marginType: 'none' },
        landscape: (r.width as number) > (r.height as number),
        pageSize: { width: microns(Math.min(r.width as number, r.height as number)), height: microns(Math.max(r.width as number, r.height as number)) },
      },
      (ok, reason) => done(ok ? { ok: true } : { ok: false, error: reason || 'falha' }),
    );
  });
});

/**
 * Perfis de inicialização automática (7.2): a subpasta `autostart` da pasta
 * de perfis das opções (pode estar na rede) ou da pasta do usuário. Só
 * arquivos de perfil de até 1 MB, só leitura.
 */
ipcMain.handle('sf:autostart-profiles', async (event): Promise<DesktopFile[]> => {
  if (!fromMain(event)) return [];
  const chosen = folderByExt.sfdf;
  const dir = join(chosen && existsSync(chosen) ? chosen : join(app.getPath('userData'), 'perfis'), 'autostart');
  try {
    const out: DesktopFile[] = [];
    for (const name of (await readdir(dir)).filter((n) => n.toLowerCase().endsWith('.sfdf')).slice(0, 20)) {
      const path = join(dir, name);
      const st = await stat(path);
      if (!st.isFile() || st.size > 1 << 20) continue;
      out.push({ path, name, bytes: new Uint8Array(await readFile(path)), modified: st.mtimeMs });
    }
    return out;
  } catch {
    return [];
  }
});

const rememberedFile = () => join(app.getPath('userData'), 'bibliotecas.json');
/** Fabricantes de mouse 3D aceitos no HID (13.5). */
const MOUSE_3D_VENDORS = [0x256f, 0x046d];

const templatesFile = () => join(app.getPath('userData'), 'modelos.json');

/** Opções de partida do programa (1.4): só as conhecidas, sem caminhos. */
ipcMain.handle('sf:launch-args', (event): string[] => (fromMain(event) ? process.argv.filter((a) => /^--(tecnologias(=[a-z,]*)?|somente-desenho)$/.test(a)) : []));

/** Atalho na área de trabalho com a combinação de tecnologias (1.4); só no Windows. */
ipcMain.handle('sf:make-shortcut', (event, name: unknown, args: unknown): boolean => {
  if (!fromMain(event) || process.platform !== 'win32' || typeof name !== 'string' || typeof args !== 'string') return false;
  if (!/^[\p{L}\p{N} ()+,-]{1,60}$/u.test(name) || !/^(--(tecnologias=[a-z,]*|somente-desenho)( |$))+$/.test(`${args} `.trimStart())) return false;
  const target = process.execPath;
  const full = app.isPackaged ? args : `"${resolve(process.argv[1] ?? '.')}" ${args}`;
  return shell.writeShortcutLink(join(app.getPath('desktop'), `${name}.lnk`), 'create', { target, args: full, description: name });
});

/** Porta serial pedida pela interface (13.4): o nome escolhido no próximo pedido. */
let wantedSerial = '';
ipcMain.on('sf:want-serial-port', (event, name: unknown) => {
  if (fromMain(event) && typeof name === 'string' && /^[\w./-]{0,40}$/.test(name)) wantedSerial = name;
});

/** Pastas do disco apontadas no gerenciador de modelos (7.3): lembradas e liberadas para leitura. */
ipcMain.handle('sf:template-folders', async (event): Promise<string[]> => {
  if (!fromMain(event)) return [];
  try {
    const data = JSON.parse(await readFile(templatesFile(), 'utf8')) as unknown;
    const list = (Array.isArray(data) ? data : []).filter((p): p is string => typeof p === 'string' && isAbsolute(p) && existsSync(p)).slice(0, 100);
    for (const p of list) grantedDirs.add(keyOf(p));
    return list;
  } catch {
    return [];
  }
});

ipcMain.on('sf:remember-template-folders', (event, list: unknown) => {
  if (!fromMain(event) || !Array.isArray(list)) return;
  const folders = list.filter((p): p is string => typeof p === 'string' && grantedDirs.has(keyOf(p))).slice(0, 100);
  writeFile(templatesFile(), JSON.stringify(folders, null, 2)).catch(() => undefined);
});

ipcMain.handle('sf:remembered', async (event): Promise<DesktopRemembered> => {
  const none: DesktopRemembered = { files: [], folders: [] };
  if (!fromMain(event)) return none;
  try {
    const data = JSON.parse(await readFile(rememberedFile(), 'utf8')) as Partial<DesktopRemembered>;
    const files = (Array.isArray(data.files) ? data.files : []).filter((p): p is string => typeof p === 'string' && isAbsolute(p) && existsSync(p));
    const folders = (Array.isArray(data.folders) ? data.folders : []).filter((p): p is string => typeof p === 'string' && isAbsolute(p) && existsSync(p));
    for (const p of files) granted.add(keyOf(p));
    for (const p of folders) grantedDirs.add(keyOf(p));
    return { files, folders };
  } catch {
    return none;
  }
});

ipcMain.on('sf:remember', (event, list: unknown) => {
  const l = list as Partial<DesktopRemembered> | null;
  if (!fromMain(event) || !l || !Array.isArray(l.files) || !Array.isArray(l.folders)) return;
  const files = l.files.filter((p): p is string => typeof p === 'string' && granted.has(keyOf(p))).slice(0, 100);
  const folders = l.folders.filter((p): p is string => typeof p === 'string' && grantedDirs.has(keyOf(p))).slice(0, 100);
  writeFile(rememberedFile(), JSON.stringify({ files, folders }, null, 2)).catch(() => undefined);
});

ipcMain.on('sf:ready', (event) => {
  const win = fromMain(event);
  if (!win) return;
  uiReady = true;
  flushPending(win);
});

ipcMain.on('sf:close-confirmed', (event) => {
  const win = fromMain(event);
  if (!win) return;
  closing = true;
  win.close();
});

/** Arquivos passados na linha de comando (associação de arquivos, arrastar sobre o atalho), relativos à pasta de onde se chamou. */
function filesIn(argv: readonly string[], cwd: string): string[] {
  return argv
    .filter((a) => !a.startsWith('-'))
    .map((a) => resolve(cwd, a))
    .filter((p) => keyOf(p) !== keyOf(process.execPath) && existsSync(p) && statSync(p).isFile());
}

function flushPending(win: BrowserWindow): void {
  if (!uiReady || !pending.length) return;
  const paths = pending.splice(0);
  for (const p of paths) granted.add(keyOf(p));
  win.webContents.send('sf:open-files', paths);
}

// ── OPC UA (13.1, 13.2) ──────────────────────────────────────────────

const opcUa = registerOpcUa(ipcMain, fromMain, app.getPath('userData'));
let opcStopped = false;
app.on('before-quit', (event) => {
  if (opcStopped) return;
  // Fecha servidor e ligações antes de sair (a porta fica livre para a próxima vez).
  event.preventDefault();
  opcStopped = true;
  void opcUa.stop().finally(() => app.quit());
});

// ── Ciclo de vida ────────────────────────────────────────────────────

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_event, argv, cwd) => {
    const win = main;
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
    pending.push(...filesIn(argv.slice(1), cwd));
    flushPending(win);
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(async () => {
    app.setAppUserModelId('org.simulador.circuitos');
    Menu.setApplicationMenu(null);
    protocol.handle(SCHEME, serve);
    // Nenhuma permissão do navegador (câmera, localização, notificações...).
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, done) => done(false));
    // Só porta serial (módulo de E/S, 13.4) e HID (mouse 3D, 13.5), pedidos pela própria interface.
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'serial' || permission === 'hid');
    session.defaultSession.setDevicePermissionHandler((d) => d.deviceType === 'serial' || (d.deviceType === 'hid' && MOUSE_3D_VENDORS.includes(Number(d.device.vendorId))));
    session.defaultSession.on('select-serial-port', (event, ports, _wc, done) => {
      event.preventDefault();
      const pick = (wantedSerial && ports.find((p) => p.portName.toUpperCase() === wantedSerial.toUpperCase())) || ports[0];
      done(pick?.portId ?? '');
    });
    session.defaultSession.on('select-hid-device', (event, details, done) => {
      event.preventDefault();
      done(details.deviceList.find((d) => MOUSE_3D_VENDORS.includes(d.vendorId))?.deviceId ?? '');
    });
    pending.push(...filesIn(process.argv.slice(1), process.cwd()));
    await createWindow();
  });
}
