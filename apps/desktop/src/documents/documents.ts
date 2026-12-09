/**
 * Janelas de documento (4.1): uma por página aberta, com o editor dela. Os
 * editores são criados aqui (as páginas do projeto e as avulsas), com as
 * mesmas opções; a área de trabalho mostra cada janela aberta e o editor
 * ativo é o da janela em foco.
 *
 * Nova janela da mesma página (4.1, D115): outra janela com o mesmo editor
 * (o mesmo documento, seleção e desfazer). O editor tem uma vista só; a
 * janela sob o mouse ou em foco manda nela, e as outras guardam a própria
 * vista (posição, zoom e tamanho) e desenham com ela.
 */
import type { CircuitPage } from '@sf/document';
import { canvasMeasure, type EditorOptions, PageEditor, type ScreenSize, type View } from '@sf/editor';
import { Store } from '../app/store.ts';

export interface OpenPage {
  id: string;
  /** Nome provisório da janela, enquanto a página não tem descrição. */
  title: string;
  editor: PageEditor;
  /** Número da janela entre as da mesma página (2, 3...), no título; ausente na primeira. */
  copy?: number;
}

/** Vista guardada de uma janela que não manda no editor agora. */
export interface Viewport {
  view: View;
  size: ScreenSize;
}

/** Opções dos editores: textos medidos com um Canvas fora da tela, a mesma fonte do desenho. */
function editorOptions(): EditorOptions {
  const g = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  return g ? { measure: canvasMeasure(g) } : {};
}

export class DocumentsController {
  readonly #options = editorOptions();
  readonly #pages = new Map<string, OpenPage>();
  readonly #openListeners = new Set<(page: OpenPage) => void>();
  readonly #closeListeners = new Set<(page: OpenPage) => void>();
  readonly #createListeners = new Set<(editor: PageEditor) => void>();
  /** Editor da janela de documento ativa. */
  readonly active = new Store<PageEditor | undefined>(undefined);
  /** Janelas abertas (muda ao abrir e fechar). */
  readonly windows = new Store(0);
  /** Muda quando a vista guardada de alguma janela muda (as outras janelas da mesma página redesenham). */
  readonly views = new Store(0);
  /** Janela ativa. */
  activeId: string | undefined;
  #counter = 0;
  readonly #owner = new Map<PageEditor, string>();
  readonly #viewports = new Map<string, Viewport>();

  all(): OpenPage[] {
    return [...this.#pages.values()];
  }

  get(id: string): OpenPage | undefined {
    return this.#pages.get(id);
  }

  /** Janela da página do editor, se aberta. */
  windowOf(editor: PageEditor): OpenPage | undefined {
    return this.all().find((p) => p.editor === editor);
  }

  /** Todas as janelas da página do editor. */
  windowsOf(editor: PageEditor): OpenPage[] {
    return this.all().filter((p) => p.editor === editor);
  }

  /** Nova janela da mesma página (4.1), já ativa e com a vista da janela de origem. */
  openAnother(editor: PageEditor): OpenPage | undefined {
    const same = this.windowsOf(editor);
    const first = same[0];
    if (!first) return undefined;
    const n = ++this.#counter;
    const copy = Math.max(1, ...same.map((p) => p.copy ?? 1)) + 1;
    const page: OpenPage = { id: `page-${n}`, title: first.title, editor, copy };
    this.#pages.set(page.id, page);
    for (const l of this.#openListeners) l(page);
    this.activate(page.id);
    this.windows.set((k) => k + 1);
    return page;
  }

  /**
   * A janela passa a mandar na vista do editor: as outras da mesma página
   * guardam a delas e a janela recupera a sua, se tinha uma guardada.
   */
  claimView(id: string | undefined): void {
    const page = id === undefined ? undefined : this.#pages.get(id);
    if (!page) return;
    const editor = page.editor;
    const owner = this.#owner.get(editor);
    if (owner === page.id) return;
    const mine = this.#viewports.get(page.id);
    this.#viewports.delete(page.id);
    const others = this.windowsOf(editor).filter((p) => p !== page);
    if (others.length) {
      const current: Viewport = { view: editor.state.view, size: editor.state.size };
      for (const p of others) if (p.id === owner || !this.#viewports.has(p.id)) this.#viewports.set(p.id, current);
      this.#owner.set(editor, page.id);
    } else this.#owner.delete(editor);
    if (mine) editor.setViewport(mine.view, mine.size);
    if (mine || others.length) this.views.set((k) => k + 1);
  }

  /** Devolve a vista à janela ativa, se ela é outra da mesma página (o mouse saiu de uma janela). */
  claimActive(editor: PageEditor): void {
    const id = this.activeId;
    if (id !== undefined && this.#pages.get(id)?.editor === editor) this.claimView(id);
  }

  /** A janela manda na vista do editor (a única da página também manda). */
  ownsView(id: string): boolean {
    const page = this.#pages.get(id);
    if (!page) return false;
    const owner = this.#owner.get(page.editor);
    return owner === undefined ? !this.#viewports.has(id) : owner === id;
  }

  /** Vista guardada da janela que não manda no editor; undefined quando ela usa a do editor. */
  viewportOf(id: string): Viewport | undefined {
    return this.ownsView(id) ? undefined : this.#viewports.get(id);
  }

  /** Novo tamanho de uma janela que não manda na vista. */
  resizeView(id: string, size: ScreenSize): void {
    const vp = this.#viewports.get(id);
    if (!vp || (vp.size.width === size.width && vp.size.height === size.height)) return;
    this.#viewports.set(id, { ...vp, size });
    this.views.set((k) => k + 1);
  }

  /** Avisa quando uma janela é aberta (a área de trabalho cria o painel). */
  onOpen(listener: (page: OpenPage) => void): () => void {
    this.#openListeners.add(listener);
    return () => this.#openListeners.delete(listener);
  }

  /** Avisa quando uma janela é fechada. */
  onClose(listener: (page: OpenPage) => void): () => void {
    this.#closeListeners.add(listener);
    return () => this.#closeListeners.delete(listener);
  }

  /** Avisa quando um editor é criado (as opções do usuário valem para ele). */
  onCreate(listener: (editor: PageEditor) => void): () => void {
    this.#createListeners.add(listener);
    return () => this.#createListeners.delete(listener);
  }

  /** Editor de uma página, com as opções do aplicativo. */
  createEditor(page: CircuitPage): PageEditor {
    const editor = new PageEditor(page, this.#options);
    for (const l of this.#createListeners) l(editor);
    return editor;
  }

  /** Abre (ou traz à frente) a janela da página do editor. */
  open(editor: PageEditor, title?: string): OpenPage {
    const known = this.windowOf(editor);
    if (known) {
      this.activate(known.id);
      return known;
    }
    const n = ++this.#counter;
    const page: OpenPage = { id: `page-${n}`, title: title ?? `Página ${n}`, editor };
    this.#pages.set(page.id, page);
    for (const l of this.#openListeners) l(page);
    this.activate(page.id);
    this.windows.set((k) => k + 1);
    return page;
  }

  activate(id: string | undefined): void {
    this.activeId = id !== undefined && this.#pages.has(id) ? id : undefined;
    const page = id === undefined ? undefined : this.#pages.get(id);
    // A janela ativa manda na vista: zoom e rolagem da faixa valem para ela.
    if (page) this.claimView(page.id);
    this.active.set(page?.editor);
  }

  /** Fecha a janela (o painel já saiu da área de trabalho ou vai sair). */
  close(id: string): void {
    const page = this.#pages.get(id);
    if (!page) return;
    this.#pages.delete(id);
    this.#viewports.delete(id);
    if (this.activeId === id) this.activeId = undefined;
    // Saiu a janela que mandava na vista: outra da mesma página assume com a vista dela.
    if (this.#owner.get(page.editor) === id) {
      this.#owner.delete(page.editor);
      const heir = this.windowOf(page.editor);
      if (heir) this.claimView(heir.id);
    }
    const remains = this.windowOf(page.editor) !== undefined;
    if (!remains) this.#owner.delete(page.editor);
    if (this.active.state === page.editor && !remains) this.active.set(undefined);
    for (const l of this.#closeListeners) l(page);
    this.windows.set((k) => k + 1);
  }
}
