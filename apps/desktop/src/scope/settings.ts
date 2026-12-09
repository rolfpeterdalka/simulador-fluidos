/**
 * Ajustes do painel do osciloscópio (9.4), lidos dos parâmetros do
 * componente (Anexo A) e gravados de volta ao fechar o painel. A escala
 * vertical é por divisão (8 na altura); a base de tempo é a tela inteira
 * (10 divisões). As cores são inteiros com o vermelho no byte baixo.
 */
import type { ComponentObject } from '@sf/document';
import { type PageEditor, type ParamField, parameterFields, parseField, parseNumber, writeParameter } from '@sf/editor';

type Recipe = Parameters<PageEditor['apply']>[1];

export const DIV_X = 10;
export const DIV_Y = 8;
export const CHANNELS = 4;

export interface ChannelSettings {
  shown: boolean;
  invert: boolean;
  /** Acoplamento CA: tira o valor médio do trecho na tela. */
  ac: boolean;
  /** Volts por divisão. */
  perDiv: number;
  /** Posição vertical (V somados ao sinal). */
  offset: number;
  color: string;
  /** Canais 2 a 4: identificação do osciloscópio de onde vem a tensão. */
  source: string;
}

export interface ScopeSettings {
  /** Tempo na tela inteira (s). */
  timebase: number;
  /** Posição horizontal: o disparo fica `offset` segundos à direita da borda esquerda. */
  offset: number;
  channels: ChannelSettings[];
  trigger: boolean;
  level: number;
  rising: boolean;
  sum: boolean;
  xy: boolean;
  xyz: boolean;
  background: string;
  sumColor: string;
  xyColor: string;
  xyzColor: string;
}

const SUFFIX = ['', '2', '3', '4'];

/** Parâmetro do Anexo A de cada ajuste do canal k (0 a 3). */
const channelParams = (k: number) => ({
  shown: `draw_ch${k + 1}`,
  invert: `invert_ch${k + 1}`,
  ac: `ac_coupling_ch${k + 1}`,
  perDiv: `range_y${SUFFIX[k]}`,
  offset: `position_y${SUFFIX[k]}`,
  color: `color_ch${k + 1}`,
  source: `CH${k + 1}`,
});

/** Inteiro de cor (vermelho no byte baixo) em "#rrggbb". */
export function colorOf(n: number): string {
  const v = Math.max(0, Math.round(n)) & 0xffffff;
  const hex = (x: number) => x.toString(16).padStart(2, '0');
  return `#${hex(v & 255)}${hex((v >> 8) & 255)}${hex((v >> 16) & 255)}`;
}

/** "#rrggbb" no inteiro de cor do parâmetro. */
export function colorNumber(css: string): number {
  const v = Number.parseInt(css.slice(1, 7), 16) || 0;
  return ((v >> 16) & 255) | (((v >> 8) & 255) << 8) | ((v & 255) << 16);
}

/** Sequência 1-2-5 de `from` a `to` (inclusive). */
function steps(from: number, to: number): number[] {
  const out: number[] = [];
  for (let e = -9; e <= 3; e++) {
    for (const m of [1, 2, 5]) {
      const v = Number((m * 10 ** e).toPrecision(3));
      if (v >= from * (1 - 1e-9) && v <= to * (1 + 1e-9)) out.push(v);
    }
  }
  return out;
}

/** Segundos por divisão oferecidos (1 µs a 10 s). */
export const TIME_STEPS = steps(1e-6, 10);
/** Volts por divisão oferecidos (1 mV a 200 V). */
export const VOLT_STEPS = steps(1e-3, 200);

/** Posição do valor na lista (a mais próxima, em escala logarítmica). */
export function nearestStep(list: readonly number[], v: number): number {
  let best = 0;
  for (let i = 1; i < list.length; i++) if (Math.abs(Math.log((list[i] as number) / v)) < Math.abs(Math.log((list[best] as number) / v))) best = i;
  return best;
}

function fieldsOf(o: ComponentObject): Map<string, ParamField> {
  return new Map(parameterFields([o]).map((f) => [f.ident, f]));
}

export function readSettings(o: ComponentObject): ScopeSettings {
  const fields = fieldsOf(o);
  const text = (id: string) => fields.get(id)?.value ?? '';
  const num = (id: string, fallback: number) => parseNumber(text(id)) ?? fallback;
  const bool = (id: string) => text(id) === 'true';
  const positive = (v: number, fallback: number) => (Math.abs(v) > 0 ? Math.abs(v) : fallback);
  return {
    timebase: positive(num('range_x', 0.1), 0.1),
    offset: num('position_x', 0),
    channels: Array.from({ length: CHANNELS }, (_, k) => {
      const p = channelParams(k);
      return {
        shown: bool(p.shown),
        invert: bool(p.invert),
        ac: bool(p.ac),
        perDiv: positive(num(p.perDiv, 10), 10),
        offset: num(p.offset, 0),
        color: colorOf(num(p.color, 0xffffff)),
        source: k ? text(p.source).trim() : '',
      };
    }),
    trigger: bool('trigger_active'),
    level: num('trigger_value', 0),
    rising: text('trigger_mode') !== 'Falling',
    sum: bool('draw_add'),
    xy: bool('draw_xy'),
    xyz: bool('draw_xyz'),
    background: colorOf(num('color_bg', 0)),
    sumColor: colorOf(num('color_add', 255)),
    xyColor: colorOf(num('color_xy', 42495)),
    xyzColor: colorOf(num('color_xyz', 16776960)),
  };
}

/** Texto de cada parâmetro do ajuste, como o diálogo de propriedades gravaria. */
function texts(s: ScopeSettings): Map<string, string> {
  const out = new Map<string, string>();
  const b = (v: boolean) => (v ? 'true' : 'false');
  out.set('range_x', String(s.timebase));
  out.set('position_x', String(s.offset));
  s.channels.forEach((c, k) => {
    const p = channelParams(k);
    out.set(p.shown, b(c.shown));
    out.set(p.invert, b(c.invert));
    out.set(p.ac, b(c.ac));
    out.set(p.perDiv, String(c.perDiv));
    out.set(p.offset, String(c.offset));
    out.set(p.color, String(colorNumber(c.color)));
    if (k) out.set(p.source, c.source);
  });
  out.set('trigger_active', b(s.trigger));
  out.set('trigger_value', String(s.level));
  out.set('trigger_mode', s.rising ? 'Rising' : 'Falling');
  out.set('draw_add', b(s.sum));
  out.set('draw_xy', b(s.xy));
  out.set('draw_xyz', b(s.xyz));
  out.set('color_bg', String(colorNumber(s.background)));
  out.set('color_add', String(colorNumber(s.sumColor)));
  out.set('color_xy', String(colorNumber(s.xyColor)));
  out.set('color_xyz', String(colorNumber(s.xyzColor)));
  return out;
}

/** Receita que grava os ajustes que mudaram desde `before`; undefined se nada mudou. */
export function settingsRecipe(o: ComponentObject, before: ScopeSettings, after: ScopeSettings): Recipe | undefined {
  const fields = fieldsOf(o);
  const old = texts(before);
  const writes: { ident: string; parsed: { value: string; unit?: string } }[] = [];
  for (const [ident, text] of texts(after)) {
    if (old.get(ident) === text) continue;
    const f = fields.get(ident);
    const parsed = f ? parseField(f, text) : undefined;
    if (parsed?.ok) writes.push({ ident, parsed: { value: parsed.value, ...(parsed.unit !== undefined ? { unit: parsed.unit } : {}) } });
  }
  if (!writes.length) return undefined;
  return (page) => {
    for (const w of writes) writeParameter(page, [o.ident], w.ident, w.parsed);
  };
}
