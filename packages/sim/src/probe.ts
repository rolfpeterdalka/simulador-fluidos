/**
 * Sonda rápida dos osciloscópios (9.4): as linhas mais recentes da sonda do
 * núcleo (tempo e a tensão de cada osciloscópio), num buffer circular, e a
 * busca do disparo na borda de subida ou de descida.
 */

export class ProbeRing {
  /** Colunas, sem o tempo: "componente.v", como `AssemblyReport.probeColumns`. */
  readonly columns: readonly string[];
  readonly capacity: number;
  readonly #index: ReadonlyMap<string, number>;
  readonly #t: Float64Array;
  readonly #v: Float64Array[];
  /** Posição da linha mais antiga. */
  #head = 0;
  #len = 0;

  constructor(columns: readonly string[], capacity = 200_000) {
    this.columns = columns;
    this.capacity = Math.max(2, capacity);
    this.#index = new Map(columns.map((c, i) => [c, i]));
    this.#t = new Float64Array(this.capacity);
    this.#v = columns.map(() => new Float64Array(this.capacity));
  }

  get length(): number {
    return this.#len;
  }

  /** Coluna pelo nome; undefined se não está na sonda. */
  column(name: string): number | undefined {
    return this.#index.get(name);
  }

  /** Redefinir e Retroceder (8.1). */
  clear(): void {
    this.#head = 0;
    this.#len = 0;
  }

  /** Acrescenta `count` linhas de `width` valores (tempo e colunas); as mais antigas saem. */
  append(data: Float64Array, count: number, width: number): void {
    const m = this.columns.length;
    if (width !== m + 1) throw new Error(`sonda com ${width} valores por linha; esperados ${m + 1}`);
    for (let r = 0; r < count; r++) {
      const at = (this.#head + this.#len) % this.capacity;
      const base = r * width;
      this.#t[at] = data[base] ?? 0;
      for (let j = 0; j < m; j++) (this.#v[j] as Float64Array)[at] = data[base + j + 1] ?? 0;
      if (this.#len < this.capacity) this.#len++;
      else this.#head = (this.#head + 1) % this.capacity;
    }
  }

  /** Tempo da linha i (0 = a mais antiga). */
  time(i: number): number {
    return this.#t[(this.#head + i) % this.capacity] ?? 0;
  }

  value(col: number, i: number): number {
    return (this.#v[col] as Float64Array)[(this.#head + i) % this.capacity] ?? 0;
  }

  /** Instante da linha mais recente; undefined vazio. */
  get newest(): number | undefined {
    return this.#len ? this.time(this.#len - 1) : undefined;
  }

  /** Primeira linha com tempo maior ou igual a t (busca binária). */
  lowerBound(t: number): number {
    let lo = 0;
    let hi = this.#len;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.time(mid) < t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /**
   * Disparo (9.4): o cruzamento mais recente do nível na coluna, na borda
   * pedida, que ainda tem `after` segundos de linhas depois dele; o instante
   * é interpolado entre as duas linhas vizinhas. Undefined se não houver.
   */
  trigger(col: number, level: number, rising: boolean, after: number): number | undefined {
    const newest = this.newest;
    if (newest === undefined || col < 0 || col >= this.columns.length) return undefined;
    const last = Math.min(this.#len - 1, this.lowerBound(newest - after + 1e-12 * Math.max(1, Math.abs(newest))) - 1);
    for (let i = last; i >= 1; i--) {
      const a = this.value(col, i - 1);
      const b = this.value(col, i);
      const hit = rising ? a < level && b >= level : a > level && b <= level;
      if (!hit) continue;
      const ta = this.time(i - 1);
      const tb = this.time(i);
      return b === a ? tb : ta + ((level - a) / (b - a)) * (tb - ta);
    }
    return undefined;
  }

  /** Média da coluna entre t0 e t1 (acoplamento CA, 9.4); undefined sem linhas no trecho. */
  mean(col: number, t0: number, t1: number): number | undefined {
    let sum = 0;
    let n = 0;
    for (let i = this.lowerBound(t0); i < this.#len; i++) {
      if (this.time(i) > t1) break;
      sum += this.value(col, i);
      n++;
    }
    return n ? sum / n : undefined;
  }
}
