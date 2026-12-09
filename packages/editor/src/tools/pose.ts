/**
 * Modos de rotação e de escala (5.8). Arrastar um objeto selecionado gira em
 * passos de 15° em torno do eixo dele, mostrando o ângulo e linhas
 * auxiliares; ou muda a escala em passos de 0,25 pela borda (um eixo) ou
 * pelo canto (os dois) agarrado. Shift deixa contínuo; passar do centro para
 * o outro lado espelha. Com vários selecionados, cada um muda em torno do
 * próprio eixo.
 */
import { apply, invert, type Point } from '../geometry.ts';
import { normalAngle, type Pose, poseOf } from '../placement.ts';
import type { ComponentItem, TextItem } from '../scene.ts';
import { formatValue } from '../properties/params.ts';
import type { PointerInput, PoseMode, Tool, ToolHost } from './tool.ts';

export const ROTATE_STEP = 15;
export const SCALE_STEP = 0.25;

type Posable = ComponentItem | TextItem;

const sizeOf = (i: Posable) => (i.kind === 'text' ? i.size : { width: i.symbol.width, height: i.symbol.height });
const degrees = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

/** Escala em passos (Shift: contínua), sem chegar a zero. */
export function stepScale(v: number, free: boolean): number {
  if (free) return Math.abs(v) < 0.05 ? Math.sign(v || 1) * 0.05 : Number(v.toFixed(3));
  const s = Math.round(v / SCALE_STEP) * SCALE_STEP;
  return s === 0 ? Math.sign(v || 1) * SCALE_STEP : s;
}

export class PoseTool implements Tool {
  readonly #host: ToolHost;
  readonly #mode: PoseMode;
  readonly #item: Posable;
  readonly #center: Point;
  readonly #press: Point;
  /** Ponto agarrado nas unidades do objeto, a partir do centro (escala). */
  readonly #local: Point;
  readonly #axes: { x: boolean; y: boolean };
  readonly #items: Posable[];
  #poses = new Map<string, Pose>();

  constructor(host: ToolHost, mode: PoseMode, item: Posable, press: Point) {
    this.#host = host;
    this.#mode = mode;
    this.#item = item;
    this.#press = press;
    const size = sizeOf(item);
    this.#center = apply(item.matrix, { x: size.width / 2, y: size.height / 2 });
    const l = apply(invert(item.matrix), press);
    this.#local = { x: l.x - size.width / 2, y: l.y - size.height / 2 };
    const rx = Math.abs(this.#local.x) / Math.max(size.width / 2, 1e-9);
    const ry = Math.abs(this.#local.y) / Math.max(size.height / 2, 1e-9);
    this.#axes = rx > 0.5 && ry > 0.5 ? { x: true, y: true } : { x: rx >= ry, y: ry > rx };
    const { scene, selection } = host.state;
    this.#items = [...selection].map((id) => scene.byIdent.get(id)).filter((i): i is Posable => i?.kind === 'component' || i?.kind === 'text');
    host.setCursor(mode === 'rotate' ? 'grabbing' : 'move');
  }

  down(): void {}

  move(e: PointerInput): void {
    const p = this.#host.toPage(e.screen);
    if (this.#mode === 'rotate') this.#rotate(p, e.shift);
    else this.#scale(p, e.shift);
  }

  #rotate(p: Point, free: boolean): void {
    const start = this.#item.object.rotation ?? 0;
    const raw = start + degrees(this.#center, p) - degrees(this.#center, this.#press);
    const target = normalAngle(free ? Math.round(raw * 10) / 10 : Math.round(raw / ROTATE_STEP) * ROTATE_STEP);
    const delta = target - start;
    this.#poses = new Map(this.#items.map((i) => [i.ident, { ...poseOf(i.object), rotation: normalAngle((i.object.rotation ?? 0) + delta) }]));
    const c = this.#center;
    const r = Math.max(Math.hypot(p.x - c.x, p.y - c.y), 12);
    const a = (target * Math.PI) / 180;
    const guides: [Point, Point][] = [
      [c, { x: c.x + r, y: c.y }],
      [c, { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }],
    ];
    this.#host.setOverlay({ ...this.#host.posePreview(this.#poses), guides, label: { at: p, text: `${formatValue(target)}°` } });
  }

  #scale(p: Point, free: boolean): void {
    const l = apply(invert(this.#item.matrix), p);
    const size = sizeOf(this.#item);
    const now = { x: l.x - size.width / 2, y: l.y - size.height / 2 };
    const ratio = (axis: 'x' | 'y') => (this.#axes[axis] && Math.abs(this.#local[axis]) > 1e-9 ? now[axis] / this.#local[axis] : 1);
    const base = poseOf(this.#item.object);
    const sx = this.#axes.x ? stepScale(base.scaleX * ratio('x'), free) : base.scaleX;
    const sy = this.#axes.y ? stepScale(base.scaleY * ratio('y'), free) : base.scaleY;
    const fx = sx / base.scaleX;
    const fy = sy / base.scaleY;
    this.#poses = new Map(
      this.#items.map((i) => {
        const o = poseOf(i.object);
        return [i.ident, { ...o, scaleX: this.#axes.x ? stepScale(o.scaleX * fx, true) : o.scaleX, scaleY: this.#axes.y ? stepScale(o.scaleY * fy, true) : o.scaleY }];
      }),
    );
    const text = this.#axes.x && this.#axes.y ? `${formatValue(sx)} × ${formatValue(sy)}` : `×${formatValue(this.#axes.x ? sx : sy)}`;
    this.#host.setOverlay({ ...this.#host.posePreview(this.#poses), guides: [[this.#center, p]], label: { at: p, text } });
  }

  up(): void {
    const h = this.#host;
    h.setOverlay({});
    if (this.#poses.size) h.setPoses(this.#mode === 'rotate' ? 'Girar' : 'Escalar', this.#poses);
    h.setCursor('default');
    h.done();
  }

  cancel(): boolean {
    this.#host.setOverlay({});
    this.#host.setCursor('default');
    this.#host.done();
    return true;
  }
}
