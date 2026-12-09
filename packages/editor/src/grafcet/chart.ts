/**
 * O GRAFCET desenhado numa página (12.2): etapas, transições e ações com as
 * ligações entre elas, pelas linhas, derivações em T e conectores encostados
 * (dois conectores GRAFCET no mesmo ponto se ligam sem linha). A barra de
 * sincronização é só desenho (Modelo proposto, D108): a divergência e a
 * convergência em E vêm da topologia (uma transição com várias etapas no
 * mesmo nó de saída ou de entrada). A transição sem linha de saída segue a
 * informação de alvo (nomes das etapas). O parcial de cada elemento é a
 * menor moldura que o contém inteiro; fora delas, o parâmetro `subGrafcet`.
 */
import { type ActionInput, actionTypeOf, type ChartInput, type ChartIssue, partialName, readStepFlags, type StepInput, stepLabel, type TransitionInput } from '@sf/grafcet';
import { tryToSI } from '@sf/units';
import type { Rect } from '../geometry.ts';
import type { ComponentItem, Scene } from '../scene.ts';

export const GRAFCET_PREFIX = 'Grafcet.';
export const STEP = 'Grafcet.Step';
export const TRANSITION = 'Grafcet.Transition';
export const ACTION = 'Grafcet.Action';
export const PARTIAL = 'Grafcet.SubGrafcet';

const param = (c: ComponentItem, ident: string): string => c.object.parameters.find((p) => p.ident === ident)?.value ?? c.object.consts.find((p) => p.ident === ident)?.value ?? '';
/** Valor SI de um parâmetro com unidade (o tempo de tolerância em ms, por exemplo). */
function seconds(c: ComponentItem, ident: string): number {
  const k = c.object.consts.find((x) => x.ident === ident);
  const n = Number(k?.value ?? param(c, ident));
  if (!Number.isFinite(n)) return 0;
  return k?.unit ? (tryToSI(n, k.unit) ?? n) : n;
}

const names = (s: string): string[] =>
  s
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);

/** Elementos do GRAFCET da página (também de dentro de grupos). */
export function grafcetItems(scene: Scene): ComponentItem[] {
  return [...scene.components.values()].filter((c) => !c.graphic && c.object.objectRef?.startsWith(GRAFCET_PREFIX));
}

/** Nome de uma etapa nova (12.2, numeração automática): o maior número em uso mais um, a partir de 1. */
export function nextStepName(scene: Scene): string {
  let max = 0;
  for (const c of grafcetItems(scene)) {
    const n = c.object.objectRef === STEP ? Number(param(c, 'name')) : Number.NaN;
    if (Number.isInteger(n) && n > max) max = n;
  }
  return String(max + 1);
}

/** A página tem etapas (há GRAFCET para simular). */
export const hasGrafcet = (scene: Scene): boolean => grafcetItems(scene).some((c) => c.object.objectRef === STEP);

class Nodes {
  readonly #parent = new Map<string, string>();
  find(k: string): string {
    let p = this.#parent.get(k) ?? k;
    if (p !== k) {
      p = this.find(p);
      this.#parent.set(k, p);
    }
    return p;
  }
  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.#parent.set(ra, rb);
  }
}

const contains = (outer: Rect, inner: Rect) => inner.x >= outer.x - 1e-6 && inner.y >= outer.y - 1e-6 && inner.x + inner.w <= outer.x + outer.w + 1e-6 && inner.y + inner.h <= outer.y + outer.h + 1e-6;

export interface PageChart {
  input: ChartInput;
  /** Erros de ligação (verificação 22). */
  issues: ChartIssue[];
}

export function pageChart(scene: Scene): PageChart {
  const items = grafcetItems(scene);
  const issues: ChartIssue[] = [];
  const link = (element: string, message: string) => issues.push({ element, field: 'link', message, kind: 'link' });

  // Parciais: molduras com nome; o elemento fica na menor que o contém.
  const frames = items.filter((c) => c.object.objectRef === PARTIAL);
  const partials: string[] = [];
  for (const f of frames) {
    const name = partialName(param(f, 'name'));
    if (!name) link(f.ident, 'moldura de GRAFCET parcial sem nome');
    else if (partials.includes(name)) link(f.ident, `GRAFCET parcial G${name} repetido`);
    else partials.push(name);
  }
  const partialOf = (c: ComponentItem): string | undefined => {
    let best: ComponentItem | undefined;
    for (const f of frames) {
      if (f === c || !partialName(param(f, 'name')) || !contains(f.bounds, c.bounds)) continue;
      if (!best || f.bounds.w * f.bounds.h < best.bounds.w * best.bounds.h) best = f;
    }
    if (best) return partialName(param(best, 'name'));
    const own = partialName(param(c, 'subGrafcet'));
    return own && partials.includes(own) ? own : undefined;
  };

  // Nós: linhas, derivações e conectores GRAFCET no mesmo ponto.
  const nodes = new Nodes();
  for (const it of scene.items) if (it.kind === 'line') nodes.union(it.ends[0], it.ends[1]);
  const at = new Map<string, string>();
  for (const c of items) {
    for (const k of c.connectors) {
      if (k.type !== 'grafcet') continue;
      const key = `${c.ident}.${k.key}`;
      const spot = `${Math.round(k.at.x * 2)},${Math.round(k.at.y * 2)}`;
      const other = at.get(spot);
      if (other) nodes.union(key, other);
      else at.set(spot, key);
    }
  }
  type Role = 'S_in' | 'S_out' | 'S_A' | 'T_in' | 'T_out' | 'T_A' | 'A';
  const ROLE: Record<string, Role> = { GC_S_in: 'S_in', GC_S_out: 'S_out', GC_S_A: 'S_A', GC_T_in: 'T_in', GC_T_out: 'T_out', GC_T_A: 'T_A' };
  const members = new Map<string, { role: Role; item: ComponentItem }[]>();
  const connected = new Set<string>();
  for (const c of items) {
    for (const k of c.connectors) {
      if (k.type !== 'grafcet') continue;
      const role = ROLE[k.name] ?? (k.name.startsWith('GC_A_') ? 'A' : undefined);
      if (!role) continue;
      const root = nodes.find(`${c.ident}.${k.key}`);
      members.set(root, [...(members.get(root) ?? []), { role, item: c }]);
    }
  }

  const before = new Map<string, Set<string>>();
  const after = new Map<string, Set<string>>();
  const owner = new Map<string, { step?: string; transition?: string }>();
  const actionLinks = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, k: string, v: string) => m.set(k, (m.get(k) ?? new Set()).add(v));
  for (const list of members.values()) {
    if (list.length < 2) continue;
    const of = (r: Role) => list.filter((x) => x.role === r).map((x) => x.item.ident);
    const sIn = of('S_in');
    const sOut = of('S_out');
    const tIn = of('T_in');
    const tOut = of('T_out');
    const sA = of('S_A');
    const tA = of('T_A');
    const acts = [...new Set(of('A'))];
    for (const x of list) connected.add(`${x.item.ident}:${x.role}`);
    const objects = [...new Set(list.map((x) => x.item.ident))];
    const upstream = sOut.length + tIn.length > 0;
    const downstream = tOut.length + sIn.length > 0;
    if ((sA.length || tA.length || acts.length) && (upstream || downstream)) {
      link(objects[0] as string, `ação ligada à entrada ou saída de etapa ou transição: ${objects.join(', ')}`);
      continue;
    }
    if (upstream && downstream) link(objects[0] as string, `ligação mistura saídas e entradas: ${objects.join(', ')}`);
    else if (sOut.length && !tIn.length) link(sOut[0] as string, sOut.length > 1 ? `etapas ligadas sem transição: ${objects.join(', ')}` : `etapa ligada a etapa sem transição: ${objects.join(', ')}`);
    else if (tOut.length && !sIn.length) link(tOut[0] as string, `transição ligada a transição sem etapa: ${objects.join(', ')}`);
    else if (tIn.length && !sOut.length) link(tIn[0] as string, `transição sem etapa anterior na ligação: ${objects.join(', ')}`);
    else if (sIn.length && !tOut.length) link(sIn[0] as string, `etapa ligada a etapa sem transição: ${objects.join(', ')}`);
    else {
      for (const t of tIn) for (const s of sOut) add(before, t, s);
      for (const t of tOut) for (const s of sIn) add(after, t, s);
    }
    if (sA.length + tA.length > 1) link(objects[0] as string, `várias etapas ou transições no mesmo conector de ação: ${objects.join(', ')}`);
    for (const a of acts) {
      if (sA[0]) owner.set(a, { step: sA[0] });
      else if (tA[0]) owner.set(a, { transition: tA[0] });
      for (const b of acts) if (a !== b) add(actionLinks, a, b);
    }
  }
  // As ações encadeadas herdam a dona da primeira.
  const queue = [...owner.keys()];
  while (queue.length) {
    const a = queue.shift() as string;
    for (const b of actionLinks.get(a) ?? []) {
      if (owner.has(b)) continue;
      owner.set(b, owner.get(a) as { step?: string; transition?: string });
      queue.push(b);
    }
  }

  const steps: StepInput[] = [];
  const transitions: TransitionInput[] = [];
  const actions: ActionInput[] = [];
  const stepItems = items.filter((c) => c.object.objectRef === STEP);
  const labelOf = new Map(stepItems.map((s) => [s.ident, stepLabel(param(s, 'name'), readStepFlags(param(s, 'flags')).kind)]));
  for (const c of items) {
    const partial = partialOf(c);
    const p = partial ? { partial } : {};
    switch (c.object.objectRef) {
      case STEP: {
        const f = readStepFlags(param(c, 'flags'));
        const encloses = f.enclosing ? names(param(c, 'enclosedSubs')) : [];
        if (f.enclosing && !encloses.length) link(c.ident, 'etapa envolvente sem parciais envolvidos');
        steps.push({ id: c.ident, name: param(c, 'name'), ...p, initial: f.initial, kind: f.kind, ...(encloses.length ? { encloses } : {}), activation: f.activation });
        if (!f.initial && !f.activation && f.kind !== 'entry' && !connected.has(`${c.ident}:S_in`)) link(c.ident, `etapa ${labelOf.get(c.ident) || c.ident} sem ligação de entrada`);
        break;
      }
      case TRANSITION: {
        const targets = names(param(c, 'target-info'));
        let next = [...(after.get(c.ident) ?? [])];
        if (!next.length && targets.length) {
          next = targets.flatMap((t) => {
            const name = t.replace(/^X/, '');
            const found = stepItems.filter((s) => labelOf.get(s.ident) === name);
            const own = found.filter((s) => partialOf(s) === partial);
            const pick = own.length ? own : found;
            if (!pick.length) link(c.ident, `etapa de destino desconhecida: ${t}`);
            return pick.slice(0, 1).map((s) => s.ident);
          });
        }
        transitions.push({ id: c.ident, ...p, condition: param(c, 'condition'), before: [...(before.get(c.ident) ?? [])], after: next });
        break;
      }
      case ACTION: {
        const o = owner.get(c.ident);
        const type = actionTypeOf(param(c, 'actionType'));
        actions.push({
          id: c.ident,
          ...p,
          ...(o?.step ? { step: o.step } : {}),
          ...(o?.transition ? { transition: o.transition } : {}),
          type,
          variable: param(c, 'var'),
          condition: param(c, 'condition'),
          allocation: param(c, 'allocation'),
          forcing: { partial: param(c, 'sub-grafcet'), steps: param(c, 'steps') },
          monitoring: param(c, 'monitoringCondition'),
          tolerance: seconds(c, 'toleranceTime'),
        });
        break;
      }
      default:
        break;
    }
  }
  return { input: { steps, transitions, actions, partials }, issues };
}
