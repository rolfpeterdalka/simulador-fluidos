/**
 * Decoração automática dos contatos (10.4, D144): o contato simples (NA,
 * NF, comutador sem acionamento desenhado) ganha o símbolo do acionamento
 * da origem do rótulo dele — relé com retardo na ligação ou no desligamento,
 * pressostato ou marca de régua de distância (fim de curso pelo cilindro).
 * A origem é achada pelo texto do rótulo na página, sem diferenciar
 * maiúsculas. Também diz se o NA acionado por marca já está acionado na
 * posição inicial do cilindro ("NA atuado como NF", Aparência).
 */
import { DISTANCE_RULE, modelValues, normalizeLabel } from '@sf/circuit';
import { labelUses } from '../couplings/labels.ts';
import { rulerMarks } from '../couplings/ruler.ts';
import type { Scene } from '../scene.ts';
import { contactKind } from './contacts.ts';

export type Decoration = 'delayOn' | 'delayOff' | 'pressure' | 'mechanical';

export interface ContactDecoration {
  decoration: Decoration;
  /** NA acionado por marca que já cobre a posição inicial do cilindro. */
  restActuated: boolean;
}

/** Contatos simples: os que não desenham acionamento próprio. */
const SIMPLE = /\.(Make|Break|Changeover)Switch(FS4)?$/;

function decorationOf(classId: string): Decoration | undefined {
  if (/DelayOn/i.test(classId)) return 'delayOn';
  if (/DelayOff/i.test(classId)) return 'delayOff';
  if (/(Pressure|Vacuum)Switch/i.test(classId)) return 'pressure';
  return undefined;
}

/** Posição inicial do cilindro (mm), pelo `xStart`. */
function startOf(scene: Scene, cylinder: string | undefined): number {
  const c = cylinder ? scene.components.get(cylinder) : undefined;
  const v = c ? modelValues(c.ident, c.object, true).params.xStart : undefined;
  return v === undefined ? 0 : v * 1000;
}

export function contactDecorations(scene: Scene): Map<string, ContactDecoration> {
  const origins = new Map<string, { decoration: Decoration; rest: boolean }>();
  for (const u of labelUses(scene)) {
    if (!u.text) continue;
    const item = scene.components.get(u.ident);
    const classId = item?.object.objectRef ?? '';
    const key = normalizeLabel(u.text);
    const d = decorationOf(classId);
    if (d && !SIMPLE.test(classId)) origins.set(key, { decoration: d, rest: false });
  }
  // Marcas das réguas: fim de curso; acionada em repouso se a faixa cobre a posição inicial.
  for (const [ident, r] of scene.rulers) {
    const o = scene.components.get(ident)?.object;
    if (!o || o.objectRef !== DISTANCE_RULE) continue;
    const x0 = startOf(scene, r.cylinder);
    for (const m of rulerMarks(o)) {
      if (!m.text || m.start < 0) continue;
      const end = m.end >= m.start ? m.end : m.start;
      const rest = x0 >= m.start - 0.5 && x0 <= end + 0.5;
      const key = normalizeLabel(m.text);
      origins.set(key, { decoration: 'mechanical', rest: rest || (origins.get(key)?.rest ?? false) });
    }
  }
  const out = new Map<string, ContactDecoration>();
  if (!origins.size) return out;
  for (const u of labelUses(scene)) {
    const classId = scene.components.get(u.ident)?.object.objectRef ?? '';
    if (!u.text || !SIMPLE.test(classId)) continue;
    const o = origins.get(normalizeLabel(u.text));
    if (o) out.set(u.ident, { decoration: o.decoration, restActuated: o.rest && contactKind(classId) === 'NA' });
  }
  return out;
}
