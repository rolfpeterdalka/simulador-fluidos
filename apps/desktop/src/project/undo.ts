/**
 * Desfazer comum a todas as páginas do projeto (5.15; opção da página Geral,
 * 4.8). Cada página continua com a sua pilha (EditHistory); aqui fica só a
 * ordem em que as páginas receberam edições, e Desfazer volta a última
 * edição do projeto, em qualquer página. Modelo proposto (D109): as
 * mudanças da árvore (mover, renomear pasta) não entram na pilha.
 */
import type { PageEditor } from '@sf/editor';
import type { ProjectController } from './controller.ts';

export class ProjectUndo {
  readonly #project: ProjectController;
  readonly #enabled: () => boolean;
  #undo: PageEditor[] = [];
  #redo: PageEditor[] = [];
  #replaying = false;

  constructor(project: ProjectController, enabled: () => boolean) {
    this.#project = project;
    this.#enabled = enabled;
  }

  /** Acompanha as edições do editor (chamado para cada editor criado). */
  track(editor: PageEditor): void {
    editor.history.onEntry(() => {
      if (this.#replaying || !this.#project.pageOf(editor)) return;
      this.#undo.push(editor);
      this.#redo = [];
    });
  }

  /** A opção está ligada e o editor é de uma página do projeto. */
  appliesTo(editor: PageEditor | undefined): boolean {
    return this.#enabled() && this.#project.pageOf(editor) !== undefined;
  }

  #live(stack: PageEditor[], can: (e: PageEditor) => boolean): PageEditor | undefined {
    while (stack.length) {
      const e = stack.at(-1) as PageEditor;
      if (this.#project.pageOf(e) && can(e)) return e;
      stack.pop();
    }
    return undefined;
  }

  get canUndo(): boolean {
    return this.#live(this.#undo, (e) => e.history.canUndo) !== undefined;
  }

  get canRedo(): boolean {
    return this.#live(this.#redo, (e) => e.history.canRedo) !== undefined;
  }

  /** Desfaz a última edição do projeto; devolve a página em que ela estava. */
  undo(): PageEditor | undefined {
    const e = this.#live(this.#undo, (x) => x.history.canUndo);
    if (!e || !this.#replay(() => e.undo())) return undefined;
    this.#undo.pop();
    this.#redo.push(e);
    return e;
  }

  redo(): PageEditor | undefined {
    const e = this.#live(this.#redo, (x) => x.history.canRedo);
    if (!e || !this.#replay(() => e.redo())) return undefined;
    this.#redo.pop();
    this.#undo.push(e);
    return e;
  }

  /** Projeto trocado ou fechado. */
  clear(): void {
    this.#undo = [];
    this.#redo = [];
  }

  #replay(run: () => boolean): boolean {
    this.#replaying = true;
    try {
      return run();
    } finally {
      this.#replaying = false;
    }
  }
}
