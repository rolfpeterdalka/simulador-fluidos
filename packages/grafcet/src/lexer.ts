/**
 * Análise léxica das expressões do GRAFCET (12.3, 12.4). Regras de leitura
 * (Modelo proposto, D108):
 * - um nome é uma sequência de letras, dígitos, "_" e "." (`X12`, `G1.X2`,
 *   `1.3.v`, `1A1.v`); começando com dígito, só vira nome se tiver letra
 *   e não for um tempo;
 * - em posição de operando, "-" colado a um nome com letra faz parte da
 *   identificação do componente (`-S1`, `-1A1.v`); senão é o operador;
 * - tempo: número seguido de d, h, m, s ou ms, colado ou com espaço, em
 *   grupos combináveis (`2s500ms`, `3 s`);
 * - "[" logo depois de um nome de variável abre a unidade dela (`[m/s]`);
 *   nos demais lugares agrupa como parênteses;
 * - palavras reservadas e funções sem distinção de maiúsculas.
 */

export type TokenKind = 'num' | 'time' | 'name' | 'keyword' | 'unit' | 'op' | 'end';

export interface Token {
  kind: TokenKind;
  /** Texto do token; nas palavras reservadas e funções, em maiúsculas. */
  text: string;
  /** Valor dos números e dos tempos (s). */
  value?: number;
  /** Posição no texto: início e fim (exclusivo). */
  at: number;
  end: number;
}

/** Erro de sintaxe com o trecho do texto (para destacar em vermelho, 12.4). */
export class ExpressionError extends Error {
  readonly at: number;
  readonly end: number;
  constructor(message: string, at: number, end: number) {
    super(message);
    this.name = 'ExpressionError';
    this.at = at;
    this.end = end;
  }
}

export const KEYWORDS: ReadonlySet<string> = new Set(['NOT', 'RE', 'FE']);
/** Funções aritméticas (12.4) e o número de argumentos de cada uma. */
export const FUNCTIONS: Readonly<Record<string, number>> = { ABS: 1, SIGN: 1, MAX: 2, MIN: 2, SQRT: 1, EXP: 1, LOG: 1, SIN: 1, COS: 1 };

const TIME_UNITS: Readonly<Record<string, number>> = { d: 86400, h: 3600, m: 60, s: 1, ms: 1e-3 };
const TIME = /^(?:\d+(?:\.\d+)?(?:ms|d|h|m|s))+$/;
const TIME_PART = /(\d+(?:\.\d+)?)(ms|d|h|m|s)/g;
const NUMBER = /^\d+(?:\.\d+)?$/;
const IDENT = /[\p{L}\p{N}_.]/u;
const LETTER = /[\p{L}_]/u;

/** Valor em segundos de um tempo como `2s500ms`; indefinido se não for um tempo. */
export function timeValue(text: string): number | undefined {
  if (!TIME.test(text)) return undefined;
  let total = 0;
  for (const m of text.matchAll(TIME_PART)) total += Number(m[1]) * (TIME_UNITS[m[2] as string] as number);
  return total;
}

const OPERATORS = [':=', '<=', '>=', '<>', '!=', '+', '-', '*', '/', '^', '(', ')', '[', ']', ',', '=', '<', '>', '{', '}'];

export function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  /** O próximo token é um operando: início, depois de operador (menos ")" e "]"), palavra reservada ou vírgula. */
  const operand = () => {
    const last = out.at(-1);
    return !last || last.kind === 'keyword' || (last.kind === 'op' && last.text !== ')' && last.text !== ']');
  };
  const run = (from: number) => {
    let j = from;
    while (j < src.length && IDENT.test(src[j] as string)) j++;
    return j;
  };
  while (i < src.length) {
    const c = src[i] as string;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    const last = out.at(-1);
    if (c === '[' && last?.kind === 'name') {
      const close = src.indexOf(']', i);
      if (close < 0) throw new ExpressionError('falta "]" da unidade', i, src.length);
      const unit = src.slice(i + 1, close).trim();
      if (!unit) throw new ExpressionError('unidade vazia', i, close + 1);
      out.push({ kind: 'unit', text: unit, at: i, end: close + 1 });
      i = close + 1;
      continue;
    }
    // Identificação de componente com "-" (posição de operando, nome com letra).
    if (c === '-' && operand() && i + 1 < src.length && IDENT.test(src[i + 1] as string)) {
      const j = run(i + 1);
      const body = src.slice(i + 1, j);
      if (LETTER.test(body) && timeValue(body) === undefined) {
        out.push({ kind: 'name', text: src.slice(i, j).replace(/\.+$/, ''), at: i, end: j });
        i = j;
        continue;
      }
    }
    if (IDENT.test(c)) {
      const j = run(i);
      const text = src.slice(i, j);
      if (/^\d/.test(text)) {
        const time = timeValue(text);
        if (time !== undefined) {
          out.push({ kind: 'time', text, value: time, at: i, end: j });
          i = j;
          continue;
        }
        if (NUMBER.test(text)) {
          let end = j;
          let value = Number(text);
          // Expoente: 1.5e-3.
          const exp = /^[eE][+-]?\d+/.exec(src.slice(j));
          if (exp) {
            end = j + exp[0].length;
            value = Number(src.slice(i, end));
          }
          // Tempo com espaço: "3 s".
          const spaced = /^\s+(ms|d|h|m|s)(?![\p{L}\p{N}_.])/u.exec(src.slice(end));
          if (spaced && !exp) {
            const k = end + spaced[0].length;
            out.push({ kind: 'time', text: src.slice(i, k), value: value * (TIME_UNITS[spaced[1] as string] as number), at: i, end: k });
            i = k;
            continue;
          }
          out.push({ kind: 'num', text: src.slice(i, end), value, at: i, end });
          i = end;
          continue;
        }
        if (!LETTER.test(text)) throw new ExpressionError(`número inválido: ${text}`, i, j);
      }
      const upper = text.toUpperCase();
      if (KEYWORDS.has(upper) || upper in FUNCTIONS) out.push({ kind: 'keyword', text: upper, at: i, end: j });
      else out.push({ kind: 'name', text: text.replace(/\.+$/, ''), at: i, end: j });
      i = j;
      continue;
    }
    const op = OPERATORS.find((o) => src.startsWith(o, i));
    if (!op) throw new ExpressionError(`caractere inesperado: ${c}`, i, i + 1);
    out.push({ kind: 'op', text: op, at: i, end: i + op.length });
    i += op.length;
  }
  out.push({ kind: 'end', text: '', at: src.length, end: src.length });
  return out;
}
