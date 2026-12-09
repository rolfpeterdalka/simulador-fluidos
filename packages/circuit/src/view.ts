/**
 * O quadro da simulação visto da página (8.7): as variáveis de animação de
 * cada componente, esforço e fluxo de cada conector e o estado de cada linha
 * (com pressão, vácuo, vapor, corrente, nível alto). Os nós vêm das ligações
 * da descrição; a linha desenhada fica com o estado dos nós das duas pontas
 * (com modelo físico, os dois lados do tubo).
 *
 * Limiares (Modelo proposto, 8.7): pneumática com pressão acima de 0,05 bar
 * relativos e vácuo abaixo de −0,05 bar; hidráulica com pressão acima de
 * 0,5 bar e vapor a menos de 1 kPa da pressão de vapor; elétrica com
 * corrente acima de 1 mA; digital alto a partir de 0,5.
 *
 * O nó elétrico é ideal e não dá a corrente de cada trecho. Quando as
 * ligações do nó formam uma árvore (o caso comum, também com potenciais de
 * mesmo nome), a corrente de um trecho é a soma dos fluxos dos conectores de
 * um dos lados dele. Com laços, vale o nó: com corrente se algum conector
 * dele passa do limiar.
 */
import { type AssemblyReport, type FrameSlot, frameLayout } from '@sf/sim';
import type { Translation } from './translate.ts';

export type LineState = 'idle' | 'pressure' | 'vacuum' | 'vapour' | 'current' | 'high';

/** Pressão atmosférica padrão do núcleo (Pa). */
export const P_ATM = 1e5;
/** Pressão de vapor do óleo, relativa (Pa), a mesma do núcleo. */
export const P_VAPOUR_REL = -0.999e5;

export const THRESHOLDS = {
  pneumatic: 0.05e5,
  hydraulic: 0.5e5,
  vapourMargin: 1e3,
  current: 1e-3,
  signal: 0.5,
} as const;

const edgeKey = (a: string, b: string) => `${a}\u0000${b}`;

/** Índices no quadro dos conectores de um nó. */
interface Net {
  efforts: number[];
  flows: number[];
  signals: number[];
}

export interface PortValue {
  effort?: number;
  flow?: number;
  signal?: number;
}

export class FrameView {
  readonly #slots: Map<string, FrameSlot>;
  readonly #prefixes: readonly string[];
  readonly #net = new Map<string, Net>();
  /** Por ligação "a, b" de um nó em árvore: os fluxos do lado de b, sem a ligação. */
  readonly #side = new Map<string, number[]>();
  readonly #pAtm: number;
  #frame: Float64Array = new Float64Array(1);

  constructor(t: Pick<Translation, 'desc' | 'prefixes'>, report: AssemblyReport) {
    this.#slots = frameLayout(report);
    this.#prefixes = t.prefixes;
    this.#pAtm = t.desc.options?.atmosphericPressure ?? P_ATM;
    // Nós pelas ligações: cada ponta aponta para o mesmo objeto do nó.
    const parent = new Map<string, string>();
    const find = (a: string): string => {
      let r = a;
      while (parent.has(r) && parent.get(r) !== r) r = parent.get(r) as string;
      parent.set(a, r);
      return r;
    };
    for (const [a, b] of t.desc.connections ?? []) {
      if (!parent.has(a)) parent.set(a, a);
      if (!parent.has(b)) parent.set(b, b);
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    }
    const nets = new Map<string, Net>();
    for (const end of parent.keys()) {
      const root = find(end);
      let net = nets.get(root);
      if (!net) {
        net = { efforts: [], flows: [], signals: [] };
        nets.set(root, net);
      }
      this.#net.set(end, net);
      const at = end.lastIndexOf('.');
      const slot = at > 0 ? this.#slots.get(end.slice(0, at)) : undefined;
      const name = end.slice(at + 1);
      const e = slot?.efforts.get(name);
      const f = slot?.flows.get(name);
      const s = slot?.signals.get(name);
      if (e !== undefined) net.efforts.push(e);
      if (f !== undefined) net.flows.push(f);
      if (s !== undefined) net.signals.push(s);
    }
    this.#sides(t.desc.connections ?? [], find);
  }

  /** Lados de cada ligação dos nós sem laço (corrente por trecho). */
  #sides(connections: readonly (readonly [string, string])[], find: (end: string) => string): void {
    const vertices = new Map<string, number>();
    const edges = new Map<string, number>();
    const adjacent = new Map<string, { to: string; edge: number }[]>();
    for (const end of this.#net.keys()) vertices.set(find(end), (vertices.get(find(end)) ?? 0) + 1);
    connections.forEach(([a, b], i) => {
      edges.set(find(a), (edges.get(find(a)) ?? 0) + 1);
      for (const [from, to] of [[a, b], [b, a]] as const) {
        const list = adjacent.get(from) ?? [];
        list.push({ to, edge: i });
        adjacent.set(from, list);
      }
    });
    const flowOf = (end: string) => {
      const at = end.lastIndexOf('.');
      return at > 0 ? this.#slots.get(end.slice(0, at))?.flows.get(end.slice(at + 1)) : undefined;
    };
    connections.forEach(([a, b], i) => {
      const root = find(a);
      if (edges.get(root) !== (vertices.get(root) ?? 0) - 1) return;
      const flows: number[] = [];
      const seen = new Set([b]);
      const stack = [b];
      while (stack.length) {
        const v = stack.pop() as string;
        const f = flowOf(v);
        if (f !== undefined) flows.push(f);
        for (const n of adjacent.get(v) ?? []) {
          if (n.edge === i || seen.has(n.to)) continue;
          seen.add(n.to);
          stack.push(n.to);
        }
      }
      this.#side.set(edgeKey(a, b), flows);
    });
  }

  setFrame(frame: Float64Array): void {
    this.#frame = frame;
  }

  /** Pressão atmosférica da simulação (Pa), referência das pressões relativas. */
  get pAtm(): number {
    return this.#pAtm;
  }

  /** Tempo simulado do quadro. */
  get time(): number {
    return this.#frame[0] ?? 0;
  }

  #at = (i: number) => this.#frame[i] ?? 0;

  #id = (page: number, ident: string) => (this.#prefixes[page] ?? '') + ident;

  /** Saídas do componente `ident` da página `page`; undefined se ele não está na simulação. */
  values(page: number, ident: string): ((name: string) => number | undefined) | undefined {
    const slot = this.#slots.get(this.#id(page, ident));
    if (!slot) return undefined;
    return (name) => {
      const i = slot.outputs.get(name);
      return i === undefined ? undefined : this.#at(i);
    };
  }

  /** Esforço (absoluto), fluxo (positivo entrando) ou sinal de um conector. */
  port(page: number, ident: string, connector: string): PortValue | undefined {
    const slot = this.#slots.get(this.#id(page, ident));
    if (!slot) return undefined;
    const e = slot.efforts.get(connector);
    const f = slot.flows.get(connector);
    const s = slot.signals.get(connector);
    if (e === undefined && s === undefined) return undefined;
    return { ...(e !== undefined ? { effort: this.#at(e) } : {}), ...(f !== undefined ? { flow: this.#at(f) } : {}), ...(s !== undefined ? { signal: this.#at(s) } : {}) };
  }

  /** Esforço do nó de uma extremidade de ligação da página ("O5.A", "J3.1"); undefined fora das ligações. */
  node(page: number, end: string): number | undefined {
    const i = this.#net.get(this.#id(page, end))?.efforts[0];
    return i === undefined ? undefined : this.#at(i);
  }

  /**
   * Fluxo ao longo da linha, positivo de `con1` para `con2` (sentido do
   * fluxo, 8.7): com modelo físico (um dos `components`, a linha ou o fio com
   * falha), o que entra pela ponta A dele; ligação direta num nó em árvore, a
   * soma do que entra nos componentes do lado de `con2`. Indefinido com laço
   * no nó ou sem fluxo nas pontas.
   */
  lineFlow(page: number, con1: string, con2: string, components: readonly string[] = []): number | undefined {
    for (const c of components) {
      const f = this.port(page, c, 'A')?.flow;
      if (f !== undefined) return f;
    }
    const a = this.#id(page, con1);
    const b = this.#id(page, con2);
    const sum = (side: number[]) => side.reduce((s, i) => s + this.#at(i), 0);
    const forward = this.#side.get(edgeKey(a, b));
    if (forward?.length) return sum(forward);
    const back = this.#side.get(edgeKey(b, a));
    return back?.length ? -sum(back) : undefined;
  }

  /** Estado da linha entre `con1` e `con2` da página, pelo tipo dos conectores dela. */
  lineState(page: number, con1: string, con2: string, type: string | undefined): LineState {
    const nets = [this.#net.get(this.#id(page, con1)), this.#net.get(this.#id(page, con2))].filter((n): n is Net => n !== undefined);
    const efforts = nets.flatMap((n) => n.efforts.map(this.#at));
    const rel = efforts.map((p) => p - this.#pAtm);
    switch (type) {
      case 'pneumatic':
        if (rel.some((p) => p > THRESHOLDS.pneumatic)) return 'pressure';
        return rel.some((p) => p < -THRESHOLDS.pneumatic) ? 'vacuum' : 'idle';
      case 'hydraulic':
        if (rel.some((p) => p < P_VAPOUR_REL + THRESHOLDS.vapourMargin)) return 'vapour';
        return rel.some((p) => p > THRESHOLDS.hydraulic) ? 'pressure' : 'idle';
      case 'electric': {
        const a = this.#id(page, con1);
        const b = this.#id(page, con2);
        const side = this.#side.get(edgeKey(a, b)) ?? this.#side.get(edgeKey(b, a));
        if (side) return Math.abs(side.reduce((sum, i) => sum + this.#at(i), 0)) > THRESHOLDS.current ? 'current' : 'idle';
        return nets.some((n) => n.flows.some((i) => Math.abs(this.#at(i)) > THRESHOLDS.current)) ? 'current' : 'idle';
      }
      case 'digital':
        return nets.some((n) => n.signals.some((i) => this.#at(i) >= THRESHOLDS.signal)) ? 'high' : 'idle';
      default:
        return 'idle';
    }
  }
}
