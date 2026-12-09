/**
 * Motor de evolução do GRAFCET (12.5). Cada avaliação é um instante:
 * 1. lê as variáveis externas;
 * 2. repete até estabilizar (evolução fugaz, regra 4): avalia todas as
 *    expressões uma vez, executa as ações em evento das etapas ativas,
 *    dispara juntas as transições habilitadas com condição verdadeira
 *    (regras 1, 2, 5), cada uma no máximo uma vez por instante (um laço
 *    é percorrido no máximo uma vez), desativa as anteriores e ativa as
 *    seguintes (ativada e desativada fica ativa, regra 3), propaga as
 *    envolventes (regra 10), executa as alocações (na desativação, no
 *    disparo e na ativação, nessa ordem; regra 7) e aplica as ordens de
 *    forçamento (regra 9);
 * 3. com a situação estável, as atribuições contínuas (regras 6 e 8): as
 *    das etapas instáveis não aparecem;
 * 4. monitoramento (12.8) e as escritas externas que mudaram.
 *
 * Bordas: comparam com a avaliação anterior (iteração anterior do mesmo
 * instante ou o instante anterior); na primeira avaliação não há borda.
 * Retardos medem o tempo do instante, não o relógio de parede (12.6).
 */
import { type Action, ActionType, type Chart, type ForcingOrder } from './compile.ts';
import type { Expr, Ref } from './parser.ts';

const EPS = 1e-9;
const truth = (v: number): boolean => v !== 0 && !Number.isNaN(v);
const equal = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** Estado de uma ação para a animação. */
export const ActionState = { Inactive: 0, Waiting: 1, Active: 2 } as const;
/** Monitoramento de uma ação (12.8). */
export const MonitorState = { Ok: 0, False: 1, Failed: 2 } as const;

export interface Evaluation {
  /** Escritas nas variáveis externas (índice em `chart.externals`, valor SI), só as que mudaram. */
  writes: [number, number][];
  /** A situação ou alguma variável de ação mudou. */
  changed: boolean;
  /** Ações que acabaram de falhar no monitoramento. */
  failed: number[];
}

/** Estado para a interface, na ordem de `chart` (8.7). */
export interface GrafcetFrame {
  steps: number[];
  /** bit 0: condição verdadeira; bit 1: habilitada. */
  transitions: number[];
  /** Estado (bits 0–1) e monitoramento (bits 2–3) de cada ação. */
  actions: number[];
  /** Valor da variável de cada ação (NaN no forçamento). */
  values: number[];
  /** Rótulo da envolvente ativa de cada parcial (12.5, regra 10), ou vazio. */
  enclosing: string[];
}

interface Delay {
  t1: number;
  t2: number;
  inp: boolean;
  at: number;
  out: boolean;
}

export class Engine {
  readonly chart: Chart;
  readonly active: Uint8Array;
  readonly values: Float64Array;
  readonly condition: Uint8Array;
  readonly enabled: Uint8Array;
  readonly actionState: Uint8Array;
  readonly monitor: Uint8Array;
  #t = 0;
  #ext: Float64Array;
  #edges: Int8Array;
  #delays: Delay[] = [];
  #lastFired: Float64Array;
  #frozen = new Set<number>();
  #stored: Float64Array;
  #allocated: Uint8Array;
  #actCond: Uint8Array;
  #monCond: Uint8Array;
  #falseSince: Float64Array;
  #written: Float64Array;
  #failed: number[] = [];
  readonly #byType: Map<number, Action[]>;
  readonly #index = new Map<Action, number>();

  constructor(chart: Chart) {
    this.chart = chart;
    const { steps, transitions, actions, variables, externals } = chart;
    this.active = new Uint8Array(steps.length);
    this.values = new Float64Array(variables.length);
    this.condition = new Uint8Array(transitions.length);
    this.enabled = new Uint8Array(transitions.length);
    this.actionState = new Uint8Array(actions.length);
    this.monitor = new Uint8Array(actions.length);
    this.#ext = new Float64Array(externals.length);
    this.#edges = new Int8Array(chart.slots);
    this.#lastFired = new Float64Array(transitions.length);
    this.#stored = new Float64Array(variables.length);
    this.#allocated = new Uint8Array(variables.length);
    this.#actCond = new Uint8Array(actions.length);
    this.#monCond = new Uint8Array(actions.length);
    this.#falseSince = new Float64Array(actions.length);
    this.#written = new Float64Array(externals.length);
    this.#byType = new Map();
    actions.forEach((a, i) => {
      this.#index.set(a, i);
      this.#byType.set(a.type, [...(this.#byType.get(a.type) ?? []), a]);
    });
    const slots: Delay[] = [];
    const walk = (e: Expr | undefined): void => {
      if (!e) return;
      switch (e.k) {
        case 'delay':
          slots[e.s as number] = { t1: e.t1, t2: e.t2, inp: false, at: Number.NEGATIVE_INFINITY, out: false };
          walk(e.a);
          break;
        case 'not':
        case 'neg':
        case 're':
        case 'fe':
          walk(e.a);
          break;
        case 'bin':
        case 'cmp':
          walk(e.a);
          walk(e.b);
          break;
        case 'call':
          e.args.forEach(walk);
          break;
        default:
          break;
      }
    };
    for (const t of transitions) walk(t.cond);
    for (const a of actions) {
      walk(a.cond);
      walk(a.monitor);
    }
    this.#delays = slots;
    this.#reset();
  }

  #reset(): void {
    this.active.fill(0);
    this.values.fill(0);
    this.condition.fill(0);
    this.enabled.fill(0);
    this.actionState.fill(0);
    this.monitor.fill(0);
    this.#ext.fill(Number.NaN);
    this.#edges.fill(-1);
    this.#lastFired.fill(Number.NaN);
    this.#frozen.clear();
    this.#stored.fill(0);
    this.#allocated.fill(0);
    this.#actCond.fill(0);
    this.#monCond.fill(1);
    this.#falseSince.fill(Number.NaN);
    this.#written.fill(Number.NaN);
    for (const d of this.#delays) if (d) Object.assign(d, { inp: false, at: Number.NEGATIVE_INFINITY, out: false });
  }

  /** Partida (regra 11): etapas iniciais, ações, forçamentos e a evolução fugaz inicial. */
  start(t: number, read: (ext: number) => number): Evaluation {
    this.#reset();
    this.#t = t;
    this.#readAll(read);
    const before = this.#signature();
    const initial = this.chart.steps.flatMap((s, i) => (s.initial ? [i] : []));
    const r = this.#change(initial, []);
    this.#store(r.deactivated, [], r.activated);
    this.#applyForcing();
    return this.#finish(before);
  }

  /** Um instante (12.6): no tempo `t`, com as variáveis externas lidas por `read` (SI). */
  evaluate(t: number, read: (ext: number) => number): Evaluation {
    this.#t = t;
    this.#readAll(read);
    return this.#finish(this.#signature());
  }

  /** Próximo instante em que um retardo ou uma tolerância vence (s); infinito sem nenhum. */
  nextTime(): number {
    let next = Number.POSITIVE_INFINITY;
    for (const d of this.#delays) {
      if (!d) continue;
      if (d.inp && !d.out) next = Math.min(next, d.at + d.t1);
      else if (!d.inp && d.out) next = Math.min(next, d.at + d.t2);
    }
    this.chart.actions.forEach((a, i) => {
      if (a.monitor && this.monitor[i] === MonitorState.False) next = Math.min(next, (this.#falseSince[i] as number) + a.tolerance);
    });
    return next;
  }

  /** Valor da variável de cada ação; o forçamento não tem. */
  actionValue(i: number): number {
    const a = this.chart.actions[i];
    return a && a.target >= 0 ? (this.values[a.target] as number) : Number.NaN;
  }

  frame(): GrafcetFrame {
    const { chart } = this;
    const enclosing = chart.partials.map(() => '');
    chart.steps.forEach((s, i) => {
      if (!this.active[i]) return;
      for (const p of s.encloses) if (!enclosing[p]) enclosing[p] = s.label;
    });
    return {
      steps: Array.from(this.active),
      transitions: chart.transitions.map((_, i) => (this.condition[i] as number) | ((this.enabled[i] as number) << 1)),
      actions: chart.actions.map((_, i) => (this.actionState[i] as number) | ((this.monitor[i] as number) << 2)),
      values: chart.actions.map((_, i) => this.actionValue(i)),
      enclosing,
    };
  }

  #readAll(read: (ext: number) => number): void {
    this.chart.externals.forEach((e, i) => {
      if (e.readable) this.#ext[i] = read(i);
    });
  }

  #signature(): string {
    return `${this.active.join('')}|${this.values.join(',')}`;
  }

  #finish(before: string): Evaluation {
    this.#failed = [];
    this.#settle();
    this.#continuous();
    this.#monitorUpdate();
    return { writes: this.#writes(), changed: this.#signature() !== before, failed: this.#failed };
  }

  #settle(): void {
    const { transitions, steps } = this.chart;
    const t = this.#t;
    for (let n = 0; n <= transitions.length + 1; n++) {
      this.#evaluateAll();
      for (const a of this.#byType.get(ActionType.OnEvent) ?? []) {
        if (a.step >= 0 && this.active[a.step] && this.#actCond[this.#index.get(a) as number]) this.#exec(a, false);
      }
      const fire: number[] = [];
      transitions.forEach((tr, i) => {
        const on = tr.before.length > 0 && tr.before.every((s) => this.active[s] === 1);
        this.enabled[i] = on ? 1 : 0;
        const frozen = this.#frozen.has(tr.partial) || (tr.partial < 0 && tr.before.some((s) => this.#frozen.has(steps[s]?.partial ?? -1)));
        if (on && this.condition[i] && this.#lastFired[i] !== t && !frozen) fire.push(i);
      });
      if (!fire.length) return;
      const off = new Set<number>();
      const on = new Set<number>();
      for (const i of fire) {
        const tr = transitions[i] as (typeof transitions)[number];
        for (const s of tr.before) off.add(s);
        for (const s of tr.after) on.add(s);
        this.#lastFired[i] = t;
      }
      const r = this.#change([...on], [...off].filter((s) => !on.has(s)));
      this.#store(r.deactivated, fire, r.activated);
      this.#applyForcing();
    }
  }

  /** Avalia cada expressão com estado uma vez: condições das transições, das ações e do monitoramento. */
  #evaluateAll(): void {
    const { transitions, actions } = this.chart;
    transitions.forEach((tr, i) => {
      this.condition[i] = truth(this.#eval(tr.cond)) ? 1 : 0;
    });
    actions.forEach((a, i) => {
      if (a.cond && (a.type === ActionType.Assignation || a.type === ActionType.ConditionalAssignation || a.type === ActionType.OnEvent || a.type === ActionType.ForcingControl)) {
        this.#actCond[i] = truth(this.#eval(a.cond)) ? 1 : 0;
      }
      if (a.monitor) this.#monCond[i] = truth(this.#eval(a.monitor)) ? 1 : 0;
    });
  }

  /** Ativa e desativa etapas (desativação primeiro), com as envolventes (regra 10). */
  #change(on: readonly number[], off: readonly number[]): { activated: number[]; deactivated: number[] } {
    const { steps, partials } = this.chart;
    const activated: number[] = [];
    const deactivated: number[] = [];
    const offQ = [...off];
    while (offQ.length) {
      const s = offQ.pop() as number;
      if (!this.active[s]) continue;
      this.active[s] = 0;
      deactivated.push(s);
      for (const p of steps[s]?.encloses ?? []) for (const x of partials[p]?.steps ?? []) if (this.active[x]) offQ.push(x);
    }
    const onQ = [...on];
    while (onQ.length) {
      const s = onQ.pop() as number;
      if (this.active[s]) continue;
      this.active[s] = 1;
      activated.push(s);
      for (const p of steps[s]?.encloses ?? []) onQ.push(...(partials[p]?.activation ?? []));
    }
    return { activated, deactivated };
  }

  /** Alocações (regra 7): na desativação, no disparo e na ativação, nessa ordem. */
  #store(deactivated: readonly number[], fired: readonly number[], activated: readonly number[]): void {
    const d = new Set(deactivated);
    const f = new Set(fired);
    const a = new Set(activated);
    for (const x of this.#byType.get(ActionType.OnDeactivation) ?? []) if (d.has(x.step)) this.#exec(x, true);
    for (const x of this.#byType.get(ActionType.AtClearing) ?? []) if (f.has(x.transition)) this.#exec(x, true);
    for (const x of this.#byType.get(ActionType.OnActivation) ?? []) if (a.has(x.step)) this.#exec(x, true);
  }

  #exec(a: Action, checkCondition: boolean): void {
    if (checkCondition && a.cond && !truth(this.#eval(a.cond))) return;
    if (a.target < 0) return;
    const v = a.alloc ? this.#eval(a.alloc) : 1;
    this.#stored[a.target] = v;
    this.values[a.target] = v;
    this.#allocated[a.target] = 1;
  }

  /** Ordens de forçamento das etapas ativas (regra 9); um parcial forçado não evolui. */
  #applyForcing(): void {
    const { partials } = this.chart;
    const forcing = this.#byType.get(ActionType.ForcingControl) ?? [];
    if (!forcing.length) return;
    for (let n = 0; n <= partials.length; n++) {
      const orders = new Map<number, ForcingOrder>();
      for (const a of forcing) {
        const i = this.#index.get(a) as number;
        if (a.forcing && a.step >= 0 && this.active[a.step] && (!a.cond || this.#actCond[i])) orders.set(a.forcing.partial, a.forcing.order);
      }
      this.#frozen = new Set(orders.keys());
      let changed = false;
      for (const [p, order] of orders) {
        if (order.kind === 'freeze') continue;
        const partial = partials[p];
        if (!partial) continue;
        const want = new Set(order.kind === 'init' ? partial.initial : order.kind === 'steps' ? order.steps : []);
        const on = partial.steps.filter((s) => want.has(s) && !this.active[s]);
        const off = partial.steps.filter((s) => !want.has(s) && this.active[s]);
        if (!on.length && !off.length) continue;
        changed = true;
        const r = this.#change(on, off);
        this.#store(r.deactivated, [], r.activated);
      }
      if (!changed) break;
    }
  }

  /** Situação estável: estado das ações e atribuições contínuas (regras 6 e 8). */
  #continuous(): void {
    const { actions, variables } = this.chart;
    const on = new Uint8Array(variables.length);
    actions.forEach((a, i) => {
      const stepOn = a.step >= 0 && this.active[a.step] === 1;
      let state: number = ActionState.Inactive;
      if (a.type === ActionType.AtClearing) state = ActionState.Inactive;
      else if (stepOn) state = (a.type === ActionType.ConditionalAssignation || (a.type === ActionType.Assignation && a.cond)) && !this.#actCond[i] ? ActionState.Waiting : ActionState.Active;
      this.actionState[i] = state;
      if ((a.type === ActionType.Assignation || a.type === ActionType.ConditionalAssignation) && state === ActionState.Active && a.target >= 0) on[a.target] = 1;
    });
    variables.forEach((v, i) => {
      if (!v.continuous) return;
      this.values[i] = on[i] ? 1 : v.stored ? (this.#stored[i] as number) : 0;
    });
  }

  /** Monitoramento (12.8): condição falsa com a ação ativa; falha além da tolerância. */
  #monitorUpdate(): void {
    const t = this.#t;
    this.chart.actions.forEach((a, i) => {
      if (!a.monitor || this.actionState[i] !== ActionState.Active || this.#monCond[i]) {
        this.monitor[i] = MonitorState.Ok;
        this.#falseSince[i] = Number.NaN;
        return;
      }
      if (Number.isNaN(this.#falseSince[i])) this.#falseSince[i] = t;
      if (t - (this.#falseSince[i] as number) >= a.tolerance - EPS) {
        if (this.monitor[i] !== MonitorState.Failed) this.#failed.push(i);
        this.monitor[i] = MonitorState.Failed;
      } else this.monitor[i] = MonitorState.False;
    });
  }

  #writes(): [number, number][] {
    const out: [number, number][] = [];
    this.chart.variables.forEach((v, i) => {
      if (v.ext < 0 || (!v.continuous && !this.#allocated[i])) return;
      const value = this.values[i] as number;
      if (this.#written[v.ext] === value) return;
      this.#written[v.ext] = value;
      out.push([v.ext, value]);
    });
    return out;
  }

  #ref(r: Ref): number {
    switch (r.t) {
      case 'step':
        return this.active[r.i] as number;
      case 'macro':
        return (this.chart.macros[r.i]?.steps ?? []).some((s) => this.active[s]) ? 1 : 0;
      case 'partial':
        return (this.chart.partials[r.i]?.steps ?? []).some((s) => this.active[s]) ? 1 : 0;
      case 'var':
        return this.values[r.i] as number;
      case 'ext':
        return r.a * (this.#ext[r.i] as number) + r.b;
    }
  }

  #eval(e: Expr): number {
    switch (e.k) {
      case 'num':
        return e.v;
      case 'name':
        return e.ref ? this.#ref(e.ref) : Number.NaN;
      case 'not':
        return truth(this.#eval(e.a)) ? 0 : 1;
      case 'neg':
        return -this.#eval(e.a);
      case 're':
      case 'fe': {
        const cur = truth(this.#eval(e.a)) ? 1 : 0;
        const s = e.s as number;
        const prev = this.#edges[s] as number;
        this.#edges[s] = cur;
        if (prev < 0) return 0;
        return e.k === 're' ? (cur && !prev ? 1 : 0) : !cur && prev ? 1 : 0;
      }
      case 'delay': {
        const v = truth(this.#eval(e.a));
        const d = this.#delays[e.s as number] as Delay;
        if (v !== d.inp) {
          d.inp = v;
          d.at = this.#t;
        }
        if (d.inp && !d.out && this.#t >= d.at + d.t1 - EPS) d.out = true;
        else if (!d.inp && d.out && this.#t >= d.at + d.t2 - EPS) d.out = false;
        return d.out ? 1 : 0;
      }
      case 'bin': {
        const a = this.#eval(e.a);
        const b = this.#eval(e.b);
        if (e.bool) return e.op === '+' ? (truth(a) || truth(b) ? 1 : 0) : truth(a) && truth(b) ? 1 : 0;
        switch (e.op) {
          case '+':
            return a + b;
          case '-':
            return a - b;
          case '*':
            return a * b;
          case '/':
            return a / b;
          case '^':
            return a ** b;
        }
        return Number.NaN;
      }
      case 'cmp': {
        const a = this.#eval(e.a);
        const b = this.#eval(e.b);
        switch (e.op) {
          case '=':
            return equal(a, b) ? 1 : 0;
          case '<>':
            return equal(a, b) ? 0 : 1;
          case '<':
            return a < b && !equal(a, b) ? 1 : 0;
          case '>':
            return a > b && !equal(a, b) ? 1 : 0;
          case '<=':
            return a <= b || equal(a, b) ? 1 : 0;
          case '>=':
            return a >= b || equal(a, b) ? 1 : 0;
        }
        return 0;
      }
      case 'call': {
        const [x = Number.NaN, y = Number.NaN] = e.args.map((a) => this.#eval(a));
        switch (e.fn) {
          case 'ABS':
            return Math.abs(x);
          case 'SIGN':
            return Math.sign(x);
          case 'MAX':
            return Math.max(x, y);
          case 'MIN':
            return Math.min(x, y);
          case 'SQRT':
            return Math.sqrt(x);
          case 'EXP':
            return Math.exp(x);
          case 'LOG':
            return Math.log(x);
          case 'SIN':
            return Math.sin(x);
          case 'COS':
            return Math.cos(x);
        }
        return Number.NaN;
      }
    }
  }
}
