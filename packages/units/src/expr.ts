/**
 * Avaliador aritmético mínimo para os fatores de catalog/units.json.
 * Aceita números, `pi`, + - * /, parênteses e sinal unário. Não usa eval.
 */
export function evalFactor(input: number | string): number {
  if (typeof input === 'number') return input;
  const tokens = input.match(/\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|pi|[-+*/()]/gi);
  if (!tokens || tokens.join('') !== input.replace(/\s+/g, '')) {
    throw new Error(`fator inválido: "${input}"`);
  }
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  const primary = (): number => {
    const t = next();
    if (t === undefined) throw new Error(`fator incompleto: "${input}"`);
    if (t === '(') {
      const v = sum();
      if (next() !== ')') throw new Error(`parêntese sem par em "${input}"`);
      return v;
    }
    if (t === '-') return -primary();
    if (t === '+') return primary();
    if (t.toLowerCase() === 'pi') return Math.PI;
    const v = Number(t);
    if (!Number.isFinite(v)) throw new Error(`número inválido "${t}" em "${input}"`);
    return v;
  };
  const product = (): number => {
    let v = primary();
    while (peek() === '*' || peek() === '/') {
      const op = next();
      const r = primary();
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const r = product();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };

  const value = sum();
  if (pos !== tokens.length) throw new Error(`sobra no fator "${input}"`);
  return value;
}
