/**
 * Vista de uma janela de página (4.7): escala e deslocamento. A vista é um
 * valor imutável; as funções devolvem vistas novas.
 */
import type { Point, Rect } from './geometry.ts';

export interface View {
  /** Pixels (CSS) por unidade da página. */
  zoom: number;
  /** Ponto da página no canto superior esquerdo da janela. */
  x: number;
  y: number;
}

export interface ScreenSize {
  width: number;
  height: number;
}

/** Pixels por unidade em 100 %: 0,25 mm a 96 pontos por polegada. */
export const UNIT_PX = (0.25 / 25.4) * 96;
export const MIN_PERCENT = 10;
export const MAX_PERCENT = 3200;

export function percentOf(v: View): number {
  return (v.zoom / UNIT_PX) * 100;
}

function clampZoom(zoom: number): number {
  return Math.min(Math.max(zoom, (MIN_PERCENT / 100) * UNIT_PX), (MAX_PERCENT / 100) * UNIT_PX);
}

export function toPage(v: View, s: Point): Point {
  return { x: v.x + s.x / v.zoom, y: v.y + s.y / v.zoom };
}

export function toScreen(v: View, p: Point): Point {
  return { x: (p.x - v.x) * v.zoom, y: (p.y - v.y) * v.zoom };
}

/** Nova escala mantendo parado o ponto da página que está sob `screen`. */
export function zoomAt(v: View, screen: Point, zoom: number): View {
  const z = clampZoom(zoom);
  const p = toPage(v, screen);
  return { zoom: z, x: p.x - screen.x / z, y: p.y - screen.y / z };
}

/** Escala em porcentagem, em torno do centro da janela. */
export function withPercent(v: View, percent: number, size: ScreenSize): View {
  return zoomAt(v, { x: size.width / 2, y: size.height / 2 }, (percent / 100) * UNIT_PX);
}

/** Desloca a vista pelo arrasto da tela (em pixels). */
export function pan(v: View, dx: number, dy: number): View {
  return { ...v, x: v.x - dx / v.zoom, y: v.y - dy / v.zoom };
}

/** Vista que mostra o retângulo inteiro, centrado, com margem em pixels. */
export function fit(r: Rect, size: ScreenSize, margin = 24): View {
  const w = Math.max(size.width - 2 * margin, 1);
  const h = Math.max(size.height - 2 * margin, 1);
  const zoom = clampZoom(Math.min(w / Math.max(r.w, 1), h / Math.max(r.h, 1)));
  return { zoom, x: r.x + r.w / 2 - size.width / 2 / zoom, y: r.y + r.h / 2 - size.height / 2 / zoom };
}

/** Parte da página visível na janela. */
export function visibleRect(v: View, size: ScreenSize): Rect {
  return { x: v.x, y: v.y, w: size.width / v.zoom, h: size.height / v.zoom };
}
