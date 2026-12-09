/**
 * Símbolo preso ao cursor (Localizar símbolo, 4.3): a prévia segue o mouse
 * e o clique esquerdo insere; Esc ou o botão direito desistem.
 */
import type { InsertSource } from '../insert.ts';
import type { PointerInput, Tool, ToolHost } from './tool.ts';

export class PlaceTool implements Tool {
  readonly #host: ToolHost;
  readonly #src: InsertSource;

  constructor(host: ToolHost, src: InsertSource) {
    this.#host = host;
    this.#src = src;
    host.setCursor('copy');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    this.#host.setCursor('default');
    this.#host.done();
    this.#host.insertSource(this.#src, e.screen);
  }

  move(e: PointerInput): void {
    this.#host.previewInsert(this.#src, e.screen);
  }

  up(): void {}

  /** Mouse fora da página: a prévia some até ele voltar. */
  leave(): void {
    this.#host.previewInsert(undefined);
  }

  cancel(): boolean {
    this.#host.previewInsert(undefined);
    this.#host.setCursor('default');
    return true;
  }
}
