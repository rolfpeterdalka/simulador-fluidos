/**
 * Registro de símbolos por classe. Cada família registra os seus em
 * `families/` (um arquivo por família); `standardSymbols()` reúne todos.
 */
import { Sym } from './draw.ts';
import { M, WIRED, type ConnectorType, type SymbolContext, type SymbolDef, type SymbolFactory } from './types.ts';

export class SymbolRegistry {
  readonly #factories = new Map<string, SymbolFactory>();

  register(classIds: string | readonly string[], factory: SymbolFactory): this {
    for (const id of typeof classIds === 'string' ? [classIds] : classIds) {
      if (this.#factories.has(id)) throw new Error(`símbolo repetido: ${id}`);
      this.#factories.set(id, factory);
    }
    return this;
  }

  has(classId: string): boolean {
    return this.#factories.has(classId);
  }

  classIds(): string[] {
    return [...this.#factories.keys()];
  }

  /** Símbolo da classe; `undefined` se ela não tem desenho registrado. */
  create(ctx: SymbolContext): SymbolDef | undefined {
    return this.#factories.get(ctx.classId)?.(ctx);
  }
}

/**
 * Símbolo provisório para classes sem desenho próprio (arquivos com classes
 * fora do núcleo): caixa com o nome curto e os conectores em volta, os que
 * recebem linha à esquerda e embaixo, os de rótulo em cima.
 */
export function genericSymbol(classId: string, connectors: readonly { name: string; type: ConnectorType }[]): SymbolDef {
  const wired = connectors.filter((c) => WIRED.has(c.type));
  const labels = connectors.filter((c) => !WIRED.has(c.type));
  const half = Math.ceil(wired.length / 2);
  const w = Math.max(6, half + 2, labels.length + 2) * M;
  const h = Math.max(4, wired.length - half + 2) * M;
  const s = new Sym(w + 2 * M, h + 2 * M);
  s.rect(M, M, w, h, { dash: 'dash' });
  s.text(M + w / 2, M + h / 2, classId.split('.').pop() ?? classId, 5);
  wired.forEach((c, i) => {
    if (i < half) {
      s.line((i + 2) * M, M + h, (i + 2) * M, 2 * M + h).pin(c.name, c.type, (i + 2) * M, 2 * M + h, 's', c.name);
      s.text((i + 2) * M + 1, 1.5 * M + h, c.name, 4, { align: 'left' });
    } else {
      const y = (i - half + 2) * M;
      s.line(0, y, M, y).pin(c.name, c.type, 0, y, 'w', c.name);
      s.text(M + 1, y, c.name, 4, { align: 'left' });
    }
  });
  labels.forEach((c, i) => s.label(c.name, c.type, (i + 2) * M, M));
  return s.done();
}
