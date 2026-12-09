/**
 * Cotas (5.13): geometria e texto, comuns ao desenho, ao acerto do mouse e
 * aos limites. Medidas em unidades de 0,25 mm, como o resto do símbolo; o
 * valor automático é o comprimento (ou o ângulo) vezes a escala do objeto
 * e o fator de escala do desenho.
 */
import type { Shape } from './types.ts';

export type DimensionShape = Extract<Shape, { kind: 'dimension' }>;

interface P {
  x: number;
  y: number;
}

/** Desenho da cota: segmentos, setas (ponta e sentido), arco opcional e o texto. */
export interface DimensionLayout {
  segments: [P, P][];
  arrows: { at: P; dir: P }[];
  arc?: { cx: number; cy: number; r: number; from: number; to: number };
  text: { x: number; y: number; angle: number; value: string; align: 'center' | 'left' | 'right' };
}

/** Comprimento e largura da seta; avanço da linha de chamada além da de cota; folga até o objeto. */
export const DIM_ARROW = 8;
const DIM_ARROW_W = 2.8;
const DIM_OVER = 4;
const DIM_GAP = 2;
const DIM_TEXT_GAP = 2;
export const DIM_TEXT = 10;

const UNIT_MM: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4 };

export const LENGTH_UNITS = ['mm', 'cm', 'm', 'in'] as const;
export const ANGLE_UNITS = ['°', 'rad'] as const;

const pt = (s: DimensionShape, i: number): P => ({ x: s.points[2 * i] ?? 0, y: s.points[2 * i + 1] ?? 0 });
const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: P, b: P, k = 1): P => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const len = (a: P): number => Math.hypot(a.x, a.y);
const unit = (a: P): P => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l };
};
const TAU = 2 * Math.PI;
const norm = (a: number) => ((a % TAU) + TAU) % TAU;

/** Ângulo do texto para ficar legível (entre -90° e 90°), em radianos no sentido do Canvas. */
function upright(angle: number): number {
  let a = norm(angle);
  if (a > Math.PI / 2 && a <= (3 * Math.PI) / 2) a -= Math.PI;
  return a;
}

/** Arco da cota angular: do primeiro ao segundo raio pelo lado onde está o clique do texto. */
function angleArc(s: DimensionShape): { c: P; from: number; sweep: number } {
  const c = pt(s, 0);
  const a1 = Math.atan2(pt(s, 1).y - c.y, pt(s, 1).x - c.x);
  const a2 = Math.atan2(pt(s, 2).y - c.y, pt(s, 2).x - c.x);
  const at = Math.atan2(pt(s, 3).y - c.y, pt(s, 3).x - c.x);
  const sweep = norm(a2 - a1);
  return norm(at - a1) <= sweep ? { c, from: a1, sweep } : { c, from: a2, sweep: TAU - sweep };
}

/** Valor medido: comprimento em mm ou ângulo em graus, já com a escala do objeto e o fator. */
export function dimensionMeasure(s: DimensionShape, scale = 1): number {
  if (s.mode === 'angle') return (angleArc(s).sweep * 180) / Math.PI;
  const a = pt(s, 0);
  const b = pt(s, 1);
  const raw = s.mode === 'horizontal' ? Math.abs(b.x - a.x) : s.mode === 'vertical' ? Math.abs(b.y - a.y) : len(sub(b, a));
  return (raw / 4) * scale * (s.factor ?? 1);
}

/** Número com vírgula decimal. */
const decimal = (v: number, places: number) => v.toFixed(Math.max(0, Math.min(6, places))).replace('.', ',');

/** Texto da cota: o valor manual, ou o medido na unidade e com as casas pedidas. */
export function dimensionText(s: DimensionShape, scale = 1): string {
  if (s.mode === 'flag') return s.text ?? '';
  const u = s.unit ?? (s.mode === 'angle' ? '°' : 'mm');
  let value = s.text;
  if (value === undefined) {
    const m = dimensionMeasure(s, scale);
    const v = s.mode === 'angle' ? (u === 'rad' ? (m * Math.PI) / 180 : m) : m / (UNIT_MM[u] ?? 1);
    value = decimal(v, s.decimals ?? 1);
  }
  if (!s.showUnit) return value;
  return u === '°' ? `${value}°` : `${value} ${u}`;
}

export function dimensionLayout(s: DimensionShape, scale = 1): DimensionLayout {
  const value = dimensionText(s, scale);
  const size = s.size ?? DIM_TEXT;
  const segments: [P, P][] = [];
  const arrows: { at: P; dir: P }[] = [];
  /** Linha de chamada de `from` até `to`, com folga no objeto e avanço além da de cota. */
  const extension = (from: P, to: P) => {
    const d = sub(to, from);
    if (len(d) < DIM_GAP) return;
    const u = unit(d);
    segments.push([add(from, u, DIM_GAP), add(to, u, DIM_OVER)]);
  };
  /** Linha de cota entre a e b com setas para fora, prolongada até o texto quando ele fica de fora. */
  const dimLine = (a: P, b: P, t: P) => {
    const u = unit(sub(b, a));
    const s0 = (t.x - a.x) * u.x + (t.y - a.y) * u.y;
    const total = len(sub(b, a));
    const start = Math.min(0, s0);
    const end = Math.max(total, s0);
    segments.push([add(a, u, start), add(a, u, end)]);
    arrows.push({ at: a, dir: { x: -u.x, y: -u.y } }, { at: b, dir: u });
    return add(a, u, s0);
  };
  if (s.mode === 'horizontal' || s.mode === 'vertical' || s.mode === 'aligned') {
    const p1 = pt(s, 0);
    const p2 = pt(s, 1);
    const t = pt(s, 2);
    let a: P;
    let b: P;
    if (s.mode === 'horizontal') {
      a = { x: p1.x, y: t.y };
      b = { x: p2.x, y: t.y };
    } else if (s.mode === 'vertical') {
      a = { x: t.x, y: p1.y };
      b = { x: t.x, y: p2.y };
    } else {
      const u = unit(sub(p2, p1));
      const n = { x: -u.y, y: u.x };
      const o = (t.x - p1.x) * n.x + (t.y - p1.y) * n.y;
      a = add(p1, n, o);
      b = add(p2, n, o);
    }
    extension(p1, a);
    extension(p2, b);
    const at = dimLine(a, b, t);
    const angle = upright(Math.atan2(b.y - a.y, b.x - a.x) || 0);
    // O texto fica do lado de cima da linha (depois de endireitado).
    const up = { x: Math.sin(angle), y: -Math.cos(angle) };
    const c = add(at, up, DIM_TEXT_GAP + size / 2);
    return { segments, arrows, text: { x: c.x, y: c.y, angle, value, align: 'center' } };
  }
  if (s.mode === 'angle') {
    const { c, from, sweep } = angleArc(s);
    const t = pt(s, 3);
    const r = Math.max(len(sub(t, c)), DIM_ARROW * 2);
    for (const i of [1, 2]) {
      const p = pt(s, i);
      const d = len(sub(p, c));
      if (d < r) extension(p, add(c, unit(sub(p, c)), r));
    }
    const to = from + sweep;
    const tangent = (a: number, sign: number): P => ({ x: -Math.sin(a) * sign, y: Math.cos(a) * sign });
    arrows.push({ at: { x: c.x + r * Math.cos(from), y: c.y + r * Math.sin(from) }, dir: tangent(from, -1) }, { at: { x: c.x + r * Math.cos(to), y: c.y + r * Math.sin(to) }, dir: tangent(to, 1) });
    const mid = from + sweep / 2;
    const at = { x: c.x + (r + DIM_TEXT_GAP + size / 2) * Math.cos(mid), y: c.y + (r + DIM_TEXT_GAP + size / 2) * Math.sin(mid) };
    return { segments, arrows, arc: { cx: c.x, cy: c.y, r, from, to }, text: { x: at.x, y: at.y, angle: upright(mid + Math.PI / 2), value, align: 'center' } };
  }
  // Bandeira: seta na ponta, linha inclinada até o joelho e ombro horizontal com o texto em cima.
  const tip = pt(s, 0);
  const knee = pt(s, 1);
  const t = pt(s, 2);
  const right = t.x >= knee.x;
  const width = Math.max(value.length * size * 0.55, size);
  const end = { x: right ? Math.max(t.x, knee.x + width) : Math.min(t.x, knee.x - width), y: knee.y };
  segments.push([knee, tip], [knee, end]);
  arrows.push({ at: tip, dir: unit(sub(tip, knee)) });
  return { segments, arrows, text: { x: knee.x + (right ? DIM_TEXT_GAP : -DIM_TEXT_GAP), y: knee.y - DIM_TEXT_GAP - size / 2, angle: 0, value, align: right ? 'left' : 'right' } };
}

/** Triângulo da seta: ponta e os dois cantos da base. */
export function arrowHead(a: { at: P; dir: P }): [P, P, P] {
  const n = { x: -a.dir.y, y: a.dir.x };
  const base = add(a.at, a.dir, -DIM_ARROW);
  return [a.at, add(base, n, DIM_ARROW_W / 2), add(base, n, -DIM_ARROW_W / 2)];
}

/** Pontos que envolvem a cota (com o texto, aproximado pela altura e pelo número de letras). */
export function dimensionPoints(s: DimensionShape, scale = 1): P[] {
  const l = dimensionLayout(s, scale);
  const out: P[] = [];
  for (const [a, b] of l.segments) out.push(a, b);
  for (const a of l.arrows) out.push(...arrowHead(a));
  if (l.arc) {
    const { cx, cy, r, from, to } = l.arc;
    for (let i = 0; i <= 8; i++) {
      const a = from + ((to - from) * i) / 8;
      out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
  }
  const size = s.size ?? DIM_TEXT;
  const w = Math.max(l.text.value.length * size * 0.55, size * 0.5);
  const h = size;
  const cos = Math.cos(l.text.angle);
  const sin = Math.sin(l.text.angle);
  const x0 = l.text.align === 'left' ? 0 : l.text.align === 'right' ? -w : -w / 2;
  for (const [dx, dy] of [
    [x0, -h / 2],
    [x0 + w, -h / 2],
    [x0, h / 2],
    [x0 + w, h / 2],
  ] as [number, number][])
    out.push({ x: l.text.x + dx * cos - dy * sin, y: l.text.y + dx * sin + dy * cos });
  return out;
}
