/**
 * Compilação de um GRAFCET (12.2, 12.3): dos elementos desenhados (etapas,
 * transições com as etapas de antes e de depois, ações e parciais) para a
 * estrutura do motor, com os nomes das expressões resolvidos e os erros
 * de cada elemento (verificações 22 e 23 de 5.14).
 *
 * Variáveis (12.3): `X` + nome da etapa (no parcial do elemento, depois
 * fora dos parciais, depois a única com o nome), `XM`, `XE`, `XS` para
 * macroetapa, entrada e saída, `XG` + nome do parcial, `G1.X2` para a etapa
 * de outro parcial; as variáveis de ação são as citadas nas ações; o resto
 * o anfitrião resolve (componentes, entradas e saídas do CLP).
 *
 * Tipos (Modelo proposto de 12.4): `+` e `*` são OU e E quando os dois lados
 * são lógicos (etapas, parciais, comparações, bordas, retardos, NOT,
 * variáveis de ação só de atribuição contínua ou de alocação 0 e 1,
 * externas lógicas); senão, soma e produto.
 */
import { ExpressionError } from './lexer.ts';
import { type Expr, hasState, parseExpression, type Ref } from './parser.ts';

/** Tipo de ação (enumeração `GrafcetActionType`, 12.2). */
export const ActionType = {
  Assignation: 0,
  ConditionalAssignation: 1,
  OnActivation: 2,
  OnDeactivation: 3,
  AtClearing: 4,
  OnEvent: 5,
  ForcingControl: 6,
} as const;
export type ActionType = (typeof ActionType)[keyof typeof ActionType];

export type StepKind = 'step' | 'macro' | 'entry' | 'exit';

export interface StepInput {
  /** Elemento da página (para os erros e a animação). */
  id: string;
  name: string;
  /** Nome do parcial (sem o "G"). */
  partial?: string;
  initial?: boolean;
  kind?: StepKind;
  /** Etapa envolvente: parciais envolvidos. */
  encloses?: readonly string[];
  /** Ligação de ativação: ativa junto com a envolvente (12.5, regra 10). */
  activation?: boolean;
}

export interface TransitionInput {
  id: string;
  partial?: string;
  condition: string;
  /** Etapas imediatamente anteriores e seguintes (elementos). */
  before: readonly string[];
  after: readonly string[];
}

export interface ActionInput {
  id: string;
  partial?: string;
  /** Etapa dona da ação (ou a transição, no tipo "no disparo"). */
  step?: string;
  transition?: string;
  type: number;
  variable: string;
  condition: string;
  allocation: string;
  /** Ordem de forçamento (tipo 6): parcial alvo e situação (`8, 9`, `*`, vazio ou `INIT`). */
  forcing?: { partial: string; steps: string };
  monitoring: string;
  /** Tempo de tolerância do monitoramento (s). */
  tolerance: number;
}

export interface ChartInput {
  steps: readonly StepInput[];
  transitions: readonly TransitionInput[];
  actions: readonly ActionInput[];
  partials: readonly string[];
}

/** Variável fora do GRAFCET (componente, entrada ou saída do CLP). */
export interface External {
  /** Chave do anfitrião. */
  key: string;
  /** Valor lógico 0 ou 1 (chave manual, entrada digital). */
  bool?: boolean;
  readable: boolean;
  /** Ajustável em simulação (modo controle, 12.1). */
  writable: boolean;
}

/**
 * Resolve um nome que não é do GRAFCET: a variável externa e a conversão da
 * unidade pedida (valor = a · SI + b); `error` explica por que não serve;
 * indefinido, nome desconhecido.
 */
export type Resolver = (name: string, unit: string | undefined, write: boolean) => { external: External; a?: number; b?: number } | { error: string } | undefined;

export type ChartField = 'name' | 'condition' | 'variable' | 'allocation' | 'monitoring' | 'forcing' | 'link';

export interface ChartIssue {
  element: string;
  field: ChartField;
  message: string;
  /** Trecho do texto do campo. */
  at?: number;
  end?: number;
  /** Sintaxe impede a simulação (12.4); ligação e aviso não. */
  kind: 'syntax' | 'link' | 'warning';
}

export interface Step {
  id: string;
  name: string;
  /** Como aparece: `M5`, `E5`, `S5` ou o nome. */
  label: string;
  partial: number;
  initial: boolean;
  kind: StepKind;
  encloses: number[];
  activation: boolean;
}

export interface Transition {
  id: string;
  partial: number;
  /** Etapas que habilitam e são desativadas (macroetapa trocada pela saída). */
  before: number[];
  /** Etapas ativadas (macroetapa trocada pela entrada). */
  after: number[];
  cond: Expr;
}

export type ForcingOrder = { kind: 'steps'; steps: number[] } | { kind: 'freeze' } | { kind: 'init' } | { kind: 'empty' };

export interface Action {
  id: string;
  type: ActionType;
  step: number;
  transition: number;
  /** Variável (índice em `variables`); −1 no forçamento. */
  target: number;
  cond?: Expr;
  alloc?: Expr;
  forcing?: { partial: number; order: ForcingOrder };
  monitor?: Expr;
  tolerance: number;
}

export interface Partial {
  name: string;
  steps: number[];
  initial: number[];
  activation: number[];
}

export interface Macro {
  /** Macroetapa, entrada e saída (−1 sem a expansão). */
  step: number;
  entry: number;
  exit: number;
  /** Etapas da expansão, da entrada até a saída. */
  steps: number[];
}

export interface Variable {
  name: string;
  bool: boolean;
  /** Tem atribuição contínua (tipos 0 e 1). */
  continuous: boolean;
  /** Tem alocação (tipos 2 a 5). */
  stored: boolean;
  /** Externa (índice em `externals`) ou −1. */
  ext: number;
}

export interface Chart {
  steps: Step[];
  transitions: Transition[];
  actions: Action[];
  partials: Partial[];
  macros: Macro[];
  variables: Variable[];
  externals: External[];
  /** Estados de bordas e retardos. */
  slots: number;
  /** Alguma condição lê o circuito: avaliar também a cada intervalo de saída (12.6). */
  readsExternal: boolean;
}

const PREFIX: Record<StepKind, string> = { step: '', macro: 'M', entry: 'E', exit: 'S' };
const STORED: ReadonlySet<number> = new Set([ActionType.OnActivation, ActionType.OnDeactivation, ActionType.AtClearing, ActionType.OnEvent]);

/** Nome de parcial sem o "G" opcional. */
export const partialName = (s: string): string => s.trim().replace(/^G(?=.)/i, '');

/** Lista de nomes separados por vírgula ou espaço. */
const list = (s: string): string[] =>
  s
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);

export function compileChart(input: ChartInput, resolver: Resolver = () => undefined): { chart: Chart; issues: ChartIssue[] } {
  const issues: ChartIssue[] = [];
  const issue = (element: string, field: ChartField, message: string, kind: ChartIssue['kind'] = 'syntax', at?: number, end?: number) =>
    issues.push({ element, field, message, kind, ...(at !== undefined ? { at, end: end ?? at } : {}) });

  // Parciais.
  const partials: Partial[] = [];
  const partialIndex = new Map<string, number>();
  for (const raw of input.partials) {
    const name = partialName(raw);
    if (!name || partialIndex.has(name)) continue;
    partialIndex.set(name, partials.length);
    partials.push({ name, steps: [], initial: [], activation: [] });
  }
  const partialOf = (name: string | undefined) => (name ? (partialIndex.get(partialName(name)) ?? -1) : -1);

  // Etapas.
  const steps: Step[] = [];
  const stepIndex = new Map<string, number>();
  const byKey = new Map<string, number[]>();
  const key = (kind: StepKind, name: string) => `${kind}|${name}`;
  for (const s of input.steps) {
    const kind = s.kind ?? 'step';
    const name = s.name.trim();
    const partial = partialOf(s.partial);
    if (!name) issue(s.id, 'name', 'etapa sem nome');
    const i = steps.length;
    steps.push({ id: s.id, name, label: `${PREFIX[kind]}${name}`, partial, initial: !!s.initial, kind, encloses: [], activation: !!s.activation });
    stepIndex.set(s.id, i);
    const k = key(kind, name);
    const same = byKey.get(k) ?? [];
    if (name && same.some((j) => (steps[j] as Step).partial === partial)) issue(s.id, 'name', `etapa ${PREFIX[kind]}${name} repetida${partial >= 0 ? ` no parcial G${partials[partial]?.name}` : ''}`);
    byKey.set(k, [...same, i]);
    const p = partials[partial];
    if (p) {
      p.steps.push(i);
      if (s.initial) p.initial.push(i);
      if (s.activation) p.activation.push(i);
    }
  }
  input.steps.forEach((s, i) => {
    for (const raw of s.encloses ?? []) {
      const p = partialOf(raw);
      if (p < 0) issue(s.id, 'name', `parcial envolvido desconhecido: G${partialName(raw)}`, 'link');
      else (steps[i] as Step).encloses.push(p);
    }
  });

  /** Etapa pelo tipo e nome, vista do parcial `from`. */
  const findStep = (kind: StepKind, name: string, from: number, only?: number): number | undefined => {
    const all = byKey.get(key(kind, name)) ?? [];
    if (only !== undefined) return all.find((i) => steps[i]?.partial === only);
    return all.find((i) => steps[i]?.partial === from) ?? all.find((i) => steps[i]?.partial === -1) ?? (all.length === 1 ? all[0] : undefined);
  };

  // Macroetapas: a expansão vai da entrada à saída de mesmo nome.
  const afterOf = new Map<number, number[]>();
  const transitionSteps = input.transitions.map((t) => ({
    before: t.before.map((id) => stepIndex.get(id)).filter((i): i is number => i !== undefined),
    after: t.after.map((id) => stepIndex.get(id)).filter((i): i is number => i !== undefined),
  }));
  for (const t of transitionSteps) for (const b of t.before) afterOf.set(b, [...(afterOf.get(b) ?? []), ...t.after]);
  const macros: Macro[] = [];
  const macroOf = new Map<number, number>();
  steps.forEach((s, i) => {
    if (s.kind !== 'macro') return;
    const entry = findStep('entry', s.name, s.partial) ?? -1;
    const exit = findStep('exit', s.name, s.partial) ?? -1;
    if (entry < 0 || exit < 0) issue(s.id, 'link', `macroetapa M${s.name} sem ${entry < 0 ? `entrada E${s.name}` : `saída S${s.name}`}`, 'link');
    const expansion: number[] = [];
    if (entry >= 0) {
      const seen = new Set<number>([entry]);
      const queue = [entry];
      while (queue.length) {
        const x = queue.shift() as number;
        expansion.push(x);
        if (x === exit) continue;
        for (const y of afterOf.get(x) ?? []) if (!seen.has(y)) (seen.add(y), queue.push(y));
      }
    }
    macroOf.set(i, macros.length);
    macros.push({ step: i, entry, exit, steps: expansion });
  });
  const enabling = (i: number) => (steps[i]?.kind === 'macro' ? (macros[macroOf.get(i) as number]?.exit ?? -1) : i);
  const activating = (i: number) => (steps[i]?.kind === 'macro' ? (macros[macroOf.get(i) as number]?.entry ?? -1) : i);

  // Variáveis de ação: os alvos das ações.
  const variables: Variable[] = [];
  const varIndex = new Map<string, number>();
  const externals: External[] = [];
  const extIndex = new Map<string, number>();
  const externalOf = (e: External) => {
    let i = extIndex.get(e.key);
    if (i === undefined) {
      i = externals.length;
      extIndex.set(e.key, i);
      externals.push(e);
    } else if (e.writable && !(externals[i] as External).writable) externals[i] = { ...(externals[i] as External), writable: true };
    return i;
  };
  const isBit = (s: string) => !s.trim() || /^\s*[01]\s*$/.test(s);
  for (const a of input.actions) {
    if (a.type === ActionType.ForcingControl) continue;
    const name = a.variable.trim();
    if (!name) {
      issue(a.id, 'variable', 'ação sem variável');
      continue;
    }
    if (/\s/.test(name)) {
      issue(a.id, 'variable', `nome de variável com espaço: ${name}`);
      continue;
    }
    let i = varIndex.get(name);
    if (i === undefined) {
      const r = resolver(name, undefined, true);
      if (r && 'error' in r) {
        issue(a.id, 'variable', r.error);
        continue;
      }
      // Identificação de componente (ou variável dele) que não existe: não vira variável interna.
      if (!r && (name.startsWith('-') || name.includes('.'))) {
        issue(a.id, 'variable', `variável desconhecida: ${name}`);
        continue;
      }
      let ext = -1;
      if (r && 'external' in r) {
        if (r.external.writable) ext = externalOf(r.external);
        else issue(a.id, 'variable', `${name} não pode ser escrita (só variáveis ajustáveis em simulação, 12.1)`);
      }
      i = variables.length;
      varIndex.set(name, i);
      variables.push({ name, bool: true, continuous: false, stored: false, ext });
    }
    const v = variables[i] as Variable;
    if (STORED.has(a.type)) {
      v.stored = true;
      if (!isBit(a.allocation)) v.bool = false;
    } else v.continuous = true;
  }
  for (const v of variables) {
    if (v.ext >= 0 && externals[v.ext]?.bool === false) v.bool = false;
  }
  input.actions.forEach((a) => {
    const v = variables[varIndex.get(a.variable.trim()) ?? -1];
    if (v?.continuous && v.stored && STORED.has(a.type)) issue(a.id, 'variable', `${v.name} tem atribuição contínua e alocação: as contínuas prevalecem quando ativas (12.5, regra 8)`, 'warning');
  });

  // Expressões.
  let slots = 0;
  let readsExternal = false;
  const resolveName = (n: Extract<Expr, { k: 'name' }>, from: number): { ref: Ref; bool: boolean } | string => {
    const { name, unit } = n;
    const noUnit = (r: { ref: Ref; bool: boolean }) => (unit ? `unidade só em variável de componente: ${name}` : r);
    const cross = /^G([^.]+)\.(X.*)$/.exec(name);
    const scope = cross ? partialOf(cross[1]) : undefined;
    if (cross && scope === -1) return `parcial desconhecido: G${cross[1]}`;
    const stepVar = cross ? cross[2] as string : name;
    if (stepVar.startsWith('X')) {
      const rest = stepVar.slice(1);
      if (!cross && rest.startsWith('G') && partialIndex.has(rest.slice(1))) return noUnit({ ref: { t: 'partial', i: partialIndex.get(rest.slice(1)) as number }, bool: true });
      const special: [string, StepKind][] = [['M', 'macro'], ['E', 'entry'], ['S', 'exit']];
      for (const [p, kind] of special) {
        if (!rest.startsWith(p) || rest.length < 2) continue;
        const i = findStep(kind, rest.slice(1), from, scope);
        if (i === undefined) continue;
        if (kind === 'macro') return noUnit({ ref: { t: 'macro', i: macroOf.get(i) as number }, bool: true });
        return noUnit({ ref: { t: 'step', i }, bool: true });
      }
      const i = findStep('step', rest, from, scope);
      if (i !== undefined) return noUnit({ ref: { t: 'step', i }, bool: true });
      if (cross) return `etapa desconhecida: ${name}`;
    }
    const v = varIndex.get(name);
    if (v !== undefined) {
      const variable = variables[v] as Variable;
      const ext = externals[variable.ext];
      if (!ext?.readable) return noUnit({ ref: { t: 'var', i: v }, bool: variable.bool });
    }
    const r = resolver(name, unit, false);
    if (r && 'error' in r) return r.error;
    if (r) {
      readsExternal = true;
      return { ref: { t: 'ext', i: externalOf(r.external), a: r.a ?? 1, b: r.b ?? 0 }, bool: !!r.external.bool };
    }
    return /^X./.test(name) ? `etapa desconhecida: ${name}` : `variável desconhecida: ${name}`;
  };

  /** Resolve os nomes, numera os estados e marca `+` e `*` lógicos; devolve se é lógica. */
  const bind = (e: Expr, from: number): boolean => {
    switch (e.k) {
      case 'num':
        return false;
      case 'name': {
        const r = resolveName(e, from);
        if (typeof r === 'string') throw new ExpressionError(r, e.at, e.end);
        e.ref = r.ref;
        return r.bool;
      }
      case 'not':
        bind(e.a, from);
        return true;
      case 'neg':
        bind(e.a, from);
        return false;
      case 're':
      case 'fe':
      case 'delay':
        bind(e.a, from);
        e.s = slots++;
        return true;
      case 'bin': {
        const a = bind(e.a, from);
        const b = bind(e.b, from);
        if ((e.op === '+' || e.op === '*') && a && b) {
          e.bool = true;
          return true;
        }
        return false;
      }
      case 'cmp':
        bind(e.a, from);
        bind(e.b, from);
        return true;
      case 'call':
        for (const x of e.args) bind(x, from);
        return false;
    }
  };

  const compile = (element: string, field: ChartField, src: string, from: number, opts: { stateless?: boolean } = {}): Expr | undefined => {
    try {
      const e = parseExpression(src);
      bind(e, from);
      if (opts.stateless && hasState(e)) throw new ExpressionError('borda ou retardo não cabe aqui (o valor é calculado só no evento)', 0, src.length);
      return e;
    } catch (err) {
      if (err instanceof ExpressionError) issue(element, field, err.message, 'syntax', err.at, err.end);
      else throw err;
      return undefined;
    }
  };

  const transitions: Transition[] = input.transitions.map((t, n) => {
    const partial = partialOf(t.partial);
    const ts = transitionSteps[n] as { before: number[]; after: number[] };
    if (!ts.before.length) issue(t.id, 'link', 'transição sem etapa anterior', 'link');
    if (!ts.after.length) issue(t.id, 'link', 'transição sem etapa seguinte', 'link');
    const cond = t.condition.trim() ? compile(t.id, 'condition', t.condition, partial) : (issue(t.id, 'condition', 'transição sem condição'), undefined);
    return { id: t.id, partial, before: ts.before.map(enabling).filter((i) => i >= 0), after: ts.after.map(activating).filter((i) => i >= 0), cond: cond ?? { k: 'num', v: 0 } };
  });
  const transitionIndex = new Map(input.transitions.map((t, i) => [t.id, i]));

  const actions: Action[] = [];
  for (const a of input.actions) {
    const type = a.type as ActionType;
    const from = partialOf(a.partial);
    const step = a.step !== undefined ? (stepIndex.get(a.step) ?? -1) : -1;
    const transition = a.transition !== undefined ? (transitionIndex.get(a.transition) ?? -1) : -1;
    if (type === ActionType.AtClearing ? transition < 0 : step < 0) {
      issue(a.id, 'link', type === ActionType.AtClearing ? 'ação "no disparo" sem transição ligada' : 'ação sem etapa ligada', 'link');
    }
    const out: Action = { id: a.id, type, step, transition, target: -1, tolerance: Math.max(0, a.tolerance || 0) };
    if (type === ActionType.ForcingControl) {
      const p = partialOf(a.forcing?.partial);
      if (p < 0) issue(a.id, 'forcing', a.forcing?.partial.trim() ? `parcial desconhecido: G${partialName(a.forcing.partial)}` : 'ordem de forçamento sem parcial');
      else {
        const text = (a.forcing?.steps ?? '').trim().replace(/^\{|\}$/g, '').trim();
        let order: ForcingOrder;
        if (!text) order = { kind: 'empty' };
        else if (text === '*') order = { kind: 'freeze' };
        else if (/^init$/i.test(text)) order = { kind: 'init' };
        else {
          const found: number[] = [];
          for (const name of list(text)) {
            const bare = name.replace(/^X/, '');
            const i = findStep('step', bare, p, p) ?? [['M', 'macro'] as const, ['E', 'entry'] as const, ['S', 'exit'] as const].map(([k, kind]) => (bare.startsWith(k) ? findStep(kind, bare.slice(1), p, p) : undefined)).find((x) => x !== undefined);
            if (i === undefined) issue(a.id, 'forcing', `etapa ${name} não está em G${partials[p]?.name}`);
            else found.push(i);
          }
          order = { kind: 'steps', steps: found };
        }
        out.forcing = { partial: p, order };
      }
    } else {
      out.target = varIndex.get(a.variable.trim()) ?? -1;
      if (a.condition.trim()) {
        const stateless = type === ActionType.OnActivation || type === ActionType.OnDeactivation || type === ActionType.AtClearing;
        const c = compile(a.id, 'condition', a.condition, from, { stateless });
        // Ação em evento: dispara na subida da condição.
        if (c) out.cond = type === ActionType.OnEvent ? { k: 're', a: c, s: slots++ } : c;
      } else if (type === ActionType.OnEvent || type === ActionType.ConditionalAssignation) issue(a.id, 'condition', type === ActionType.OnEvent ? 'ação em evento sem evento' : 'atribuição condicional sem condição');
      if (STORED.has(type) && a.allocation.trim()) {
        const v = compile(a.id, 'allocation', a.allocation, from, { stateless: true });
        if (v) out.alloc = v;
      }
    }
    if (a.monitoring.trim()) {
      const m = compile(a.id, 'monitoring', a.monitoring, from);
      if (m) out.monitor = m;
    }
    actions.push(out);
  }

  return { chart: { steps, transitions, actions, partials, macros, variables, externals, slots, readsExternal }, issues };
}

/** Só os erros que impedem simular em observação ou controle (12.4, 8.2 passo 2). */
export const blocking = (issues: readonly ChartIssue[]): ChartIssue[] => issues.filter((i) => i.kind === 'syntax');
