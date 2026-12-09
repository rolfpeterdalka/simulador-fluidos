/**
 * Busca da biblioteca (4.3): termos separados por vírgula ou espaço, sem
 * diferenciar maiúsculas nem acentos, em qualquer ordem; todos os termos têm
 * de aparecer. Na busca aproximada, um termo também casa com uma palavra a
 * poucas edições de distância (1 até 7 letras, 2 a partir de 8).
 */

export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export function terms(query: string): string[] {
  return normalize(query)
    .split(/[\s,]+/)
    .filter((t) => t.length > 0);
}

/** Distância de edição (Levenshtein) com limite: devolve limite + 1 se passar dele. */
export function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      best = Math.min(best, v);
    }
    if (best > limit) return limit + 1;
    prev = cur;
  }
  return prev[b.length];
}

function termMatches(term: string, text: string, words: string[], fuzzy: boolean): boolean {
  if (text.includes(term)) return true;
  if (!fuzzy || term.length < 3) return false;
  const limit = term.length >= 8 ? 2 : 1;
  // Compara com cada palavra e com o início dela do tamanho do termo (termo parcial com erro).
  return words.some((w) => editDistance(term, w, limit) <= limit || (w.length > term.length && editDistance(term, w.slice(0, term.length), limit) <= limit));
}

/** Diz se o texto (título, identificação...) satisfaz a busca. */
export function matches(query: string, text: string, fuzzy = false): boolean {
  const ts = terms(query);
  if (ts.length === 0) return true;
  const norm = normalize(text);
  const words = norm.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return ts.every((t) => termMatches(t, norm, words, fuzzy));
}
