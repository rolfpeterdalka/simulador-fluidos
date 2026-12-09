/**
 * Registro das saídas observadas (8.3, 9.3): as amostras do intervalo de
 * saída do núcleo, guardadas por coluna durante toda a simulação, para os
 * diagramas de estados e o arquivo de registro.
 *
 * Só guarda mudanças (9.3, RECOMENDADO): uma linha igual à última guardada
 * (dentro da tolerância numérica) fica pendente e só entra antes da
 * seguinte que mudar, então patamares e degraus continuam exatos.
 */

/** Curva de uma coluna: os pontos guardados e, se houver, o pendente no fim. */
export interface LogSeries {
  t: Float64Array;
  v: Float64Array;
  n: number;
  tail?: { t: number; v: number };
}

const START = 1024;

export class SampleLog {
  /** Colunas, sem o tempo: "componente.saída", como `AssemblyReport.columns`. */
  readonly columns: readonly string[];
  readonly #index: ReadonlyMap<string, number>;
  #t = new Float64Array(START);
  #v: Float64Array[];
  #n = 0;
  /** Maior valor absoluto visto por coluna: escala da tolerância. */
  readonly #scale: Float64Array;
  #pending: Float64Array | undefined;

  constructor(columns: readonly string[]) {
    this.columns = columns;
    this.#index = new Map(columns.map((c, i) => [c, i]));
    this.#v = columns.map(() => new Float64Array(START));
    this.#scale = new Float64Array(columns.length);
  }

  /** Linhas guardadas (sem a pendente). */
  get length(): number {
    return this.#n;
  }

  /** Instante da amostra mais recente, guardada ou pendente. */
  get time(): number {
    if (this.#pending) return this.#pending[0] ?? 0;
    return this.#n ? (this.#t[this.#n - 1] ?? 0) : 0;
  }

  has(column: string): boolean {
    return this.#index.has(column);
  }

  /** Redefinir e Retroceder (8.1): a simulação recomeça do zero, em vetores novos. */
  clear(): void {
    this.#t = new Float64Array(START);
    this.#v = this.columns.map(() => new Float64Array(START));
    this.#n = 0;
    this.#pending = undefined;
    this.#scale.fill(0);
  }

  /** Acrescenta `count` linhas de `width` valores (tempo e colunas). */
  append(data: Float64Array, count: number, width: number): void {
    const m = this.columns.length;
    if (width !== m + 1) throw new Error(`amostras com ${width} valores por linha; o registro espera ${m + 1}`);
    for (let r = 0; r < count; r++) {
      const row = data.subarray(r * width, (r + 1) * width);
      for (let j = 0; j < m; j++) this.#scale[j] = Math.max(this.#scale[j] ?? 0, Math.abs(row[j + 1] ?? 0));
      if (this.#n > 0 && !this.#differs(row)) {
        this.#pending = row.slice();
        continue;
      }
      if (this.#pending) this.#push(this.#pending);
      this.#pending = undefined;
      this.#push(row);
    }
  }

  #differs(row: Float64Array): boolean {
    const last = this.#n - 1;
    for (let j = 0; j < this.columns.length; j++) {
      const a = (this.#v[j] as Float64Array)[last] ?? 0;
      const b = row[j + 1] ?? 0;
      if (Number.isNaN(a) !== Number.isNaN(b)) return true;
      if (Math.abs(a - b) > 1e-9 * Math.max(Math.abs(a), Math.abs(b), 1e-3 * (this.#scale[j] ?? 0))) return true;
    }
    return false;
  }

  #push(row: Float64Array): void {
    if (this.#n === this.#t.length) {
      const grow = (a: Float64Array) => {
        const b = new Float64Array(a.length * 2);
        b.set(a);
        return b;
      };
      this.#t = grow(this.#t);
      this.#v = this.#v.map(grow);
    }
    this.#t[this.#n] = row[0] ?? 0;
    this.#v.forEach((col, j) => {
      col[this.#n] = row[j + 1] ?? 0;
    });
    this.#n++;
  }

  /** Curva de uma coluna; undefined se ela não foi observada. */
  series(column: string): LogSeries | undefined {
    const j = this.#index.get(column);
    if (j === undefined) return undefined;
    const v = this.#v[j] as Float64Array;
    const p = this.#pending;
    return { t: this.#t.subarray(0, this.#n), v: v.subarray(0, this.#n), n: this.#n, ...(p ? { tail: { t: p[0] ?? 0, v: p[j + 1] ?? 0 } } : {}) };
  }

  /** Valor da coluna no instante t, interpolado entre as amostras vizinhas. */
  valueAt(column: string, t: number): number | undefined {
    const s = this.series(column);
    if (!s || (!s.n && !s.tail)) return undefined;
    return valueAt(s, t);
  }
}

/** Valor da curva em t: interpolado; antes do início, o primeiro; depois do fim, o último. */
export function valueAt(s: LogSeries, t: number): number {
  const n = s.n;
  const lastT = s.tail?.t ?? s.t[n - 1] ?? 0;
  const lastV = s.tail?.v ?? s.v[n - 1] ?? 0;
  if (n === 0 || t >= lastT) return lastV;
  if (t <= (s.t[0] ?? 0)) return s.v[0] ?? 0;
  const i = firstAfter(s.t, n, t);
  if (i >= n) {
    // Entre o último guardado e o pendente: patamar.
    return s.v[n - 1] ?? 0;
  }
  const t0 = s.t[i - 1] ?? 0;
  const t1 = s.t[i] ?? 0;
  const v0 = s.v[i - 1] ?? 0;
  const v1 = s.v[i] ?? 0;
  return t1 > t0 ? v0 + ((v1 - v0) * (t - t0)) / (t1 - t0) : v1;
}

/** Primeiro índice com tempo maior que t (busca binária). */
export function firstAfter(times: Float64Array, n: number, t: number): number {
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((times[mid] ?? 0) <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
