/**
 * Tela do osciloscópio (9.4): a janela de tempo da varredura, os valores de
 * cada canal em divisões e o desenho em Canvas 2D. A grade tem 10 divisões
 * na largura e 8 na altura; o zero de cada canal fica no meio, deslocado
 * pela posição vertical.
 */
import type { ProbeRing } from '@sf/sim';
import { type ChannelSettings, DIV_X, DIV_Y, type ScopeSettings } from './settings.ts';

/** Coluna da sonda de cada canal; undefined sem sinal (canal 2 a 4 sem fonte). */
export type ChannelColumns = readonly (number | undefined)[];

export interface Sweep {
  /** Instantes das bordas esquerda e direita da tela (s). */
  t0: number;
  t1: number;
  /** Instante do disparo; ausente em rolagem (disparo desligado ou não encontrado). */
  trigger?: number;
}

/** Estado mostrado abaixo da tela. */
export type SweepState = 'waiting' | 'triggered' | 'roll' | 'searching';

/**
 * Janela da varredura. Com disparo, o cruzamento mais recente do nível no
 * canal 1 que já tem a tela inteira de pontos depois dele fica a `offset`
 * segundos da borda esquerda; sem disparo (ou sem cruzamento), a tela rola
 * e mostra os últimos `timebase` segundos.
 */
export function sweepOf(ring: ProbeRing, trigger: number | undefined, s: ScopeSettings): Sweep | undefined {
  const newest = ring.newest;
  if (newest === undefined) return undefined;
  if (s.trigger && trigger !== undefined) {
    const t = ring.trigger(trigger, s.level, s.rising, s.timebase - s.offset);
    if (t !== undefined) return { t0: t - s.offset, t1: t - s.offset + s.timebase, trigger: t };
  }
  return { t0: newest - s.timebase, t1: newest };
}

/** Valor do canal em divisões: inverte, tira a média (CA) e soma a posição. */
export function divisions(v: number, c: ChannelSettings, mean = 0): number {
  return ((c.invert ? -1 : 1) * (v - mean) + c.offset) / c.perDiv;
}

/** Intensidade do traço XYZ pelo canal 3: meia intensidade no zero, cheia a +2 divisões, apagado a -2. */
export function intensity(zDiv: number): number {
  return Math.min(1, Math.max(0, zDiv / 4 + 0.5));
}

const GRID = 'rgba(160, 160, 160, 0.35)';
const AXIS = 'rgba(190, 190, 190, 0.6)';
const MARK = 'rgba(230, 230, 230, 0.85)';
/** Pontos no máximo por figura XY; acima disso, pula linhas. */
const XY_POINTS = 4000;

/** Grade de 10 por 8 divisões com marcas de 0,2 divisão nos eixos centrais. */
function grid(g: CanvasRenderingContext2D, w: number, h: number): void {
  const dx = w / DIV_X;
  const dy = h / DIV_Y;
  g.lineWidth = 1;
  g.strokeStyle = GRID;
  g.beginPath();
  for (let i = 1; i < DIV_X; i++) g.moveTo(Math.round(i * dx) + 0.5, 0), g.lineTo(Math.round(i * dx) + 0.5, h);
  for (let j = 1; j < DIV_Y; j++) g.moveTo(0, Math.round(j * dy) + 0.5), g.lineTo(w, Math.round(j * dy) + 0.5);
  g.stroke();
  g.strokeStyle = AXIS;
  g.beginPath();
  const cx = Math.round(w / 2) + 0.5;
  const cy = Math.round(h / 2) + 0.5;
  for (let i = 1; i < DIV_X * 5; i++) g.moveTo(Math.round((i * dx) / 5) + 0.5, cy - 3), g.lineTo(Math.round((i * dx) / 5) + 0.5, cy + 3);
  for (let j = 1; j < DIV_Y * 5; j++) g.moveTo(cx - 3, Math.round((j * dy) / 5) + 0.5), g.lineTo(cx + 3, Math.round((j * dy) / 5) + 0.5);
  g.stroke();
}

/** Linhas da sonda que cobrem [t0, t1], com uma de cada lado para o traço chegar às bordas. */
function span(ring: ProbeRing, t0: number, t1: number): [number, number] {
  return [Math.max(0, ring.lowerBound(t0) - 1), Math.min(ring.length, ring.lowerBound(t1) + 1)];
}

/**
 * Traço Y-t com redução por coluna de pixel (primeiro, mínimo, máximo e
 * último de cada coluna), para a sonda poder ter mais pontos que a tela.
 */
function trace(g: CanvasRenderingContext2D, w: number, h: number, sw: Sweep, ring: ProbeRing, value: (i: number) => number): void {
  const [i0, i1] = span(ring, sw.t0, sw.t1);
  if (i1 - i0 < 1) return;
  const kx = w / (sw.t1 - sw.t0);
  const ky = h / DIV_Y;
  const y = (i: number) => h / 2 - value(i) * ky;
  g.beginPath();
  let col = Number.NaN;
  let first = 0;
  let lo = 0;
  let hi = 0;
  let last = 0;
  let x = 0;
  let started = false;
  const flush = () => {
    if (Number.isNaN(col)) return;
    const pts = lo === hi ? [first, last] : first <= last ? [first, lo, hi, last] : [first, hi, lo, last];
    for (const p of pts) {
      if (started) g.lineTo(x, p);
      else g.moveTo(x, p), (started = true);
    }
  };
  for (let i = i0; i < i1; i++) {
    const px = (ring.time(i) - sw.t0) * kx;
    const c = Math.round(px);
    const v = y(i);
    if (c !== col) {
      flush();
      col = c;
      x = px;
      first = lo = hi = last = v;
    } else {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
      last = v;
    }
  }
  flush();
  g.stroke();
}

export interface ScreenInput {
  settings: ScopeSettings;
  ring?: ProbeRing;
  columns: ChannelColumns;
}

/** Desenha a tela em `w` por `h` pixels (CSS) e diz o estado da varredura. */
export function drawScreen(g: CanvasRenderingContext2D, w: number, h: number, input: ScreenInput): SweepState {
  const { settings: s, ring, columns } = input;
  g.fillStyle = s.background;
  g.fillRect(0, 0, w, h);
  grid(g, w, h);
  const sw = ring ? sweepOf(ring, columns[0], s) : undefined;
  if (!ring || !sw) return 'waiting';
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  g.lineJoin = 'round';
  g.lineWidth = 1.5;
  const ch = s.channels;
  // Média do trecho na tela, para o acoplamento CA.
  const means = ch.map((c, k) => {
    const col = columns[k];
    return c.ac && col !== undefined ? (ring.mean(col, sw.t0, sw.t1) ?? 0) : 0;
  });
  const value = (k: number, i: number) => ring.value(columns[k] as number, i);
  const c1 = ch[0] as ChannelSettings;
  const c2 = ch[1] as ChannelSettings;
  const c3 = ch[2] as ChannelSettings;
  const has = (k: number) => columns[k] !== undefined;

  if (s.xy || s.xyz) {
    // XY: canal 1 na horizontal (10 divisões), canal 2 na vertical; XYZ: o canal 3 dá a intensidade.
    if (has(0) && has(1)) {
      const [i0, i1] = span(ring, sw.t0, sw.t1);
      const step = Math.max(1, Math.ceil((i1 - i0) / XY_POINTS));
      const px = (i: number) => w / 2 + divisions(value(0, i), c1, means[0]) * (w / DIV_X);
      const py = (i: number) => h / 2 - divisions(value(1, i), c2, means[1]) * (h / DIV_Y);
      if (s.xy) {
        g.strokeStyle = s.xyColor;
        g.beginPath();
        for (let i = i0; i < i1; i += step) i === i0 ? g.moveTo(px(i), py(i)) : g.lineTo(px(i), py(i));
        g.stroke();
      }
      if (s.xyz && has(2)) {
        g.strokeStyle = s.xyzColor;
        // Segmentos agrupados em 16 níveis de intensidade: um traço por nível.
        const levels = Array.from({ length: 17 }, () => [] as number[]);
        for (let i = i0 + step; i < i1; i += step) {
          const a = intensity(divisions(value(2, i), c3, means[2]));
          levels[Math.round(a * 16)]?.push(px(i - step), py(i - step), px(i), py(i));
        }
        levels.forEach((segs, n) => {
          if (!n || !segs.length) return;
          g.globalAlpha = n / 16;
          g.beginPath();
          for (let j = 0; j < segs.length; j += 4) g.moveTo(segs[j] as number, segs[j + 1] as number), g.lineTo(segs[j + 2] as number, segs[j + 3] as number);
          g.stroke();
        });
        g.globalAlpha = 1;
      }
    }
  } else {
    ch.forEach((c, k) => {
      if (!c.shown || !has(k)) return;
      g.strokeStyle = c.color;
      trace(g, w, h, sw, ring, (i) => divisions(value(k, i), c, means[k]));
    });
    // Soma: canal 1 + canal 2 na escala e na posição do canal 1.
    if (s.sum && has(0) && has(1)) {
      const sign = (c: ChannelSettings) => (c.invert ? -1 : 1);
      g.strokeStyle = s.sumColor;
      trace(g, w, h, sw, ring, (i) => (sign(c1) * (value(0, i) - (means[0] ?? 0)) + sign(c2) * (value(1, i) - (means[1] ?? 0)) + c1.offset) / c1.perDiv);
    }
  }
  g.restore();

  // Marcas do disparo: o instante na borda de cima e o nível na borda esquerda, na escala do canal 1.
  if (s.trigger && !(s.xy || s.xyz)) {
    g.fillStyle = MARK;
    const tx = (s.offset / s.timebase) * w;
    if (tx >= 0 && tx <= w) {
      g.beginPath();
      g.moveTo(tx - 5, 0);
      g.lineTo(tx + 5, 0);
      g.lineTo(tx, 7);
      g.fill();
    }
    const ty = h / 2 - divisions(s.level, c1, means[0]) * (h / DIV_Y);
    if (ty >= 0 && ty <= h) {
      g.beginPath();
      g.moveTo(0, ty - 5);
      g.lineTo(0, ty + 5);
      g.lineTo(7, ty);
      g.fill();
    }
  }
  if (!s.trigger) return 'roll';
  return sw.trigger !== undefined ? 'triggered' : 'searching';
}

/** Número com prefixo SI e três algarismos significativos, vírgula decimal: "500 µs", "2,5 V". */
export function formatSI(v: number, unit: string): string {
  if (!Number.isFinite(v) || Math.abs(v) < 1e-15) return `0 ${unit}`;
  const a = Math.abs(v);
  const prefixes: [number, string][] = [
    [1e-9, 'n'],
    [1e-6, 'µ'],
    [1e-3, 'm'],
    [1, ''],
    [1e3, 'k'],
  ];
  let [k, p] = prefixes[0] as [number, string];
  for (const [kk, pp] of prefixes) if (a >= kk * (1 - 1e-9)) [k, p] = [kk, pp];
  return `${String(Number((v / k).toPrecision(3))).replace('.', ',')} ${p}${unit}`;
}
