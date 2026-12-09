/**
 * Desenho dos instrumentos virtuais (9.2): os dois cabos, o mostrador com o
 * valor e as pontas. Grandezas de uma ponta desenham os dois cabos até ela,
 * como na prática.
 */
import type { Direction } from '@sf/symbols';
import type { Point, Rect } from '../geometry.ts';
import { DESCRIPTION_H, type InstrumentItem, jacks, type TipColor, tipsOf } from './instrument.ts';

const CABLE: Record<TipColor, string> = { red: '#d13438', black: '#242424' };
const CABLE_W = 1.1;
const TIP_R = 2;
const JACK_R = 1.6;
const BODY = '#f1f1ec';
const BODY_EDGE = '#3c3c3c';
const SCREEN = '#ffffff';
const SCREEN_EDGE = '#9a9a9a';
const VALUE_SIZE = 9;
const DESCRIPTION_SIZE = 7;

export interface InstrumentLook {
  text: string;
  /** Pixels do dispositivo por unidade. */
  k: number;
  /** Cor do contorno e da descrição (realce da seleção). */
  lit?: string;
  /** Deslocamento do mostrador (arrasto); as pontas ficam. */
  shift?: Point;
  /** Ponta seguindo o mouse (colocar ou arrastar uma ponta). */
  loose?: { which: TipColor; at: Point };
}

/** Cabo pendurado entre o borne e a ponta. */
function cable(g: CanvasRenderingContext2D, a: Point, b: Point, color: string, k: number): void {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const sag = Math.max(8, Math.min(50, d * 0.3));
  g.strokeStyle = color;
  g.lineWidth = Math.max(CABLE_W, 1 / k);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.bezierCurveTo(a.x, a.y + sag, b.x, b.y + sag, b.x, b.y);
  g.stroke();
}

function dot(g: CanvasRenderingContext2D, at: Point, r: number, fill: string, k: number, edge?: string): void {
  g.beginPath();
  g.arc(at.x, at.y, r, 0, 2 * Math.PI);
  g.fillStyle = fill;
  g.fill();
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = Math.max(0.4, 1 / k);
    g.stroke();
  }
}

function roundRect(g: CanvasRenderingContext2D, r: Rect, radius: number): void {
  g.beginPath();
  g.roundRect(r.x, r.y, r.w, r.h, radius);
}

/** Cor das setas de referência (8.7). */
const REFERENCE = '#0b3d91';
const OUTWARD: Record<Direction, Point> = { e: { x: 1, y: 0 }, w: { x: -1, y: 0 }, n: { x: 0, y: -1 }, s: { x: 0, y: 1 } };

function head(g: CanvasRenderingContext2D, tip: Point, ux: number, uy: number): void {
  const bx = tip.x - ux * 4;
  const by = tip.y - uy * 4;
  g.beginPath();
  g.moveTo(tip.x, tip.y);
  g.lineTo(bx - uy * 1.6, by + ux * 1.6);
  g.lineTo(bx + uy * 1.6, by - ux * 1.6);
  g.closePath();
  g.fill();
}

/**
 * Seta de referência de um instrumento elétrico (8.7): na tensão, um arco
 * da ponta vermelha para a preta (do potencial maior para o menor quando o
 * valor é positivo); na corrente, junto ao conector, entrando no componente
 * com a ponta vermelha e saindo com a preta. Valor negativo: o sentido real
 * é o contrário da seta.
 */
export function drawReferenceArrow(g: CanvasRenderingContext2D, item: InstrumentItem, k: number): void {
  const q = item.object.quantity;
  if (q !== 'voltage' && q !== 'current') return;
  g.save();
  g.strokeStyle = REFERENCE;
  g.fillStyle = REFERENCE;
  g.lineWidth = Math.max(0.8, 1 / k);
  g.setLineDash([]);
  if (q === 'voltage' && item.red && item.black) {
    const a = item.red.at;
    const b = item.black.at;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d >= 12) {
      const ux = (b.x - a.x) / d;
      const uy = (b.y - a.y) / d;
      // Arco para o lado esquerdo do caminho, afastado das pontas.
      const bulge = Math.min(30, d * 0.25);
      const c = { x: (a.x + b.x) / 2 + uy * bulge, y: (a.y + b.y) / 2 - ux * bulge };
      const from = { x: a.x + (c.x - a.x) * (4 / d), y: a.y + (c.y - a.y) * (4 / d) };
      const to = { x: b.x + (c.x - b.x) * (4 / d), y: b.y + (c.y - b.y) * (4 / d) };
      g.beginPath();
      g.moveTo(from.x, from.y);
      g.quadraticCurveTo(c.x, c.y, to.x, to.y);
      g.stroke();
      const tx = to.x - c.x;
      const ty = to.y - c.y;
      const tl = Math.hypot(tx, ty) || 1;
      head(g, to, tx / tl, ty / tl);
    }
  } else if (q === 'current') {
    const tip = item.red ?? item.black;
    const out = tip?.dir ? OUTWARD[tip.dir] : undefined;
    if (tip && out) {
      // Ao lado da linha, entre 5 e 15 unidades do conector.
      const side = { x: -out.y * 3, y: out.x * 3 };
      const near = { x: tip.at.x + out.x * 5 + side.x, y: tip.at.y + out.y * 5 + side.y };
      const far = { x: tip.at.x + out.x * 15 + side.x, y: tip.at.y + out.y * 15 + side.y };
      const [from, to] = item.red ? [far, near] : [near, far];
      g.beginPath();
      g.moveTo(from.x, from.y);
      g.lineTo(to.x, to.y);
      g.stroke();
      const sign = item.red ? -1 : 1;
      head(g, to, sign * out.x, sign * out.y);
    }
  }
  g.restore();
}

export function drawInstrument(g: CanvasRenderingContext2D, item: InstrumentItem, look: InstrumentLook): void {
  const { k, shift, loose } = look;
  const box = shift ? { ...item.box, x: item.box.x + shift.x, y: item.box.y + shift.y } : item.box;
  const jack = jacks(box);
  const single = tipsOf(item.object.quantity) === 1;
  const placed = (which: TipColor): Point | undefined => (loose?.which === which ? loose.at : item[which]?.at);
  // Uma ponta só: os dois cabos vão a ela, lado a lado.
  const shared = single ? (placed('red') ?? placed('black')) : undefined;
  g.save();
  g.lineCap = 'round';
  for (const which of ['black', 'red'] as const) {
    const at = shared ? { x: shared.x + (which === 'red' ? -0.8 : 0.8), y: shared.y } : placed(which);
    cable(g, jack[which], at ?? { x: jack[which].x + (which === 'red' ? -3 : 3), y: jack[which].y + 12 }, CABLE[which], k);
  }
  roundRect(g, box, 2);
  g.fillStyle = BODY;
  g.fill();
  g.strokeStyle = look.lit ?? BODY_EDGE;
  g.lineWidth = Math.max(0.7, 1 / k);
  g.stroke();
  const screen = { x: box.x + 3, y: box.y + 3, w: box.w - 6, h: box.h - 8 };
  g.fillStyle = SCREEN;
  g.fillRect(screen.x, screen.y, screen.w, screen.h);
  g.strokeStyle = SCREEN_EDGE;
  g.lineWidth = Math.max(0.4, 1 / k);
  g.strokeRect(screen.x, screen.y, screen.w, screen.h);
  g.font = `${VALUE_SIZE}px Arial, sans-serif`;
  const width = g.measureText(look.text).width;
  const fit = width > screen.w - 3 ? (VALUE_SIZE * (screen.w - 3)) / width : VALUE_SIZE;
  if (fit !== VALUE_SIZE) g.font = `${fit}px Arial, sans-serif`;
  g.fillStyle = '#111111';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(look.text, screen.x + screen.w / 2, screen.y + screen.h / 2 + 0.5);
  for (const which of ['red', 'black'] as const) dot(g, jack[which], JACK_R, CABLE[which], k);
  const description = item.object.showDescription ? item.object.description : undefined;
  if (description) {
    g.font = `${DESCRIPTION_SIZE}px Arial, sans-serif`;
    g.fillStyle = look.lit ?? '#000000';
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.fillText(description, box.x, box.y - (DESCRIPTION_H - DESCRIPTION_SIZE) / 2, box.w * 1.5);
  }
  for (const which of ['red', 'black'] as const) {
    const at = placed(which);
    if (at) dot(g, at, TIP_R, CABLE[which], k, '#ffffff');
  }
  g.restore();
}
