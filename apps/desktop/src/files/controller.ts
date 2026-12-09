/**
 * Comandos de arquivo (4.2): Novo, Abrir, Salvar, Salvar como, Salvar tudo,
 * Fechar arquivo e Fechar projeto. Há um projeto aberto por vez (4.4) e
 * páginas avulsas, cada uma no seu arquivo. Antes de descartar alterações,
 * a pergunta "salvar?" com Sim, Não e Cancelar. Modelo proposto (D109):
 * Novo cria um projeto novo com uma página (o projeto vazio e intocado da
 * partida é só trocado); Abrir aceita projeto ou página, e a página vira
 * projeto com a opção "abrir páginas avulsas como projeto" (4.8).
 */
import {
  type CircuitTree,
  createPage,
  createProject,
  type DrawingFrame,
  drawingSizeMm,
  type FrameSpec,
  FormatError,
  frameFromPage,
  frameSize,
  loadDocument,
  loadPage,
  type LoadWarning,
  pageCount,
  pageDescription,
  savePage,
  saveTree,
  setDrawingFrame,
  setDrawingSize,
  setPageInfo,
  type TreeItem,
  treePage,
  walkPages,
} from '@sf/document';
import { factoryLayers, layerEntries, type PageEditor, withNodeLayers } from '@sf/editor';
import type { App } from '../app/app.ts';
import { Store } from '../app/store.ts';
import { labelOf } from '../project/controller.ts';
import { defaultHost, type FileHost, type FileRef, kindOfName, type SaveOptions, withExtension } from './host.ts';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export class FilesController {
  readonly host: FileHost;
  /** Páginas avulsas abertas e o arquivo de cada uma (sem arquivo: nunca gravada). */
  readonly loose = new Store<ReadonlyMap<PageEditor, FileRef | undefined>>(new Map());
  readonly #app: App;
  #projects = 0;
  #pages = 0;

  constructor(app: App, host: FileHost = defaultHost()) {
    this.#app = app;
    this.host = host;
  }

  // ── Novo e abrir ────────────────────────────────────────────────────

  /** Árvore de projeto novo, com as camadas padrão das opções copiadas para o nó do projeto (5.10). */
  #newTree(name: string): CircuitTree {
    const tree = createProject(name);
    tree.root.properties = withNodeLayers(tree.root.properties, layerEntries(this.#app.globalLayers(), factoryLayers()));
    return tree;
  }

  /** Projeto novo com uma página, aberta numa janela (Novo, Ctrl+N). */
  newProject(): void {
    this.#leaveProject(() => {
      const tree = this.#newTree(`Projeto ${++this.#projects}`);
      this.#app.project.load(tree);
      this.#app.workspace.showProject(true);
      const first = tree.root.items[0];
      if (first?.kind === 'page') this.openProjectPage(first);
    });
  }

  /** Abre a página do projeto numa janela (duplo clique na árvore). */
  openProjectPage(page: Parameters<App['project']['editorOf']>[0]): void {
    const editor = this.#app.project.editorOf(page);
    this.#app.documents.open(editor, labelOf(page, editor));
  }

  /** Página avulsa nova, fora do projeto. */
  newLoosePage(): PageEditor {
    const page = createPage();
    setPageInfo(page.properties, { description: `Página avulsa ${++this.#pages}` });
    const editor = this.#app.documents.createEditor(page);
    this.#setLoose(editor, undefined);
    this.#app.documents.open(editor);
    return editor;
  }

  /** Página nova a partir de um modelo de página (7.3): sem arquivo, com a descrição do modelo. */
  openPageTemplate(bytes: Uint8Array, name: string): boolean {
    try {
      const { page, warnings } = loadPage(bytes);
      if (!pageDescription(page.properties)) setPageInfo(page.properties, { description: `${name} ${++this.#pages}` });
      const editor = this.#app.documents.createEditor(page);
      this.#setLoose(editor, undefined);
      this.#app.documents.open(editor);
      this.#warn(name, warnings);
      return true;
    } catch (e) {
      this.#error('Não foi possível usar o modelo', `${name}: ${e instanceof FormatError ? e.message : message(e)}`);
      return false;
    }
  }

  /** Quadro de um arquivo de quadro ou página (modelos de quadro, 7.3). */
  frameFromBytes(bytes: Uint8Array, name: string): { frame: DrawingFrame; size: { width: number; height: number } } | undefined {
    return this.#frameOf(bytes, name);
  }

  /** Abrir (Ctrl+O): projeto, modelo de projeto ou página. */
  /**
   * Escolher um quadro de desenho (6.2): um arquivo de quadro ou qualquer
   * página, que serve de quadro com os objetos dela. Devolve o quadro e o
   * tamanho da folha que ele pede.
   */
  async chooseFrame(): Promise<{ frame: DrawingFrame; size: { width: number; height: number } } | undefined> {
    const file = await this.host.open(['frame', 'page']).catch((e: unknown) => {
      this.#error('Não foi possível abrir', message(e));
      return undefined;
    });
    return file && this.#frameOf(file.bytes, file.ref.path ?? file.ref.name);
  }

  /** Recarregar o arquivo do quadro (6.2); só onde o host lê caminhos (desktop). */
  get canReloadFrame(): boolean {
    return this.host.read !== undefined;
  }

  async reloadFrame(file: string): Promise<{ frame: DrawingFrame; size: { width: number; height: number } } | undefined> {
    const opened = await this.host.read?.(file).catch((e: unknown) => {
      this.#error('Não foi possível recarregar o quadro', `${file}: ${message(e)}`);
      return undefined;
    });
    if (!opened) return undefined;
    return this.#frameOf(opened.bytes, file);
  }

  #frameOf(bytes: Uint8Array, name: string): { frame: DrawingFrame; size: { width: number; height: number } } | undefined {
    try {
      const { page } = loadPage(bytes);
      const frame = frameFromPage(page, name);
      return { frame, size: frameSize(frame) ?? drawingSizeMm(page.properties) };
    } catch (e) {
      this.#error('Não foi possível abrir o quadro', `${name}: ${e instanceof FormatError ? e.message : message(e)}`);
      return undefined;
    }
  }

  /** Gravar um quadro do editor de quadros como arquivo de quadro (6.2). Devolve o arquivo gravado. */
  async saveFrame(spec: FrameSpec): Promise<FileRef | undefined> {
    const page = createPage();
    setDrawingFrame(page.properties, { inherit: false, spec });
    setDrawingSize(page.properties, spec.width, spec.height);
    try {
      const bytes = savePage(page, { compress: this.#app.settings.value.save.compress, asFrame: true });
      const ref = await this.host.save(bytes, spec.name || 'Quadro', 'frame', undefined, true, this.#saveOptions());
      if (ref) this.#app.ui.update({ message: `Quadro gravado: ${ref.name}` });
      return ref;
    } catch (e) {
      this.#error('Não foi possível gravar', message(e));
      return undefined;
    }
  }

  async open(): Promise<void> {
    let file;
    try {
      file = await this.host.open(['project', 'page']);
    } catch (e) {
      this.#error('Não foi possível abrir', message(e));
      return;
    }
    if (file) this.openBytes(file.bytes, file.ref);
  }

  /** Abre os arquivos recebidos pelo aplicativo de desktop (linha de comando, associação de arquivos), um após o outro. */
  async openPaths(paths: readonly string[]): Promise<void> {
    for (const path of paths) {
      try {
        const file = await this.host.read?.(path);
        if (file) this.openBytes(file.bytes, file.ref);
      } catch (e) {
        this.#error('Não foi possível abrir', `${path}: ${message(e)}`);
      }
    }
  }

  /** Abre um arquivo já lido (também usado pelo arrastar de arquivos e pelos testes). */
  openBytes(bytes: Uint8Array, ref: FileRef): void {
    let loaded;
    try {
      const kind = kindOfName(ref.name);
      loaded = loadDocument(bytes, kind === 'project' || kind === 'library' ? { treeKind: kind } : {});
    } catch (e) {
      this.#error('Não foi possível abrir', `${ref.name}: ${e instanceof FormatError ? e.message : message(e)}`);
      return;
    }
    if (loaded.kind === 'tree') {
      const tree = loaded.tree;
      // Biblioteca de símbolos (4.3): abre numa aba da janela da biblioteca.
      if (tree.kind === 'library') {
        this.#app.libraries.addTree(tree, ref);
        this.#app.workspace.showLibrary(true);
        this.#warn(ref.name, loaded.warnings);
        return;
      }
      this.#leaveProject(() => {
        // Modelo de projeto (19.1): abre como projeto novo, sem arquivo.
        const template = tree.kind === 'project-template';
        if (template) tree.kind = 'project';
        this.#app.project.load(tree, template ? undefined : ref);
        this.#app.workspace.showProject(true);
        const first = this.#app.project.allEditors()[0];
        const page = first ? this.#app.project.pageOf(first) : undefined;
        if (page) this.openProjectPage(page);
        this.#warn(ref.name, loaded.warnings);
      });
      return;
    }
    const page = loaded.page;
    if (this.#app.settings.value.general.openPagesAsProject) {
      this.#leaveProject(() => {
        const tree = this.#newTree(pageDescription(page.properties) || ref.name.replace(/\.[^.]*$/, ''));
        tree.root.items = [treePage(page, ref.name)];
        this.#app.project.load(tree);
        this.#app.workspace.showProject(true);
        const item = tree.root.items[0];
        if (item?.kind === 'page') this.openProjectPage(item);
        this.#warn(ref.name, loaded.warnings);
      });
      return;
    }
    const editor = this.#app.documents.createEditor(page);
    this.#setLoose(editor, ref);
    this.#app.documents.open(editor, ref.name);
    this.#warn(ref.name, loaded.warnings);
  }

  /** Nova página vazia no projeto (Projeto > Nova página), aberta numa janela. */
  newProjectPage(): void {
    const project = this.#app.project;
    if (!project.project) return;
    const page = createPage(String(pageCount(project.project.tree.root) + 1));
    const item = project.addPage(page, `Página ${pageCount(project.project.tree.root) + 1}`);
    if (item) this.openProjectPage(item);
  }

  /** Adicionar página existente (4.4): uma cópia do arquivo de página entra no projeto. */
  async addExistingPage(): Promise<void> {
    if (!this.#app.project.project) return;
    try {
      const file = await this.host.open(['page']);
      if (!file) return;
      const { page, warnings } = loadPage(file.bytes);
      const item = this.#app.project.addPage(page);
      if (item) this.openProjectPage(item);
      this.#warn(file.ref.name, warnings);
    } catch (e) {
      this.#error('Não foi possível adicionar a página', message(e));
    }
  }

  /** Tira o nó do projeto (4.4), com confirmação; as janelas das páginas dele fecham. */
  removeNode(item: TreeItem): void {
    const project = this.#app.project;
    if (!project.project || item === project.project.tree.root) return;
    const what = item.kind === 'page' ? `a página "${labelOf(item, project.editorOf(item))}"` : `a pasta "${item.name}" e as páginas dela`;
    this.#app.dialog.set({
      kind: 'confirm',
      title: 'Excluir do projeto',
      message: `Excluir ${what} do projeto? A exclusão não pode ser desfeita.`,
      yes: 'Excluir',
      onYes: () => {
        for (const editor of project.remove(item)) {
          this.#closeAllOf(editor);
          this.#app.simulation.stop(editor, false);
        }
      },
    });
  }

  /** Fecha as janelas das páginas do nó (menu de contexto, 4.4). */
  closeNodeWindows(item: TreeItem): void {
    const project = this.#app.project;
    const pages = item.kind === 'page' ? [item] : [...walkPages(item)];
    for (const page of pages) this.#closeAllOf(project.editorOf(page));
  }

  /** Fecha todas as janelas da página do editor, sem perguntar. */
  #closeAllOf(editor: PageEditor): void {
    for (const win of this.#app.documents.windowsOf(editor)) this.#app.workspace.closeWindow(win.id);
  }

  // ── Gravar ──────────────────────────────────────────────────────────

  /** Salvar (Ctrl+S): o documento da janela ativa; sem janela de página avulsa, o projeto. */
  async save(): Promise<boolean> {
    const editor = this.#app.editor;
    if (editor && this.loose.state.has(editor)) return this.saveLoose(editor, false);
    return this.saveProject(false);
  }

  /** Salvar como: pergunta sempre onde gravar. */
  async saveAs(): Promise<boolean> {
    const editor = this.#app.editor;
    if (editor && this.loose.state.has(editor)) return this.saveLoose(editor, true);
    return this.saveProject(true);
  }

  /** Salvar tudo: o projeto e as páginas avulsas alteradas. */
  async saveAll(): Promise<boolean> {
    if (this.#app.project.project && (this.#app.project.modified || !this.#app.project.project.file) && !(await this.saveProject(false))) return false;
    for (const editor of this.loose.state.keys()) {
      if ((editor.history.isModified || !this.loose.state.get(editor)) && !(await this.saveLoose(editor, false))) return false;
    }
    return true;
  }

  async saveProject(ask: boolean): Promise<boolean> {
    const project = this.#app.project;
    const tree = project.snapshot();
    if (!tree) return false;
    const opts = this.#app.settings.value.save;
    try {
      const bytes = saveTree(tree, { compress: opts.compress });
      if (opts.verify) loadDocument(bytes, { isKnownClass: null });
      const ref = await this.host.save(bytes, project.project?.file?.name ?? (tree.root.name || 'Projeto'), 'project', project.project?.file, ask || !project.project?.file, this.#saveOptions());
      if (!ref) return false;
      project.markSaved(ref);
      this.#app.ui.update({ message: `Projeto gravado: ${ref.name}` });
      return true;
    } catch (e) {
      this.#error('Não foi possível gravar', message(e));
      return false;
    }
  }

  async saveLoose(editor: PageEditor, ask: boolean): Promise<boolean> {
    const ref = this.loose.state.get(editor);
    const opts = this.#app.settings.value.save;
    try {
      const bytes = savePage(editor.state.page, { compress: opts.compress });
      if (opts.verify) loadDocument(bytes, { isKnownClass: null });
      const name = ref?.name ?? withExtension(pageDescription(editor.state.page.properties) || 'pagina', 'page');
      const saved = await this.host.save(bytes, name, 'page', ref, ask || !ref, this.#saveOptions());
      if (!saved) return false;
      editor.history.markSaved();
      this.#setLoose(editor, saved);
      this.#app.ui.update({ message: `Página gravada: ${saved.name}` });
      return true;
    } catch (e) {
      this.#error('Não foi possível gravar', message(e));
      return false;
    }
  }

  // ── Fechar ──────────────────────────────────────────────────────────

  /** Fechar arquivo (Ctrl+W) ou o X da janela: página avulsa alterada pergunta antes. */
  closeWindow(id: string): void {
    this.#closeWindow(id, () => undefined);
  }

  /** Fechar todas (página Vista, 4.1): uma janela de cada vez; Cancelar numa pergunta para ali. */
  closeAllWindows(): void {
    const ids = this.#app.documents.all().map((p) => p.id);
    const next = (i: number): void => {
      const id = ids[i];
      if (id !== undefined) this.#closeWindow(id, () => next(i + 1));
    };
    next(0);
  }

  /** Outra janela da mesma página (4.1) fecha sem perguntar; a última da página avulsa alterada pergunta. */
  #closeWindow(id: string, then: () => void): void {
    const win = this.#app.documents.get(id);
    if (!win) return then();
    const editor = win.editor;
    const last = this.#app.documents.windowsOf(editor).length === 1;
    const close = () => {
      this.#app.workspace.closeWindow(id);
      if (last && this.loose.state.has(editor)) this.#dropLoose(editor);
      then();
    };
    if (last && this.loose.state.has(editor) && editor.history.isModified) {
      this.#askSave(`na página "${pageDescription(editor.state.page.properties) || win.title}"`, () => this.saveLoose(editor, false), close);
    } else close();
  }

  /** Fechar projeto: pergunta se há alterações; fecha as janelas das páginas dele. */
  closeProject(): void {
    this.#leaveProject(() => undefined);
  }

  /** Há o que salvar no projeto ou nas páginas avulsas (aviso ao sair, 4.2). */
  get hasChanges(): boolean {
    return this.#app.project.modified || [...this.loose.state.keys()].some((e) => e.history.isModified) || this.#app.libraries.hasChanges;
  }

  /**
   * Sair do aplicativo de desktop (4.2): pergunta pelo projeto, por cada
   * página avulsa e por cada biblioteca alterada, uma de cada vez; `done`
   * só se nenhuma pergunta foi cancelada nem uma gravação falhou.
   */
  quit(done: () => void): void {
    const pages = [...this.loose.state.keys()].filter((e) => e.history.isModified);
    const next = (i: number): void => {
      const editor = pages[i];
      if (!editor) return this.#app.libraries.confirmQuit(done);
      const title = pageDescription(editor.state.page.properties) || this.#app.documents.windowOf(editor)?.title || this.loose.state.get(editor)?.name || 'sem nome';
      this.#askSave(`na página "${title}"`, () => this.saveLoose(editor, false), () => next(i + 1));
    };
    const p = this.#app.project.project;
    if (p && this.#app.project.modified) this.#askSave(`no projeto "${p.tree.root.name}"`, () => this.saveProject(false), () => next(0));
    else next(0);
  }

  #saveOptions(): SaveOptions {
    const { backup, verify, projectFolder } = this.#app.settings.value.save;
    return { backup, verify, projectFolder };
  }

  /** Antes de trocar ou fechar o projeto: salvar? Depois fecha as janelas dele e segue. */
  #leaveProject(then: () => void): void {
    const project = this.#app.project;
    const p = project.project;
    const go = () => {
      for (const editor of project.close()) {
        this.#closeAllOf(editor);
        this.#app.simulation.stop(editor, false);
      }
      this.#app.workspace.showProject(false);
      then();
    };
    // Sem alterações (também o projeto novo da partida, intocado), sai sem perguntar.
    if (!p || !project.modified) return go();
    this.#askSave(`no projeto "${p.tree.root.name}"`, () => this.saveProject(false), go);
  }

  #askSave(what: string, save: () => Promise<boolean>, then: () => void): void {
    this.#app.dialog.set({
      kind: 'confirm',
      title: 'Salvar alterações',
      message: `Salvar as alterações ${what}?`,
      yes: 'Salvar',
      onYes: () => {
        void save().then((ok) => ok && then());
      },
      no: 'Não salvar',
      onNo: then,
    });
  }

  #setLoose(editor: PageEditor, ref: FileRef | undefined): void {
    this.loose.set(new Map(this.loose.state).set(editor, ref));
    editor.setEnvironment(ref ? { file: { name: ref.name, ...(ref.path ? { path: ref.path } : {}), ...(ref.modified ? { modified: ref.modified } : {}) } } : {});
  }

  #dropLoose(editor: PageEditor): void {
    const next = new Map(this.loose.state);
    next.delete(editor);
    this.loose.set(next);
  }

  #warn(name: string, warnings: readonly LoadWarning[]): void {
    if (!warnings.length) return;
    const list = warnings.slice(0, 12).map((w) => `• ${w.message}`);
    this.#app.dialog.set({ kind: 'confirm', title: 'Avisos da leitura', message: `${name}:\n${list.join('\n')}${warnings.length > 12 ? `\n… e mais ${warnings.length - 12}` : ''}` });
  }

  #error(title: string, text: string): void {
    this.#app.dialog.set({ kind: 'confirm', title, message: text });
  }
}
