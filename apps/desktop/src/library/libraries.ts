/**
 * Bibliotecas abertas (4.3, D114): a padrão e as do usuário, cada uma numa
 * aba da janela da biblioteca.
 *
 * - Biblioteca do usuário em arquivo próprio (19.6): árvore de pastas com
 *   uma página embutida por símbolo. Cada mudança grava a árvore inteira no
 *   mesmo arquivo quando o host sabe gravar nele (desktop, ou navegador com
 *   a API de acesso a arquivos); senão a aba fica marcada e Fechar pergunta.
 * - Pasta de símbolos: cada arquivo de página da pasta é um símbolo, cada
 *   subpasta uma pasta da árvore; cada mudança é uma operação no disco
 *   (excluir manda para a lixeira). Sem permissão de escrita, cadeado.
 *
 * No desktop as abertas são lembradas entre as sessões.
 */
import { getClass } from '@sf/catalog';
import {
  assignFileNames,
  type CircuitObject,
  type CircuitPage,
  type CircuitTree,
  createPage,
  FORMAT,
  FormatError,
  insertItem,
  itemAt,
  loadDocument,
  pageDescription,
  pathOf,
  removeItem,
  savePage,
  saveTree,
  setPageInfo,
  type TreeFolder,
  type TreeItem,
  type TreePage,
  treeFolder,
  treePage,
} from '@sf/document';
import { type InsertSource, PageEditor } from '@sf/editor';
import type { App } from '../app/app.ts';
import { Store } from '../app/store.ts';
import { type FileRef, type SymbolFolder, withExtension } from '../files/host.ts';

/** Aba da biblioteca padrão. */
export const STANDARD = 'standard';

export interface UserLibrary {
  readonly id: string;
  readonly kind: 'file' | 'folder';
  /** Árvore (19.6); a raiz tem o nome da biblioteca. */
  tree: CircuitTree;
  /** Arquivo da biblioteca. */
  file?: FileRef;
  /** Pasta de símbolos. */
  folder?: SymbolFolder;
  /** Não se modifica: cadeado na aba (4.3). */
  readOnly: boolean;
  /** Mudanças ainda não gravadas (só onde o host não grava no mesmo arquivo). */
  modified: boolean;
}

export interface LibrariesState {
  libraries: readonly UserLibrary[];
  /** Aba ativa: `STANDARD` ou o id de uma biblioteca do usuário. */
  active: string;
  /** Muda a cada alteração numa árvore (as árvores mudam no lugar). */
  revision: number;
}

/** Caminho de um item na árvore da biblioteca (índices desde a raiz). */
export type ItemPath = readonly number[];

/** Biblioteca vazia com o nome dado. */
export function emptyLibrary(name: string): CircuitTree {
  return { kind: 'library', rootExtra: [], root: treeFolder(name), extraElements: [], origin: 'own' };
}

const stem = (name: string) => name.replace(/\.[^./\\]*$/, '');

/** Texto sob o símbolo: a descrição da página embutida, ou o nome do arquivo. */
export function itemTitle(item: TreePage): string {
  return pageDescription(item.page.properties) || stem(item.name) || 'Símbolo';
}

/** Nome mostrado na aba. */
export function libraryTitle(lib: UserLibrary): string {
  if (lib.kind === 'folder') return lib.folder?.name ?? lib.tree.root.name;
  return lib.tree.root.name || stem(lib.file?.name ?? '') || 'Biblioteca';
}

/** O que se insere a partir de um símbolo de biblioteca do usuário. */
export function sourceOfPage(page: CircuitPage): InsertSource {
  return { objects: page.objects };
}

/** Nome de símbolo para objetos colados: a classe do componente sozinho, senão "Subcircuito". */
export function titleForObjects(objects: readonly CircuitObject[]): string {
  const parts = objects.filter((o) => o.kind === 'component' || o.kind === 'group');
  const only = parts.length === 1 ? parts[0] : undefined;
  if (only?.kind === 'component' && only.objectRef) return getClass(only.objectRef)?.title ?? only.objectRef;
  return 'Subcircuito';
}

/** Página embutida de um símbolo: os objetos e o nome (19.6). */
export function symbolPage(objects: readonly CircuitObject[], title: string): CircuitPage {
  const page = createPage('');
  setPageInfo(page.properties, { description: title });
  page.objects = [...objects];
  return page;
}

/** Componente novo da classe, como fica na página (para copiar da biblioteca padrão). */
export function classObjects(classId: string): CircuitObject[] {
  const ed = new PageEditor(createPage());
  ed.insert(classId, { x: 400, y: 300 });
  return ed.copied();
}

/** Nome de arquivo tirado do texto: sem caracteres proibidos. */
function fileStem(text: string): string {
  return (
    text
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+/, '')
      .slice(0, 60) || 'simbolo'
  );
}

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/** Ordem alfabética, pastas antes dos símbolos, em toda a subárvore. */
export function sortFolder(folder: TreeFolder): void {
  const key = (i: TreeItem) => (i.kind === 'folder' ? i.name : itemTitle(i));
  folder.items.sort((a, b) => (a.kind === b.kind ? collator.compare(key(a), key(b)) : a.kind === 'folder' ? -1 : 1));
  for (const i of folder.items) if (i.kind === 'folder') sortFolder(i);
}

function deepCopy<T extends TreeItem>(item: T): T {
  return structuredClone(item);
}

const message = (e: unknown) => (e instanceof FormatError ? e.message : e instanceof Error ? e.message : String(e));

export class LibraryController {
  readonly state = new Store<LibrariesState>({ libraries: [], active: STANDARD, revision: 0 });
  /** O que está sendo arrastado da biblioteca: o arrasto do navegador não deixa ler os dados antes de soltar. */
  dragging?: InsertSource;
  readonly #app: App;
  #next = 1;
  /** Gravação em curso por biblioteca, e se outra mudança chegou durante ela. */
  readonly #saving = new Map<string, { again: boolean }>();

  constructor(app: App) {
    this.#app = app;
  }

  get libraries(): readonly UserLibrary[] {
    return this.state.state.libraries;
  }

  byId(id: string): UserLibrary | undefined {
    return this.libraries.find((l) => l.id === id);
  }

  /** Biblioteca do usuário da aba ativa. */
  get active(): UserLibrary | undefined {
    return this.byId(this.state.state.active);
  }

  /** Bibliotecas que aceitam símbolos (destino de "Copiar para"). */
  get editable(): UserLibrary[] {
    return this.libraries.filter((l) => !l.readOnly);
  }

  activate(id: string): void {
    if (id === STANDARD || this.byId(id)) this.state.update({ active: id });
  }

  /** Alguma biblioteca com mudanças não gravadas (perguntar antes de sair). */
  get hasChanges(): boolean {
    return this.libraries.some((l) => l.modified);
  }

  // ── Abrir, criar e fechar ─────────────────────────────────────────

  /** Nova biblioteca (4.3): o arquivo é criado logo, no lugar escolhido. */
  async create(): Promise<void> {
    const tree = emptyLibrary('');
    try {
      const ref = await this.#app.files.host.save(this.#bytes(tree), 'Biblioteca', 'library', undefined, true, this.#saveOptions());
      if (!ref) return;
      this.#add({ kind: 'file', tree, file: ref, readOnly: false, modified: false });
    } catch (e) {
      this.#error('Não foi possível criar a biblioteca', message(e));
    }
  }

  /** Adicionar biblioteca existente (4.3). */
  async openFile(): Promise<void> {
    try {
      const f = await this.#app.files.host.open(['library']);
      if (f) this.addBytes(f.bytes, f.ref);
    } catch (e) {
      this.#error('Não foi possível abrir a biblioteca', message(e));
    }
  }

  /** Abre a biblioteca lida (também pelo Abrir comum e pelos arquivos da linha de comando). */
  addBytes(bytes: Uint8Array, ref: FileRef): UserLibrary | undefined {
    const same = this.libraries.find((l) => l.file && sameFile(l.file, ref));
    if (same) {
      this.activate(same.id);
      return same;
    }
    try {
      const loaded = loadDocument(bytes, { treeKind: 'library' });
      if (loaded.kind !== 'tree' || loaded.tree.kind !== 'library') throw new FormatError('o arquivo não é uma biblioteca de símbolos');
      return this.addTree(loaded.tree, ref);
    } catch (e) {
      this.#error('Não foi possível abrir a biblioteca', `${ref.name}: ${message(e)}`);
      return undefined;
    }
  }

  addTree(tree: CircuitTree, ref?: FileRef): UserLibrary {
    const same = ref && this.libraries.find((l) => l.file && sameFile(l.file, ref));
    if (same) {
      this.activate(same.id);
      return same;
    }
    tree.kind = 'library';
    return this.#add({ kind: 'file', tree, ...(ref ? { file: ref } : {}), readOnly: false, modified: !ref });
  }

  /** Adicionar pasta de símbolos (4.3). */
  async openFolder(): Promise<void> {
    const host = this.#app.files.host;
    if (!host.openFolder) return;
    try {
      const folder = await host.openFolder();
      if (folder) this.addFolder(folder);
    } catch (e) {
      this.#error('Não foi possível abrir a pasta de símbolos', message(e));
    }
  }

  addFolder(folder: SymbolFolder): UserLibrary {
    const same = folder.path ? this.libraries.find((l) => l.folder?.path === folder.path) : undefined;
    if (same) {
      this.activate(same.id);
      return same;
    }
    const tree = emptyLibrary(folder.name);
    const dirOf = (rel: readonly string[]): TreeFolder => {
      let f = tree.root;
      for (const part of rel) {
        let sub = f.items.find((i): i is TreeFolder => i.kind === 'folder' && i.name === part);
        if (!sub) {
          sub = treeFolder(part);
          f.items.push(sub);
        }
        f = sub;
      }
      return f;
    };
    for (const d of folder.dirs) dirOf(d);
    const bad: string[] = [];
    for (const f of folder.files) {
      const name = f.rel[f.rel.length - 1] as string;
      try {
        const loaded = loadDocument(f.bytes, { isKnownClass: null });
        if (loaded.kind !== 'page') throw new FormatError('não é uma página');
        dirOf(f.rel.slice(0, -1)).items.push(treePage(loaded.page, name));
      } catch {
        bad.push(f.rel.join('/'));
      }
    }
    sortFolder(tree.root);
    if (bad.length) this.#error('Arquivos ignorados na pasta de símbolos', bad.slice(0, 12).join('\n'));
    return this.#add({ kind: 'folder', tree, folder, readOnly: !folder.writable, modified: false });
  }

  /** Fechar (4.3): com mudanças não gravadas, pergunta antes. */
  close(id: string, then?: () => void): void {
    const lib = this.byId(id);
    if (!lib) return;
    const drop = () => {
      const libraries = this.libraries.filter((l) => l !== lib);
      this.state.update({ libraries, active: this.state.state.active === id ? (libraries.at(-1)?.id ?? STANDARD) : this.state.state.active });
      this.#remember();
      then?.();
    };
    if (!lib.modified) return drop();
    this.#app.dialog.set({
      kind: 'confirm',
      title: 'Biblioteca',
      message: `Salvar as alterações na biblioteca "${libraryTitle(lib)}"?`,
      yes: 'Salvar',
      onYes: () => void this.saveAs(lib).then((ok) => ok && drop()),
      no: 'Não salvar',
      onNo: drop,
    });
  }

  /** Antes de sair: pergunta por cada biblioteca alterada; `done` só se nada for cancelado. */
  confirmQuit(done: () => void): void {
    const pending = this.libraries.filter((l) => l.modified);
    const next = (i: number): void => {
      const lib = pending[i];
      if (!lib) return done();
      this.#app.dialog.set({
        kind: 'confirm',
        title: 'Biblioteca',
        message: `Salvar as alterações na biblioteca "${libraryTitle(lib)}"?`,
        yes: 'Salvar',
        onYes: () => void this.saveAs(lib).then((ok) => ok && next(i + 1)),
        no: 'Não salvar',
        onNo: () => next(i + 1),
      });
    };
    next(0);
  }

  /** Grava onde o usuário escolher (biblioteca sem arquivo gravável no lugar). */
  async saveAs(lib: UserLibrary): Promise<boolean> {
    try {
      const ref = await this.#app.files.host.save(this.#bytes(lib.tree), lib.file?.name ?? libraryTitle(lib), 'library', lib.file, true, this.#saveOptions());
      if (!ref) return false;
      lib.file = ref;
      lib.modified = false;
      this.#bump();
      this.#remember();
      return true;
    } catch (e) {
      this.#error('Não foi possível gravar a biblioteca', message(e));
      return false;
    }
  }

  /** Renomear (4.3): o nome guardado na raiz da biblioteca. */
  rename(id: string, name: string): void {
    const lib = this.byId(id);
    if (!lib || lib.kind !== 'file' || lib.readOnly || !name.trim()) return;
    lib.tree.root.name = name.trim();
    this.#changed(lib);
  }

  /** Ordenar alfabeticamente (4.3). */
  sort(id: string): void {
    const lib = this.byId(id);
    if (!lib || lib.kind !== 'file' || lib.readOnly) return;
    sortFolder(lib.tree.root);
    this.#changed(lib);
  }

  /** Reabre as bibliotecas da sessão anterior (desktop). */
  async restore(): Promise<void> {
    const host = this.#app.files.host;
    const list = await host.remembered?.();
    if (!list) return;
    for (const path of list.files) {
      try {
        const f = await host.read?.(path);
        if (f) this.addBytes(f.bytes, f.ref);
      } catch {
        // Arquivo sumido ou ilegível: fica fora da lista na próxima gravação.
      }
    }
    for (const path of list.folders) {
      try {
        const f = await host.readFolder?.(path);
        if (f) this.addFolder(f);
      } catch {
        // Idem.
      }
    }
    this.activate(STANDARD);
  }

  // ── Símbolos ──────────────────────────────────────────────────────

  /** Copiar (4.3): o símbolo vai para a área de transferência, para colar na página ou noutra biblioteca. */
  copy(src: InsertSource): void {
    const objects = 'classId' in src ? classObjects(src.classId) : src.objects;
    if (objects.length) this.#app.clipboard.set({ objects, pastes: 0 });
  }

  /** Colar (4.3): os objetos da área de transferência viram um símbolo na pasta. */
  async paste(lib: UserLibrary, parent: ItemPath = []): Promise<void> {
    const clip = this.#app.clipboard.state;
    if (!clip?.objects.length) return;
    await this.addSymbols(lib, parent, [symbolPage(clip.objects, titleForObjects(clip.objects))]);
  }

  /** Acrescenta símbolos (páginas) na pasta. */
  async addSymbols(lib: UserLibrary, parent: ItemPath, pages: readonly CircuitPage[]): Promise<void> {
    const folder = this.#folderAt(lib, parent);
    if (!folder || lib.readOnly) return;
    try {
      for (const page of pages) {
        if (lib.kind === 'folder' && lib.folder) {
          const name = uniqueName(folder, `${fileStem(pageDescription(page.properties))}${FORMAT.extensions.page}`);
          await lib.folder.write([...this.#relOf(lib, folder), name], savePage(page, { compress: this.#app.settings.value.save.compress }));
          folder.items.push(treePage(page, name));
          sortFolder(folder);
        } else folder.items.push(treePage(page));
      }
      this.#changed(lib);
    } catch (e) {
      this.#error('Não foi possível acrescentar o símbolo', message(e));
      this.#bump();
    }
  }

  /** Adicionar símbolos existentes a partir de arquivos de página (4.3). */
  async addFromFiles(lib: UserLibrary, parent: ItemPath = []): Promise<void> {
    let files;
    try {
      files = await this.#app.files.host.openMany(['page']);
    } catch (e) {
      this.#error('Não foi possível abrir', message(e));
      return;
    }
    const pages: CircuitPage[] = [];
    const bad: string[] = [];
    for (const f of files) {
      try {
        const loaded = loadDocument(f.bytes, { isKnownClass: null });
        if (loaded.kind !== 'page') throw new FormatError('não é uma página de circuito');
        if (!pageDescription(loaded.page.properties)) setPageInfo(loaded.page.properties, { description: stem(f.ref.name) });
        pages.push(loaded.page);
      } catch (e) {
        bad.push(`${f.ref.name}: ${message(e)}`);
      }
    }
    if (bad.length) this.#error('Arquivos ignorados', bad.join('\n'));
    if (pages.length) await this.addSymbols(lib, parent, pages);
  }

  /** Excluir o símbolo ou a pasta (na pasta de símbolos, vai para a lixeira). */
  async remove(lib: UserLibrary, path: ItemPath): Promise<void> {
    const item = itemAt(lib.tree.root, path);
    if (!item || !path.length || lib.readOnly) return;
    try {
      if (lib.kind === 'folder' && lib.folder) await lib.folder.trash(this.#relOf(lib, item));
      removeItem(lib.tree.root, path);
      this.#changed(lib);
    } catch (e) {
      this.#error('Não foi possível excluir', message(e));
    }
  }

  /** Renomear o texto sob o símbolo, ou a pasta. */
  async renameItem(lib: UserLibrary, path: ItemPath, text: string): Promise<void> {
    const item = itemAt(lib.tree.root, path);
    const name = text.trim();
    if (!item || !path.length || lib.readOnly || !name) return;
    try {
      if (item.kind === 'page') {
        setPageInfo(item.page.properties, { description: name });
        if (lib.kind === 'folder' && lib.folder) await lib.folder.write(this.#relOf(lib, item), savePage(item.page, { compress: this.#app.settings.value.save.compress }));
      } else {
        if (lib.kind === 'folder' && lib.folder) {
          const clean = fileStem(name);
          await lib.folder.rename(this.#relOf(lib, item), clean);
          item.name = clean;
          const parent = itemAt(lib.tree.root, path.slice(0, -1));
          if (parent?.kind === 'folder') sortFolder(parent);
        } else item.name = name;
      }
      this.#changed(lib);
    } catch (e) {
      this.#error('Não foi possível renomear', message(e));
    }
  }

  /** Criar subpasta (4.3). */
  async newFolder(lib: UserLibrary, parent: ItemPath, text: string): Promise<void> {
    const folder = this.#folderAt(lib, parent);
    const name = lib.kind === 'folder' ? fileStem(text) : text.trim();
    if (!folder || lib.readOnly || !name) return;
    try {
      if (lib.kind === 'folder' && lib.folder) {
        const unique = uniqueName(folder, name);
        await lib.folder.mkdir([...this.#relOf(lib, folder), unique]);
        insertItem(lib.tree.root, parent, treeFolder(unique));
        sortFolder(folder);
      } else insertItem(lib.tree.root, parent, treeFolder(name));
      this.#changed(lib);
    } catch (e) {
      this.#error('Não foi possível criar a pasta', message(e));
    }
  }

  /** Copiar para outra biblioteca aberta e editável (4.3), na raiz dela. */
  async copyTo(src: InsertSource | { lib: UserLibrary; path: ItemPath }, target: UserLibrary): Promise<void> {
    if ('lib' in src) {
      const item = itemAt(src.lib.tree.root, src.path);
      if (!item || !src.path.length) return;
      const pages = item.kind === 'page' ? [deepCopy(item).page] : [];
      if (item.kind === 'folder') {
        if (target.kind === 'file') {
          target.tree.root.items.push(deepCopy(item));
          this.#changed(target);
          return;
        }
        // Na pasta de símbolos, os símbolos da pasta copiada entram soltos.
        const collect = (f: TreeFolder) => {
          for (const i of f.items) i.kind === 'page' ? pages.push(deepCopy(i).page) : collect(i);
        };
        collect(item);
      }
      await this.addSymbols(target, [], pages);
      return;
    }
    const objects = 'classId' in src ? classObjects(src.classId) : src.objects;
    if (objects.length) await this.addSymbols(target, [], [symbolPage(objects, 'classId' in src ? (getClass(src.classId)?.title ?? src.classId) : titleForObjects(objects))]);
  }

  /**
   * Salvar como biblioteca de símbolos (4.3): cada componente e cada grupo
   * da página, com os textos ligados, vira um símbolo; a biblioteca nova
   * é gravada onde o usuário escolher e abre numa aba.
   */
  async saveAsLibrary(editor: PageEditor): Promise<void> {
    const pageTitle = pageDescription(editor.state.page.properties);
    const tree = emptyLibrary(pageTitle || 'Biblioteca');
    for (const item of editor.state.scene.items) {
      if (item.kind === 'group' || (item.kind === 'component' && item.object.objectRef)) {
        const objects = editor.copiedOf([item.ident]);
        tree.root.items.push(treePage(symbolPage(objects, titleForObjects(objects))));
      }
    }
    if (!tree.root.items.length) {
      this.#error('Salvar como biblioteca de símbolos', 'A página não tem componentes nem grupos.');
      return;
    }
    try {
      const ref = await this.#app.files.host.save(this.#bytes(tree), withExtension(pageTitle || 'Biblioteca', 'library'), 'library', undefined, true, this.#saveOptions());
      if (!ref) return;
      this.#add({ kind: 'file', tree, file: ref, readOnly: false, modified: false });
      this.#app.workspace.showLibrary(true);
    } catch (e) {
      this.#error('Não foi possível gravar a biblioteca', message(e));
    }
  }

  // ── Interno ──────────────────────────────────────────────────────

  #add(lib: Omit<UserLibrary, 'id'>): UserLibrary {
    const added: UserLibrary = { ...lib, id: `lib-${this.#next++}` };
    this.state.set((s) => ({ libraries: [...s.libraries, added], active: added.id, revision: s.revision + 1 }));
    this.#remember();
    return added;
  }

  #bump(): void {
    this.state.set((s) => ({ ...s, libraries: [...s.libraries], revision: s.revision + 1 }));
  }

  #folderAt(lib: UserLibrary, path: ItemPath): TreeFolder | undefined {
    const f = itemAt(lib.tree.root, path);
    return f?.kind === 'folder' ? f : undefined;
  }

  /** Caminho relativo na pasta de símbolos: nomes das pastas e do arquivo. */
  #relOf(lib: UserLibrary, item: TreeItem): string[] {
    const path = pathOf(lib.tree.root, item) ?? [];
    const out: string[] = [];
    let node: TreeItem = lib.tree.root;
    for (const i of path) {
      node = (node as TreeFolder).items[i] as TreeItem;
      out.push(node.name);
    }
    return out;
  }

  /** Mudou: a aba redesenha e a biblioteca em arquivo grava (ou fica marcada). */
  #changed(lib: UserLibrary): void {
    if (lib.kind === 'file') {
      if (lib.file && (lib.file.path || lib.file.handle)) void this.#save(lib);
      else lib.modified = true;
    }
    this.#bump();
  }

  /** Grava a árvore no mesmo arquivo; mudanças durante a gravação geram mais uma no fim. */
  async #save(lib: UserLibrary): Promise<void> {
    const running = this.#saving.get(lib.id);
    if (running) {
      running.again = true;
      return;
    }
    const job = { again: false };
    this.#saving.set(lib.id, job);
    try {
      do {
        job.again = false;
        const ref = await this.#app.files.host.save(this.#bytes(lib.tree), lib.file?.name ?? 'Biblioteca', 'library', lib.file, false, this.#saveOptions());
        if (ref) lib.file = ref;
      } while (job.again);
      lib.modified = false;
    } catch (e) {
      lib.modified = true;
      this.#error('Não foi possível gravar a biblioteca', `${libraryTitle(lib)}: ${message(e)}`);
    } finally {
      this.#saving.delete(lib.id);
      this.#bump();
    }
  }

  #bytes(tree: CircuitTree): Uint8Array {
    assignFileNames(tree.root);
    const bytes = saveTree(tree, { compress: this.#app.settings.value.save.compress });
    if (this.#app.settings.value.save.verify) loadDocument(bytes, { isKnownClass: null });
    return bytes;
  }

  #saveOptions() {
    const s = this.#app.settings.value.save;
    return { backup: s.backup, verify: s.verify };
  }

  /** Lembra as abertas com arquivo ou pasta conhecidos (desktop). */
  #remember(): void {
    const files = this.libraries.flatMap((l) => (l.kind === 'file' && l.file?.path ? [l.file.path] : []));
    const folders = this.libraries.flatMap((l) => (l.kind === 'folder' && l.folder?.path ? [l.folder.path] : []));
    this.#app.files.host.remember?.({ files, folders });
  }

  #error(title: string, text: string): void {
    this.#app.dialog.set({ kind: 'confirm', title, message: text });
  }
}

function sameFile(a: FileRef, b: FileRef): boolean {
  if (a.path && b.path) return a.path.toLowerCase() === b.path.toLowerCase();
  return a.handle !== undefined && a.handle === b.handle;
}

/** Nome livre na pasta (arquivo ou subpasta), sem diferenciar maiúsculas. */
function uniqueName(folder: TreeFolder, name: string): string {
  const used = new Set(folder.items.map((i) => i.name.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  const ext = /\.[^.]*$/.exec(name)?.[0] ?? '';
  const base = ext ? name.slice(0, -ext.length) : name;
  for (let k = 2; ; k++) {
    const candidate = `${base} (${k})${ext}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}
