/**
 * Verificações de laços e de traduções (5.14, D145):
 *
 * - nº 12, referências cíclicas: vínculo de rótulo a um principal (5.12) e
 *   alvo de referência cruzada na mesma página (6.4) que voltam ao início;
 * - nº 18, traduções ausentes: chave "~" sem texto na tabela do projeto;
 * - nº 19, números traduzidos: chave "~" que é só um número;
 * - nº 21, laço digital: saída de porta combinacional que volta, pelas
 *   linhas, a uma entrada da mesma cadeia de portas, sem memória no meio;
 * - nº 20 pelas linhas: duas saídas digitais no mesmo nó.
 */
import { walkObjects } from '@sf/document';
import { readText } from '../text/textbox.ts';
import { shortName } from './names.ts';
import type { Scene } from '../scene.ts';
import type { Check, CheckMessage } from './types.ts';

/** Ciclos de um grafo dirigido, cada um uma vez (pela menor rotação). */
function cycles(edges: ReadonlyMap<string, readonly string[]>): string[][] {
  const out = new Map<string, string[]>();
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  const visit = (n: string) => {
    state.set(n, 1);
    stack.push(n);
    for (const m of edges.get(n) ?? []) {
      if (state.get(m) === 1) {
        const cycle = stack.slice(stack.indexOf(m));
        const start = cycle.indexOf([...cycle].sort()[0] as string);
        const norm = [...cycle.slice(start), ...cycle.slice(0, start)];
        out.set(norm.join(' '), norm);
      } else if (!state.has(m)) visit(m);
    }
    stack.pop();
    state.set(n, 2);
  };
  for (const n of edges.keys()) if (!state.has(n)) visit(n);
  return [...out.values()];
}

export const cyclicReferences: Check = ({ page }) => {
  const edges = new Map<string, string[]>();
  const add = (a: string, b: string) => edges.set(a, [...(edges.get(a) ?? []), b]);
  const names = new Map<string, string>();
  for (const o of walkObjects(page.objects)) {
    if (o.kind === 'component') {
      names.set(o.ident, shortName(o, o.ident));
      for (const b of o.connectors) if (b.labelLink) add(o.ident, b.labelLink.slice(0, b.labelLink.lastIndexOf('.')));
    } else if (o.kind === 'group' && o.crossRef?.target) {
      names.set(o.ident, o.crossRef.label || o.ident);
      const [file, ident] = o.crossRef.target.split(':');
      if (ident && file === page.fileId) add(o.ident, ident);
    }
  }
  return cycles(edges).map((c) => ({ code: 'cyclic-reference', text: `Referência cíclica: ${[...c, c[0]].map((i) => names.get(i as string) ?? i).join(' → ')}.`, objects: c }));
};

const NUMBER = /^~\s*[-+]?\d+(?:[.,]\d+)?\s*$/;

/** Chaves de tradução da página: textos, descrições e atributos do usuário. */
function translationKeys(page: Parameters<Check>[0]['page']): { key: string; ident: string }[] {
  const out: { key: string; ident: string }[] = [];
  const push = (v: string | undefined, ident: string) => {
    for (const line of (v ?? '').split('\n')) {
      const key = line.trim();
      if (key.startsWith('~') && key.length > 1) out.push({ key, ident });
    }
  };
  for (const o of walkObjects(page.objects)) {
    if (o.kind === 'text-box' && !o.isLink) push(readText(o).text, o.ident);
    if (o.kind === 'component' || o.kind === 'group') {
      push(o.dki?.description, o.ident);
      for (const a of o.userData ?? []) push(a.value, o.ident);
    }
  }
  return out;
}

export const translationChecks: Check = ({ page, translations }) => {
  const missing = new Map<string, string[]>();
  const numbers = new Map<string, string[]>();
  for (const { key, ident } of translationKeys(page)) {
    const into = NUMBER.test(key) ? numbers : translations?.has(key) ? undefined : missing;
    if (into) into.set(key, [...(into.get(key) ?? []), ident]);
  }
  const out: CheckMessage[] = [];
  for (const [key, objects] of missing) out.push({ code: 'missing-translation', text: `Tradução ausente: ${key} não está na tabela de traduções do projeto.`, objects });
  for (const [key, objects] of numbers) out.push({ code: 'translated-number', text: `Número traduzido: ${key} é só um número; escreva-o sem "~".`, objects });
  return out;
};

/** Pinos das portas digitais (a família de E/S elétrica usa conectores elétricos). */
const DIGITAL_PIN: ReadonlySet<string> = new Set(['digital', 'electric']);

/** Portas combinacionais: a saída segue as entradas sem memória (o laço por elas não tem estado). */
const COMBINATIONAL = /\.(AND(_\dIN)?|OR(_\dIN)?|NAND|NOR|XOR|Xor|Inverter|Not|SchmittTriggerInverting|HalfAdder|FullAdder|BinaryFullAdder_4Bit|(And|Nand|Nor|Or)ThreeInputs|BufferD)$/;

/** Nó de cada ponta pelas linhas e derivações (todas as pontas de uma derivação são o mesmo nó). */
function nodesOf(scene: Scene): (key: string) => string {
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let r = k;
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r) as string;
    parent.set(k, r);
    return r;
  };
  const union = (a: string, b: string) => {
    const [x, y] = [find(a), find(b)];
    if (x !== y) parent.set(x, y);
  };
  for (const item of scene.items) {
    if (item.kind !== 'line') continue;
    union(item.ends[0], item.ends[1]);
  }
  for (const item of scene.items) {
    if (item.kind !== 'junction') continue;
    const keys = [...scene.attached.keys()].filter((k) => k.startsWith(`${item.ident}.`));
    for (const k of keys.slice(1)) union(keys[0] as string, k);
  }
  return find;
}

export const joinedDigitalOutputs: Check = ({ scene, signalOut }) => {
  if (!signalOut) return [];
  const find = nodesOf(scene);
  const byNode = new Map<string, string[]>();
  for (const c of scene.components.values()) {
    const classId = c.object.objectRef ?? '';
    if (!classId.startsWith('Digital.')) continue;
    for (const k of c.connectors) {
      if (!DIGITAL_PIN.has(k.type) || !signalOut(classId, k.name)) continue;
      const n = find(`${c.ident}.${k.key}`);
      byNode.set(n, [...(byNode.get(n) ?? []), c.ident]);
    }
  }
  return [...byNode.values()]
    .filter((ids) => ids.length > 1)
    .map((ids) => ({ code: 'joined-digital-outputs' as const, text: `Duas saídas digitais ligadas entre si: ${ids.map((id) => shortName((scene.components.get(id) as NonNullable<ReturnType<typeof scene.components.get>>).object, id)).join(', ')}.`, objects: [...new Set(ids)] }));
};

export const digitalLoops: Check = ({ scene, signalOut }) => {
  if (!signalOut) return [];
  const find = nodesOf(scene);
  const edges = new Map<string, string[]>();
  const via = new Map<string, string>();
  for (const c of scene.components.values()) {
    const classId = c.object.objectRef ?? '';
    if (!COMBINATIONAL.test(classId)) continue;
    const digital = c.connectors.filter((k) => DIGITAL_PIN.has(k.type));
    const ins = digital.filter((k) => !signalOut(classId, k.name)).map((k) => find(`${c.ident}.${k.key}`));
    const outs = digital.filter((k) => signalOut(classId, k.name)).map((k) => find(`${c.ident}.${k.key}`));
    for (const i of ins) {
      edges.set(i, [...(edges.get(i) ?? []), ...outs]);
      for (const o of outs) via.set(`${i}>${o}`, c.ident);
    }
  }
  return cycles(edges).map((loop) => {
    const parts = loop.map((n, i) => via.get(`${n}>${loop[(i + 1) % loop.length]}`)).filter((x): x is string => !!x);
    const objects = [...new Set(parts)];
    const names = objects.map((id) => {
      const c = scene.components.get(id);
      return c ? shortName(c.object, id) : id;
    });
    return { code: 'digital-loop' as const, text: `Laço digital detectado: ${names.join(', ')} (a saída volta à entrada sem memória no caminho).`, objects };
  });
};
