/**
 * Expressões do GRAFCET (12.4) em árvore. Precedência, da menor para a maior:
 * comparação (`= <> != < > <= >=`, sem encadear); `+` e `-`; `*` e `/`;
 * `^` (à direita); `NOT`, `RE`, `FE` e o menos unário, que pegam só o termo
 * seguinte (termo composto entre parênteses). Colchetes agrupam como
 * parênteses (a comparação entre colchetes de 12.4). Retardo: tempo seguido
 * de "/", o termo e, opcionalmente, "/" e o tempo da queda (`2s/X2`,
 * `3s/X1/1s`); um tempo fora de retardo vale o número de segundos.
 */
import { ExpressionError, FUNCTIONS, type Token, tokenize } from './lexer.ts';

export type CompareOp = '=' | '<>' | '<' | '>' | '<=' | '>=';
export type BinaryOp = '+' | '-' | '*' | '/' | '^';

/** Referência resolvida de uma variável (12.3), depois da compilação do GRAFCET. */
export type Ref =
  /** Etapa (índice em `Chart.steps`). */
  | { t: 'step'; i: number }
  /** Macroetapa: alguma etapa da expansão ativa. */
  | { t: 'macro'; i: number }
  /** GRAFCET parcial: alguma etapa dele ativa. */
  | { t: 'partial'; i: number }
  /** Variável de ação interna. */
  | { t: 'var'; i: number }
  /** Variável externa (componente, entrada do CLP): valor = a · SI + b. */
  | { t: 'ext'; i: number; a: number; b: number };

export type Expr =
  | { k: 'num'; v: number }
  | { k: 'name'; name: string; unit?: string; at: number; end: number; ref?: Ref }
  | { k: 'not' | 'neg'; a: Expr }
  /** Borda de subida ou descida; `s`: posição do estado (compilação). */
  | { k: 're' | 'fe'; a: Expr; s?: number }
  /** Retardo t1/termo/t2 (s). */
  | { k: 'delay'; t1: number; t2: number; a: Expr; s?: number }
  | { k: 'bin'; op: BinaryOp; a: Expr; b: Expr; bool?: boolean }
  | { k: 'cmp'; op: CompareOp; a: Expr; b: Expr }
  | { k: 'call'; fn: string; args: Expr[] };

class Parser {
  readonly #t: Token[];
  #i = 0;
  constructor(tokens: Token[]) {
    this.#t = tokens;
  }

  get peek(): Token {
    return this.#t[this.#i] as Token;
  }

  next(): Token {
    return this.#t[this.#i++] as Token;
  }

  isOp(text: string, offset = 0): boolean {
    const t = this.#t[this.#i + offset];
    return t?.kind === 'op' && t.text === text;
  }

  expect(text: string): Token {
    const t = this.next();
    if (t.kind !== 'op' || t.text !== text) throw new ExpressionError(t.kind === 'end' ? `falta "${text}"` : `esperado "${text}"`, t.at, Math.max(t.end, t.at + 1));
    return t;
  }

  expression(): Expr {
    const a = this.sum();
    const t = this.peek;
    if (t.kind === 'op' && ['=', '<>', '!=', '<', '>', '<=', '>='].includes(t.text)) {
      this.next();
      const b = this.sum();
      const op = (t.text === '!=' ? '<>' : t.text) as CompareOp;
      const after = this.peek;
      if (after.kind === 'op' && ['=', '<>', '!=', '<', '>', '<=', '>='].includes(after.text)) throw new ExpressionError('comparações encadeadas: use colchetes', after.at, after.end);
      return { k: 'cmp', op, a, b };
    }
    return a;
  }

  sum(): Expr {
    let a = this.product();
    while (this.isOp('+') || this.isOp('-')) {
      const op = this.next().text as BinaryOp;
      a = { k: 'bin', op, a, b: this.product() };
    }
    return a;
  }

  product(): Expr {
    let a = this.unary();
    while (this.isOp('*') || this.isOp('/')) {
      const op = this.next().text as BinaryOp;
      a = { k: 'bin', op, a, b: this.unary() };
    }
    return a;
  }

  unary(): Expr {
    const t = this.peek;
    if (t.kind === 'keyword' && (t.text === 'NOT' || t.text === 'RE' || t.text === 'FE')) {
      this.next();
      const a = this.unary();
      return t.text === 'NOT' ? { k: 'not', a } : { k: t.text === 'RE' ? 're' : 'fe', a };
    }
    if (this.isOp('-')) {
      this.next();
      return { k: 'neg', a: this.unary() };
    }
    return this.power();
  }

  power(): Expr {
    const a = this.primary();
    if (this.isOp('^')) {
      this.next();
      return { k: 'bin', op: '^', a, b: this.unary() };
    }
    return a;
  }

  primary(): Expr {
    const t = this.next();
    switch (t.kind) {
      case 'num':
        return { k: 'num', v: t.value as number };
      case 'time': {
        if (!this.isOp('/')) return { k: 'num', v: t.value as number };
        this.next();
        const a = this.unary();
        let t2 = 0;
        if (this.isOp('/') && this.#t[this.#i + 1]?.kind === 'time') {
          this.next();
          t2 = this.next().value as number;
        }
        return { k: 'delay', t1: t.value as number, t2, a };
      }
      case 'name': {
        const unit = this.peek.kind === 'unit' ? this.next() : undefined;
        return { k: 'name', name: t.text, ...(unit ? { unit: unit.text } : {}), at: t.at, end: unit?.end ?? t.end };
      }
      case 'keyword': {
        const n = FUNCTIONS[t.text];
        if (n === undefined) throw new ExpressionError(`${t.text} precisa de um termo`, t.at, t.end);
        this.expect('(');
        const args = [this.expression()];
        while (this.isOp(',')) {
          this.next();
          args.push(this.expression());
        }
        const close = this.expect(')');
        if (args.length !== n) throw new ExpressionError(`${t.text.toLowerCase()} espera ${n} argumento${n > 1 ? 's' : ''}`, t.at, close.end);
        return { k: 'call', fn: t.text, args };
      }
      case 'op':
        if (t.text === '(' || t.text === '[') {
          const e = this.expression();
          this.expect(t.text === '(' ? ')' : ']');
          return e;
        }
        throw new ExpressionError(`operador fora de lugar: ${t.text}`, t.at, t.end);
      case 'unit':
        throw new ExpressionError('unidade fora de lugar', t.at, t.end);
      default:
        throw new ExpressionError('expressão incompleta', t.at, Math.max(t.end, t.at + 1));
    }
  }
}

/** Lê uma expressão inteira; erro de sintaxe com o trecho (`ExpressionError`). */
export function parseExpression(src: string): Expr {
  const p = new Parser(tokenize(src));
  if (p.peek.kind === 'end') throw new ExpressionError('expressão vazia', 0, src.length);
  const e = p.expression();
  const rest = p.peek;
  if (rest.kind !== 'end') throw new ExpressionError(`sobra no fim: ${src.slice(rest.at).trim()}`, rest.at, src.length);
  return e;
}

/** Nomes de variável citados, na ordem (sem repetir). */
export function namesOf(e: Expr, out: Extract<Expr, { k: 'name' }>[] = []): Extract<Expr, { k: 'name' }>[] {
  switch (e.k) {
    case 'name':
      out.push(e);
      break;
    case 'not':
    case 'neg':
    case 're':
    case 'fe':
    case 'delay':
      namesOf(e.a, out);
      break;
    case 'bin':
    case 'cmp':
      namesOf(e.a, out);
      namesOf(e.b, out);
      break;
    case 'call':
      for (const a of e.args) namesOf(a, out);
      break;
    case 'num':
      break;
  }
  return out;
}

/** A expressão tem borda ou retardo (estado entre avaliações). */
export function hasState(e: Expr): boolean {
  switch (e.k) {
    case 're':
    case 'fe':
    case 'delay':
      return true;
    case 'not':
    case 'neg':
      return hasState(e.a);
    case 'bin':
    case 'cmp':
      return hasState(e.a) || hasState(e.b);
    case 'call':
      return e.args.some(hasState);
    default:
      return false;
  }
}

/** Texto da expressão em forma normalizada (para mostrar e comparar). */
export function formatExpression(e: Expr): string {
  const wrap = (x: Expr) => (x.k === 'bin' ? `(${formatExpression(x)})` : formatExpression(x));
  switch (e.k) {
    case 'num':
      return String(e.v);
    case 'name':
      return e.unit ? `${e.name} [${e.unit}]` : e.name;
    case 'not':
      return `NOT ${wrap(e.a)}`;
    case 'neg':
      return `-${wrap(e.a)}`;
    case 're':
    case 'fe':
      return `${e.k.toUpperCase()} ${wrap(e.a)}`;
    case 'delay':
      return `${e.t1}s/${wrap(e.a)}${e.t2 ? `/${e.t2}s` : ''}`;
    case 'bin':
      return `${wrap(e.a)} ${e.op} ${wrap(e.b)}`;
    case 'cmp':
      return `[${formatExpression(e.a)} ${e.op} ${formatExpression(e.b)}]`;
    case 'call':
      return `${e.fn.toLowerCase()}(${e.args.map(formatExpression).join(', ')})`;
  }
}
