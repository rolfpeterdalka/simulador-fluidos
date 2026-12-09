/**
 * Imagem de contatos (6.6, D144): abaixo da bobina (o principal de um
 * rótulo elétrico), um texto ligado lista os contatos de mesmo rótulo do
 * projeto — tipo (NA, NF, comutador), números dos conectores e o caminho de
 * corrente (coluna das divisões, no formato das referências cruzadas).
 */
import { normalizeLabel } from '@sf/circuit';
import type { Point } from '../geometry.ts';
import { labelUses } from '../couplings/labels.ts';
import { positionValues, type RefSource, type RefValues } from './references.ts';

export type ContactKind = 'NA' | 'NF' | 'CO';

/** Tipo do contato pela classe; `undefined`: não é contato. */
export function contactKind(classId: string): ContactKind | undefined {
  if (/changeover/i.test(classId)) return 'CO';
  if (/break/i.test(classId)) return 'NF';
  if (/make/i.test(classId)) return 'NA';
  return undefined;
}

export interface ContactRow {
  /** Índice da página em `sources`. */
  page: number;
  ident: string;
  designation: string;
  kind: ContactKind;
  /** Nomes dos conectores elétricos ("13-14"). */
  numbers: string;
  at: Point;
}

/** Sufixo da chave da imagem de contatos no mapa dos alvos dos textos ligados. */
export const CONTACT_KEY = '#contatos';

const ORDER: Record<ContactKind, number> = { NA: 0, NF: 1, CO: 2 };

/**
 * Contatos de cada principal: página → (ident da bobina → linhas). `isMain`
 * diz se o conector de rótulo da classe é a origem do sinal (a bobina).
 */
export function contactImages(sources: readonly RefSource[], isMain: (classId: string, connector: string) => boolean): Map<number, Map<string, ContactRow[]>> {
  const mains: { page: number; ident: string; label: string }[] = [];
  const contacts: (ContactRow & { label: string })[] = [];
  sources.forEach(({ scene }, page) => {
    if (!scene) return;
    const uses = labelUses(scene).filter((u) => u.type === 'electric-label');
    const textOf = (link: string | undefined, own: string) => {
      if (!link) return own;
      const cut = link.lastIndexOf('.');
      return uses.find((u) => u.ident === link.slice(0, cut) && u.key === link.slice(cut + 1))?.text ?? own;
    };
    for (const u of uses) {
      const item = scene.components.get(u.ident);
      if (!item) continue;
      const classId = item.object.objectRef ?? '';
      const label = normalizeLabel(textOf(u.link, u.text));
      if (!label) continue;
      const name = item.connectors.find((k) => k.key === u.key)?.name ?? '';
      if (!u.link && isMain(classId, name)) {
        mains.push({ page, ident: u.ident, label });
        continue;
      }
      const kind = contactKind(classId);
      if (!kind) continue;
      const numbers = item.connectors
        .filter((k) => k.type === 'electric')
        .map((k) => k.label?.text || item.symbol.connectors.find((c) => c.name === k.name)?.designation || k.name)
        .join('-');
      const b = item.bounds;
      contacts.push({ page, ident: u.ident, designation: item.object.dki?.designation?.value ?? '', kind, numbers, at: { x: b.x + b.w / 2, y: b.y + b.h / 2 }, label });
    }
  });
  const out = new Map<number, Map<string, ContactRow[]>>(sources.map((_, i) => [i, new Map()]));
  for (const m of mains) {
    const rows = contacts
      .filter((c) => c.label === m.label)
      .map(({ label: _, ...c }) => c)
      .sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.page - b.page || a.at.x - b.at.x || a.at.y - b.at.y);
    out.get(m.page)?.set(m.ident, rows);
  }
  return out;
}

/** Texto da imagem: uma linha por contato ("NA 13-14 /1.3"). */
export function contactImageText(rows: readonly ContactRow[], sources: readonly RefSource[], format: (v: RefValues) => string): string {
  if (!rows.length) return '—';
  return rows.map((r) => [r.kind, r.numbers, format(positionValues(sources[r.page] as RefSource, r.at))].filter(Boolean).join(' ')).join('\n');
}

/**
 * Caminhos de corrente da página (tecla N, 6.6): cada x com trecho vertical
 * de linha elétrica é um caminho; o número mostrado em cima dele é a coluna
 * das divisões em que ele cai (a mesma das imagens de contatos).
 */
export function currentPaths(scene: { items: readonly { kind: string }[] }): { x: number; top: number }[] {
  const tops = new Map<number, number>();
  for (const item of scene.items) {
    if (item.kind !== 'line') continue;
    const line = item as unknown as { type?: string; points: readonly Point[] };
    if (line.type !== 'electric') continue;
    for (let i = 1; i < line.points.length; i++) {
      const a = line.points[i - 1] as Point;
      const b = line.points[i] as Point;
      if (Math.abs(a.x - b.x) > 0.5 || Math.abs(a.y - b.y) < 1) continue;
      const x = Math.round(a.x);
      tops.set(x, Math.min(tops.get(x) ?? Infinity, a.y, b.y));
    }
  }
  return [...tops].map(([x, top]) => ({ x, top })).sort((a, b) => a.x - b.x);
}
