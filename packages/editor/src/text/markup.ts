/**
 * Marcação de texto (5.11): índice com `_{...}` e expoente com `^{...}`
 * (`R_{1}`, `x^{16}`, `H_{2}O`). Cada linha vira uma sequência de trechos
 * com a posição vertical: 0 normal, −1 índice, 1 expoente.
 */
export interface Run {
  text: string;
  shift: -1 | 0 | 1;
}

/** Tamanho relativo de índices e expoentes. */
export const SCRIPT_SCALE = 0.7;

export function parseMarkup(line: string): Run[] {
  const runs: Run[] = [];
  let plain = '';
  const flush = () => {
    if (plain) runs.push({ text: plain, shift: 0 });
    plain = '';
  };
  for (let i = 0; i < line.length; i++) {
    const c = line[i] as string;
    if ((c === '_' || c === '^') && line[i + 1] === '{') {
      const close = line.indexOf('}', i + 2);
      if (close > i + 1) {
        flush();
        const text = line.slice(i + 2, close);
        if (text) runs.push({ text, shift: c === '_' ? -1 : 1 });
        i = close;
        continue;
      }
    }
    plain += c;
  }
  flush();
  return runs;
}

/** Largura de um texto de altura 1 na fonte dada. */
export type TextMeasure = (text: string, font: string) => number;

/** Largura de uma linha em unidades. */
export function runsWidth(runs: readonly Run[], height: number, font: string, measure: TextMeasure): number {
  return runs.reduce((w, r) => w + measure(r.text, font) * height * (r.shift ? SCRIPT_SCALE : 1), 0);
}

/** Medida aproximada sem Canvas (largura média de 0,6 da altura por caractere). */
export const roughMeasure: TextMeasure = (text) => 0.6 * text.length;

/** Medida com um contexto de Canvas, guardada por fonte e texto. */
export function canvasMeasure(g: { font: string; measureText(text: string): { width: number } }): TextMeasure {
  const cache = new Map<string, number>();
  return (text, font) => {
    const key = `${font}|${text}`;
    let w = cache.get(key);
    if (w === undefined) {
      g.font = `100px ${font}`;
      w = g.measureText(text).width / 100;
      if (cache.size > 5000) cache.clear();
      cache.set(key, w);
    }
    return w;
  };
}
