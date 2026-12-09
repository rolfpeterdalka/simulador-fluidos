/**
 * Projeto aberto (4.4): a árvore de pastas e páginas, um editor por página
 * (criado na primeira vez que alguém pede), o nó escolhido na janela do
 * projeto e o que mudou desde a última gravação. As páginas vivem nos
 * editores; a árvore recebe o estado deles ao gravar (`snapshot`).
 *
 * A herança (6.1): os grupos herdáveis das páginas e das pastas vêm do
 * primeiro nó acima com valores próprios e, por fim, das opções globais
 * (`effectiveProperties`). Os atributos do projeto e das pastas chegam aos
 * textos pelo ambiente de cada editor (5.12, D99).
 */
import {
  ancestorsOf,
  assignFileNames,
  type CircuitPage,
  type CircuitTree,
  folderAttributes,
  type InheritableGroup,
  insertItem,
  itemAt,
  moveItem,
  type MoveDirection,
  moveStep,
  type PageProperties,
  pageCount,
  pageDescription,
  pathOf,
  removeItem,
  type RenumberOptions,
  type DrawingFrame,
  drawingFrameOf,
  drawingModule,
  drawingSizeMm,
  frameSize,
  inheritedFrame,
  renumberPages,
  resolveProperties,
  setFolderFrame,
  setPageInfo,
  treeFolder,
  treePage,
  type TreeFolder,
  type TreeItem,
  type TreePage,
  walkPages,
  type XmlElement,
} from '@sf/document';
import { applyLayers, factoryLayers, type LayerDef, layerEntries, nodeLayers, type PageEditor, withNodeLayers, type ProjectCable, readCables, readStrips, readTranslations, type TerminalStrip, type Translation, withCables, withStrips, withTranslations } from '@sf/editor';
import { Store } from '../app/store.ts';
import type { FileRef } from '../files/host.ts';

export interface ProjectState {
  tree: CircuitTree;
  file?: FileRef;
  /** Nó escolhido na janela do projeto. */
  selected: TreeItem;
  /** Muda a cada alteração da árvore (a janela do projeto redesenha). */
  revision: number;
  /** A árvore mudou desde a última gravação (as páginas contam pelos editores). */
  structureModified: boolean;
}

export class ProjectController {
  readonly state = new Store<ProjectState | undefined>(undefined);
  readonly #editors = new Map<TreePage, PageEditor>();
  readonly #pageOf = new Map<PageEditor, TreePage>();
  readonly #create: (page: CircuitPage) => PageEditor;
  /** Opções globais dos grupos herdáveis. */
  readonly #global: (group: InheritableGroup) => XmlElement | undefined;
  readonly #unwatch = new Map<PageEditor, () => void>();
  /** Tabela herdada de camadas por página, refeita só quando mudam as camadas do projeto ou das pastas (5.10). */
  readonly #layerMemo = new Map<TreePage, { key: string; base: LayerDef[] }>();

  constructor(create: (page: CircuitPage) => PageEditor, global: (group: InheritableGroup) => XmlElement | undefined) {
    this.#create = create;
    this.#global = global;
  }

  get project(): ProjectState | undefined {
    return this.state.state;
  }

  /** Abre a árvore como o projeto (o anterior já deve ter sido fechado). */
  load(tree: CircuitTree, file?: FileRef): void {
    this.#dropEditors();
    this.state.set({ tree, ...(file ? { file } : {}), selected: tree.root, revision: 0, structureModified: false });
    this.#refreshEnvironments();
  }

  /** Fecha o projeto: os editores das páginas deixam de existir. */
  close(): PageEditor[] {
    const editors = [...this.#editors.values()];
    this.#dropEditors();
    this.state.set(undefined);
    return editors;
  }

  #dropEditors(): void {
    for (const off of this.#unwatch.values()) off();
    this.#unwatch.clear();
    this.#editors.clear();
    this.#pageOf.clear();
    this.#layerMemo.clear();
  }

  /** Editor da página do projeto (criado na primeira vez). */
  editorOf(page: TreePage): PageEditor {
    let editor = this.#editors.get(page);
    if (!editor) {
      editor = this.#create(page.page);
      this.#editors.set(page, editor);
      this.#pageOf.set(editor, page);
      this.#setEnvironment(page, editor);
      // A descrição e o número aparecem na árvore.
      let label = labelOf(page, editor);
      const ed = editor;
      this.#unwatch.set(
        editor,
        editor.subscribe(() => {
          const now = labelOf(page, ed);
          if (now !== label) {
            label = now;
            this.#bump(false);
          }
        }),
      );
    }
    return editor;
  }

  /** Página do projeto de um editor; undefined para páginas avulsas. */
  pageOf(editor: PageEditor | undefined): TreePage | undefined {
    return editor ? this.#pageOf.get(editor) : undefined;
  }

  /** Editores de todas as páginas, na ordem da árvore (simulação do projeto). */
  allEditors(): PageEditor[] {
    const p = this.project;
    return p ? [...walkPages(p.tree.root)].map((page) => this.editorOf(page)) : [];
  }

  /** Há o que gravar: a árvore ou alguma página. */
  get modified(): boolean {
    const p = this.project;
    if (!p) return false;
    return p.structureModified || [...this.#editors.values()].some((e) => e.history.isModified);
  }

  select(item: TreeItem): void {
    const p = this.project;
    if (p && p.selected !== item) this.state.set({ ...p, selected: item });
  }

  /** Pasta onde entram os nós novos: a escolhida, ou a de quem está escolhido. */
  targetFolder(): TreeFolder | undefined {
    const p = this.project;
    if (!p) return undefined;
    if (p.selected.kind === 'folder') return p.selected;
    return ancestorsOf(p.tree.root, p.selected).at(-1) ?? p.tree.root;
  }

  /** Nova página vazia (Projeto > Nova página) depois da escolhida ou no fim da pasta. */
  addPage(page: CircuitPage, description?: string): TreePage | undefined {
    const p = this.project;
    const folder = this.targetFolder();
    if (!p || !folder) return undefined;
    if (description !== undefined) setPageInfo(page.properties, { description });
    const item = treePage(page);
    const parent = pathOf(p.tree.root, folder) ?? [];
    const after = p.selected.kind === 'page' ? pathOf(p.tree.root, p.selected) : undefined;
    insertItem(p.tree.root, parent, item, after && after.length === parent.length + 1 ? (after.at(-1) as number) + 1 : undefined);
    this.state.set({ ...p, selected: item });
    this.#bump(true);
    return item;
  }

  addFolder(name = 'Pasta'): TreeFolder | undefined {
    const p = this.project;
    const folder = this.targetFolder();
    if (!p || !folder) return undefined;
    const item = treeFolder(name);
    insertItem(p.tree.root, pathOf(p.tree.root, folder) ?? [], item);
    this.state.set({ ...p, selected: item });
    this.#bump(true);
    return item;
  }

  /** Tira o nó do projeto; devolve os editores das páginas que saíram (para fechar as janelas). */
  remove(item: TreeItem): PageEditor[] {
    const p = this.project;
    const path = p ? pathOf(p.tree.root, item) : undefined;
    if (!p || !path?.length) return [];
    const gone = item.kind === 'page' ? [item] : [...walkPages(item)];
    removeItem(p.tree.root, path);
    const editors = gone.flatMap((page) => {
      const e = this.#editors.get(page);
      if (!e) return [];
      this.#unwatch.get(e)?.();
      this.#unwatch.delete(e);
      this.#editors.delete(page);
      this.#pageOf.delete(e);
      return [e];
    });
    const parent = itemAt(p.tree.root, path.slice(0, -1)) ?? p.tree.root;
    this.state.set({ ...p, selected: parent });
    this.#bump(true);
    return editors;
  }

  /** Renomear (4.4): a página muda a descrição (desfazível nela); a pasta, o nome. */
  rename(item: TreeItem, text: string): void {
    const p = this.project;
    if (!p) return;
    if (item.kind === 'page') {
      this.editorOf(item).setPageProperties({ description: text });
      return;
    }
    item.name = text.trim();
    this.#bump(true);
  }

  /** Arrastar na árvore. */
  move(item: TreeItem, parent: TreeFolder, index: number): boolean {
    const p = this.project;
    const from = p ? pathOf(p.tree.root, item) : undefined;
    const to = p ? pathOf(p.tree.root, parent) : undefined;
    if (!p || !from || !to || !moveItem(p.tree.root, from, to, index)) return false;
    this.#bump(true);
    return true;
  }

  /** Ctrl + setas. */
  step(item: TreeItem, direction: MoveDirection): boolean {
    const p = this.project;
    const from = p ? pathOf(p.tree.root, item) : undefined;
    if (!p || !from || !moveStep(p.tree.root, from, direction)) return false;
    this.#bump(true);
    return true;
  }

  /** Renumerar páginas (4.4): o número vai para cada página, numa entrada de desfazer dela. */
  renumber(folder: TreeFolder, opts: RenumberOptions): number {
    const list = renumberPages(folder, opts);
    for (const { page, number } of list) this.editorOf(page).setPageProperties({ pageNumber: number });
    return list.length;
  }

  /** Mudou algo das propriedades do projeto ou de uma pasta (diálogo de propriedades). */
  changed(): void {
    this.#bump(true);
  }

  /** Réguas de bornes gravadas no projeto (6.6); sem projeto, nenhuma. */
  strips(): TerminalStrip[] {
    const root = this.project?.tree.root;
    return root ? readStrips(root.properties) : [];
  }

  setStrips(list: readonly TerminalStrip[]): void {
    const root = this.project?.tree.root;
    if (!root) return;
    root.properties = withStrips(root.properties, list);
    this.changed();
  }

  /** Cabos do projeto (6.6). */
  cables(): ProjectCable[] {
    const root = this.project?.tree.root;
    return root ? readCables(root.properties) : [];
  }

  setCables(list: readonly ProjectCable[]): void {
    const root = this.project?.tree.root;
    if (!root) return;
    root.properties = withCables(root.properties, list);
    this.changed();
  }

  /** Tabela de traduções do projeto (D145). */
  translations(): Translation[] {
    const root = this.project?.tree.root;
    return root ? readTranslations(root.properties) : [];
  }

  setTranslations(list: readonly Translation[]): void {
    const root = this.project?.tree.root;
    if (!root) return;
    root.properties = withTranslations(root.properties, list);
    this.changed();
  }

  /**
   * Camadas que a pasta herda (5.10): as de fábrica com as do projeto e das
   * pastas acima dela; o projeto recebeu as das opções ao ser criado.
   */
  layersAbove(folder: TreeFolder): LayerDef[] {
    const root = this.project?.tree.root;
    const above = root && folder !== root ? ancestorsOf(root, folder) : [];
    return above.reduce((t, f) => applyLayers(t, nodeLayers(f.properties)), factoryLayers());
  }

  /** Tabela de camadas do projeto ou da pasta (diálogo do nó). */
  folderLayers(folder: TreeFolder): LayerDef[] {
    return applyLayers(this.layersAbove(folder), nodeLayers(folder.properties));
  }

  /** Grava no nó só as camadas que mudam o que ele herda; as páginas abaixo passam a usá-las. */
  setFolderLayers(folder: TreeFolder, table: readonly LayerDef[]): void {
    folder.properties = withNodeLayers(folder.properties, layerEntries(table, this.layersAbove(folder)));
    this.changed();
  }

  /** O quadro que a pasta herdaria de cima (6.2); o projeto não herda. */
  frameAbove(folder: TreeFolder): DrawingFrame | undefined {
    const root = this.project?.tree.root;
    return root && folder !== root ? inheritedFrame(ancestorsOf(root, folder)) : undefined;
  }

  /**
   * Troca o quadro do projeto ou de uma pasta (6.2) e aplica o tamanho
   * preferido dele às páginas que passam a usá-lo (as que herdam, direto ou
   * por pastas que herdam). `size`: o tamanho de uma página usada como quadro.
   */
  setFolderFrame(folder: TreeFolder, frame: DrawingFrame, size?: { width: number; height: number }): void {
    setFolderFrame(folder, frame);
    this.changed();
    const sheet = frameSize(frame) ?? size;
    if (!sheet || frame.inherit) return;
    for (const page of this.#pagesUsing(folder)) this.editorOf(page).setPageProperties({ size: sheet });
  }

  /** Tamanho da folha ou módulo dados no nó (6.1): aplicados a todas as páginas abaixo dele. */
  applyToPages(folder: TreeFolder, info: { size?: { width: number; height: number }; module?: number }): void {
    for (const page of walkPages(folder)) this.editorOf(page).setPageProperties(info);
  }

  /** Tamanho e módulo da primeira página abaixo do nó (valores iniciais do diálogo do nó); sem páginas, os padrões. */
  pageDefaults(folder: TreeFolder): { size: { width: number; height: number }; module: number } {
    const first = walkPages(folder).next();
    const props = first.done ? undefined : (this.#editors.get(first.value)?.state.page ?? first.value.page).properties;
    return props ? { size: drawingSizeMm(props), module: drawingModule(props) } : { size: { width: 210, height: 297 }, module: 1.5 };
  }

  /** Páginas abaixo da pasta que usam o quadro dela. */
  #pagesUsing(folder: TreeFolder): TreePage[] {
    const out: TreePage[] = [];
    const walk = (f: TreeFolder) => {
      for (const item of f.items) {
        if (item.kind === 'page') {
          const editor = this.#editors.get(item);
          if (drawingFrameOf((editor?.state.page ?? item.page).properties).inherit) out.push(item);
        } else if (drawingFrameOf({ attrs: [], groups: item.properties }).inherit) walk(item);
      }
    };
    walk(folder);
    return out;
  }

  /** Propriedades da página com o que ela herda (6.1); páginas avulsas herdam só das opções globais. */
  effectiveProperties(editor: PageEditor): PageProperties {
    return resolveProperties(editor.state.page.properties, this.#levels(editor), this.#global);
  }

  /** O que a página herdaria de cima (diálogo de propriedades da página). */
  inheritedForPage(editor: PageEditor): PageProperties {
    return resolveProperties({ attrs: [], groups: [] }, this.#levels(editor), this.#global);
  }

  /** Propriedades das pastas acima da página, da mais próxima ao nó do projeto. */
  #levels(editor: PageEditor): XmlElement[][] {
    const page = this.pageOf(editor);
    const root = this.project?.tree.root;
    return page && root ? ancestorsOf(root, page).reverse().map((f) => f.properties) : [];
  }

  /** Propriedades que uma pasta herda de cima (diálogo de propriedades do nó). */
  inheritedFor(folder: TreeFolder): PageProperties {
    const root = this.project?.tree.root;
    const levels = root && folder !== root ? ancestorsOf(root, folder).reverse().map((f) => f.properties) : [];
    return resolveProperties({ attrs: [], groups: [] }, levels, this.#global);
  }

  /** A árvore com as páginas como estão nos editores e os nomes dos arquivos dados (gravar). */
  snapshot(): CircuitTree | undefined {
    const p = this.project;
    if (!p) return undefined;
    for (const [page, editor] of this.#editors) page.page = editor.state.page;
    assignFileNames(p.tree.root);
    this.#refreshEnvironments();
    return p.tree;
  }

  /** Gravado: nada mais a gravar. */
  markSaved(file: FileRef): void {
    const p = this.project;
    if (!p) return;
    for (const e of this.#editors.values()) e.history.markSaved();
    this.state.set({ ...p, file, structureModified: false, revision: p.revision + 1 });
    this.#refreshEnvironments();
  }

  #bump(structure: boolean): void {
    const p = this.project;
    if (!p) return;
    this.state.set({ ...p, revision: p.revision + 1, structureModified: p.structureModified || structure });
    if (structure) this.#refreshEnvironments();
  }

  /** Ambiente dos textos de cada página (5.12): arquivo, projeto, pastas e total de páginas. */
  #refreshEnvironments(): void {
    for (const [page, editor] of this.#editors) this.#setEnvironment(page, editor);
  }

  #setEnvironment(page: TreePage, editor: PageEditor): void {
    const p = this.project;
    if (!p) return;
    const root = p.tree.root;
    const folders = ancestorsOf(root, page);
    const parent = folders.at(-1);
    const frame = inheritedFrame(folders);
    const levels = folders.map((f) => nodeLayers(f.properties));
    const key = JSON.stringify(levels);
    let memo = this.#layerMemo.get(page);
    if (memo?.key !== key) {
      memo = { key, base: levels.reduce((t, l) => applyLayers(t, l), factoryLayers()) };
      this.#layerMemo.set(page, memo);
    }
    editor.setLayers({ base: memo.base });
    editor.setEnvironment({
      ...(frame ? { frame } : {}),
      ...(page.name ? { file: { name: page.name, ...(p.file?.modified ? { modified: p.file.modified } : {}) } } : {}),
      ...(parent ? { parentDescription: parent.name } : {}),
      project: { description: root.name, ...(p.file?.path ? { path: p.file.path } : p.file ? { path: p.file.name } : {}), attributes: folderAttributes(root) },
      folders: folders.slice(1).map((f) => folderAttributes(f)),
      totalPages: pageCount(root),
    });
  }
}

/** Texto da página na árvore: número e descrição. */
export function labelOf(page: TreePage, editor?: PageEditor): string {
  const props = editor?.state.page.properties ?? page.page.properties;
  const number = props.attrs.find(([k]) => k === 'page-number')?.[1] ?? '';
  const description = pageDescription(props) || page.name || 'Página sem descrição';
  return number ? `${number} – ${description}` : description;
}
