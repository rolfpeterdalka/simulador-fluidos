/**
 * Desfazer e refazer (5.15) por patches do Immer: cada edição guarda só o que
 * mudou e o inverso. Uma instância por página, ou uma para o projeto quando a
 * opção "desfazer comum a todas as páginas" estiver ligada.
 */
import { applyPatches, enablePatches, produceWithPatches, type Draft, type Patch } from 'immer';

enablePatches();

export type Recipe<T> = (draft: Draft<T>) => void;

interface Entry {
  label: string;
  patches: Patch[];
  inverse: Patch[];
}

export interface HistoryOptions {
  /** Níveis guardados; padrão ilimitado (5.15 pede ao menos 100). */
  limit?: number;
}

export class EditHistory<T> {
  private state: T;
  private readonly limit: number;
  private undoStack: Entry[] = [];
  private redoStack: Entry[] = [];
  /** Contador de versões, para saber se há alterações desde a última gravação. */
  private revision = 0;
  private savedRevision = 0;
  private readonly listeners = new Set<(state: T) => void>();
  private readonly entryListeners = new Set<() => void>();
  /** Grupos abertos (`group`); o limite da pilha só vale ao fechar o de fora. */
  private grouping = 0;

  constructor(initial: T, options: HistoryOptions = {}) {
    this.state = initial;
    this.limit = Math.max(1, options.limit ?? Number.POSITIVE_INFINITY);
  }

  get current(): T {
    return this.state;
  }

  /** Aplica uma edição desfazível. Sem mudança, nada entra na pilha. */
  apply(label: string, recipe: Recipe<T>): T {
    const [next, patches, inverse] = produceWithPatches(this.state, recipe);
    if (patches.length === 0) return this.state;
    this.undoStack.push({ label, patches, inverse });
    if (!this.grouping && this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
    this.set(next as T);
    if (!this.grouping) this.entryAdded();
    return this.state;
  }

  /**
   * Junta numa só entrada da pilha as edições feitas em `run` (por exemplo as
   * abas de um diálogo, 5.12): cada uma vê o resultado das anteriores e um
   * desfazer volta todas. Grupos dentro de grupos se juntam ao de fora.
   */
  group(label: string, run: () => void): void {
    const start = this.undoStack.length;
    this.grouping++;
    try {
      run();
    } finally {
      this.grouping--;
    }
    const added = this.undoStack.splice(start);
    if (added.length) this.undoStack.push({ label, patches: added.flatMap((e) => e.patches), inverse: added.reverse().flatMap((e) => e.inverse) });
    if (!this.grouping) while (this.undoStack.length > this.limit) this.undoStack.shift();
    if (!this.grouping && added.length) this.entryAdded();
  }

  /**
   * Avisa quando uma entrada nova entra na pilha de desfazer (uma edição ou
   * um grupo fechado): o desfazer comum do projeto segue a ordem delas (5.15).
   */
  onEntry(listener: () => void): () => void {
    this.entryListeners.add(listener);
    return () => this.entryListeners.delete(listener);
  }

  private entryAdded(): void {
    for (const l of this.entryListeners) l();
  }

  /**
   * Mudança fora da pilha (ajustes de simulação gravados ao parar, 8.6): marca
   * o documento como alterado, mas não pode ser desfeita.
   */
  amend(recipe: Recipe<T>): T {
    const [next, patches] = produceWithPatches(this.state, recipe);
    if (patches.length) this.set(next as T);
    return this.state;
  }

  undo(): boolean {
    const e = this.undoStack.pop();
    if (!e) return false;
    this.redoStack.push(e);
    this.set(applyPatches(this.state as object, e.inverse) as T);
    return true;
  }

  redo(): boolean {
    const e = this.redoStack.pop();
    if (!e) return false;
    this.undoStack.push(e);
    this.set(applyPatches(this.state as object, e.patches) as T);
    return true;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  get undoLabel(): string | undefined {
    return this.undoStack.at(-1)?.label;
  }

  get redoLabel(): string | undefined {
    return this.redoStack.at(-1)?.label;
  }

  get depth(): { undo: number; redo: number } {
    return { undo: this.undoStack.length, redo: this.redoStack.length };
  }

  /** Substitui o documento e esvazia as pilhas (abrir arquivo). */
  reset(state: T): void {
    this.undoStack = [];
    this.redoStack = [];
    this.set(state);
    this.savedRevision = this.revision;
  }

  markSaved(): void {
    this.savedRevision = this.revision;
  }

  get isModified(): boolean {
    return this.revision !== this.savedRevision;
  }

  subscribe(listener: (state: T) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(next: T): void {
    this.state = next;
    this.revision++;
    for (const l of this.listeners) l(next);
  }
}
