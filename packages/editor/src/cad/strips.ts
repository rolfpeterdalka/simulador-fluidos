/**
 * Réguas de bornes do projeto (6.6): os bornes de todas as páginas, a
 * lista das réguas (as gravadas no projeto e as usadas pelos bornes), a
 * próxima posição livre e as verificações 14, 15 e 17.
 */
import { TERMINAL } from '@sf/catalog';
import { walkObjects } from '@sf/document';
import type { Point } from '../geometry.ts';
import type { TerminalStrip } from './project.ts';
import type { RefSource } from './references.ts';

export interface TerminalEntry {
  page: number;
  ident: string;
  strip: string;
  position: number;
  level: number;
  designation: string;
  direction: string;
  /** Alvos escolhidos no diálogo da régua ("ident.chave"), quando a fiação não decide. */
  external: string;
  internal: string;
  at: Point;
}

export interface StripInfo extends TerminalStrip {
  /** Gravada no projeto (as outras só aparecem nos bornes). */
  stored: boolean;
  terminals: TerminalEntry[];
}

const num = (v: string | undefined, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : d;
};

/** Nome da régua para comparar: sem espaços e sem diferença de maiúsculas (verificação 14). */
export const stripKey = (name: string): string => name.replace(/\s+/g, '').toUpperCase();

export function terminalEntries(sources: readonly RefSource[]): TerminalEntry[] {
  const out: TerminalEntry[] = [];
  sources.forEach(({ page }, index) => {
    for (const o of walkObjects(page.objects)) {
      if (o.kind !== 'component' || o.objectRef !== TERMINAL) continue;
      const p = (k: string) => o.parameters.find((x) => x.ident === k)?.value;
      out.push({
        page: index,
        ident: o.ident,
        strip: p('strip') ?? 'X1',
        position: num(p('position'), 1),
        level: num(p('level'), 1),
        designation: o.dki?.designation?.value ?? '',
        direction: p('direction') ?? 'none',
        external: p('external') ?? '',
        internal: p('internal') ?? '',
        at: { x: o.x1 + o.width / 2, y: o.y1 + o.height / 2 },
      });
    }
  });
  return out;
}

const natural = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true });

/** Réguas gravadas e usadas, em ordem natural; os bornes de cada uma por posição e nível. */
export function stripList(entries: readonly TerminalEntry[], stored: readonly TerminalStrip[]): StripInfo[] {
  const by = new Map<string, StripInfo>();
  for (const s of stored) by.set(s.name, { ...s, stored: true, terminals: [] });
  for (const e of entries) {
    const s = by.get(e.strip) ?? { name: e.strip, count: 0, description: '', stored: false, terminals: [] };
    s.terminals.push(e);
    by.set(e.strip, s);
  }
  const list = [...by.values()].sort((a, b) => natural(a.name, b.name));
  for (const s of list) s.terminals.sort((a, b) => a.position - b.position || a.level - b.level);
  return list;
}

/** Primeira posição livre da régua a partir de `from` (numeração automática). */
export function nextFreePosition(entries: readonly TerminalEntry[], strip: string, from = 1): number {
  const used = new Set(entries.filter((e) => e.strip === strip).map((e) => e.position));
  let n = Math.max(1, from);
  while (used.has(n)) n++;
  return n;
}

export interface StripIssue {
  code: 'ambiguous-strip' | 'unassigned-terminal' | 'duplicate-terminal';
  text: string;
  entries: TerminalEntry[];
}

/**
 * 14: nomes de régua que só diferem em espaços ou maiúsculas, ou vazios;
 * 15: posição além do número de bornes da régua; 17: mesma régua, posição e nível.
 */
export function stripIssues(entries: readonly TerminalEntry[], stored: readonly TerminalStrip[]): StripIssue[] {
  const out: StripIssue[] = [];
  const names = new Map<string, Set<string>>();
  for (const n of [...stored.map((s) => s.name), ...entries.map((e) => e.strip)]) names.set(stripKey(n), (names.get(stripKey(n)) ?? new Set()).add(n));
  for (const [key, set] of names) {
    if (set.size < 2 && key) continue;
    const hit = entries.filter((e) => stripKey(e.strip) === key);
    if (hit.length) out.push({ code: 'ambiguous-strip', text: key ? `Réguas ${[...set].map((s) => `"${s}"`).join(', ')} só diferem em espaços ou maiúsculas.` : 'Borne sem régua.', entries: hit });
  }
  for (const s of stored) {
    if (!s.count) continue;
    const over = entries.filter((e) => e.strip === s.name && e.position > s.count);
    if (over.length) out.push({ code: 'unassigned-terminal', text: `A régua ${s.name} tem ${s.count} bornes; ${over.length === 1 ? 'um borne usa' : `${over.length} bornes usam`} posição maior.`, entries: over });
  }
  const seen = new Map<string, TerminalEntry[]>();
  for (const e of entries) {
    const k = `${e.strip}\u0000${e.position}\u0000${e.level}`;
    seen.set(k, [...(seen.get(k) ?? []), e]);
  }
  for (const list of seen.values()) {
    const first = list[0] as TerminalEntry;
    if (list.length > 1) out.push({ code: 'duplicate-terminal', text: `O borne ${first.strip}:${first.position}${first.level > 1 ? `.${first.level}` : ''} aparece ${list.length} vezes no projeto.`, entries: list });
  }
  return out;
}
