/**
 * Comandos de desenho (5.11): cada um entra num modo que só desenha e volta
 * à seleção depois de um elemento; escolhido com Shift, o modo fica até Esc.
 *
 * - Linha, retângulo e imagem: dois pontos (dois cliques, ou arrastar).
 * - Círculo: centro e um ponto do contorno. Elipse: centro e o canto do
 *   retângulo envolvente (raios paralelos aos eixos).
 * - Polilinha: um clique por vértice; dois cliques no mesmo ponto terminam.
 * - Texto: um clique põe a caixa e abre a edição dela.
 *
 * Os pontos encaixam nos conectores próximos e na grade; Ctrl desliga os
 * encaixes (5.10). Esc desfaz o elemento em curso; sem nenhum, sai do modo.
 */
import type { Shape } from '@sf/symbols';
import type { Point } from '../geometry.ts';
import { type GraphicKind, withStroke } from '../graphics/graphic.ts';
import { snapPoint, type SnapResult } from './snaps.ts';
import { DRAG_PX, HIT_PX, type Overlay, type PointerInput, type Tool, type ToolHost } from './tool.ts';

/** Raio de encaixe, em unidades da página. */
const snapRadius = (host: ToolHost) => (2 * HIT_PX) / host.state.view.zoom;

/** Ponto do mouse com os encaixes ligados (5.10); Ctrl desliga todos. */
export function drawSnap(host: ToolHost, e: PointerInput): SnapResult {
  const p = host.toPage(e.screen);
  if (e.ctrl) return { at: p };
  return snapPoint(host.state.scene, p, snapRadius(host), host.snapGrid, host.snaps);
}

export function drawPoint(host: ToolHost, e: PointerInput): Point {
  return drawSnap(host, e).at;
}

/** Alvo do mouse com a marca do encaixe e, com a opção, o raio. */
export function snapOverlay(host: ToolHost, e: PointerInput, s: SnapResult): Pick<Overlay, 'target' | 'snapRadius'> {
  return {
    target: { at: s.at, ok: true, ...(s.kind ? { snap: s.kind } : {}) },
    ...(host.showSnapRadius && !e.ctrl ? { snapRadius: { at: host.toPage(e.screen), r: snapRadius(host) } } : {}),
  };
}

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

/** Elemento do tipo dado pelos pontos (unidades da página); nada se não tiver tamanho. */
export function shapeFrom(kind: GraphicKind, points: readonly Point[], src = ''): Shape | undefined {
  const pts = points.filter((p, i) => i === 0 || !same(p, points[i - 1] as Point));
  const [a, b] = pts;
  if (!a || !b) return undefined;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  switch (kind) {
    case 'line':
      return { kind: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    case 'rect':
    case 'image': {
      if (!dx || !dy) return undefined;
      const r = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(dx), h: Math.abs(dy) };
      return kind === 'rect' ? { kind: 'rect', ...r } : { kind: 'image', ...r, src };
    }
    case 'circle':
      return { kind: 'circle', cx: a.x, cy: a.y, r: Math.hypot(dx, dy) };
    case 'ellipse':
      return dx && dy ? { kind: 'ellipse', cx: a.x, cy: a.y, rx: Math.abs(dx), ry: Math.abs(dy) } : undefined;
    case 'polyline':
      return { kind: 'polyline', points: pts.flatMap((p) => [p.x, p.y]) };
  }
}

export interface DrawOptions {
  /** Shift ao escolher o comando: o modo fica até ser desligado. */
  sticky?: boolean;
  /** Imagem: endereço de dados (embutida) ou caminho (vinculada). */
  src?: string;
}

export class DrawTool implements Tool {
  readonly #host: ToolHost;
  readonly #kind: GraphicKind;
  readonly #options: DrawOptions;
  #points: Point[] = [];
  /** Onde o botão desceu no primeiro ponto (arrastar em vez de dois cliques). */
  #press?: Point;
  /** Último evento do mouse, para a marca do encaixe na prévia. */
  #last?: PointerInput;

  constructor(host: ToolHost, kind: GraphicKind, options: DrawOptions = {}) {
    this.#host = host;
    this.#kind = kind;
    this.#options = options;
    host.setCursor('crosshair');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const p = drawPoint(this.#host, e);
    this.#last = e;
    if (this.#kind === 'polyline') {
      const last = this.#points.at(-1);
      if (last && same(last, p)) {
        if (this.#points.length >= 2) this.#finish();
        return;
      }
      this.#points.push(p);
      this.#preview(p);
      return;
    }
    if (this.#points.length === 0) {
      this.#points = [p];
      this.#press = e.screen;
      return;
    }
    this.#points.push(p);
    this.#finish();
  }

  move(e: PointerInput): void {
    this.#last = e;
    this.#preview(drawPoint(this.#host, e));
  }

  up(e: PointerInput): void {
    const press = this.#press;
    this.#press = undefined;
    if (this.#kind === 'polyline' || !press || this.#points.length !== 1) return;
    // Soltar perto de onde desceu é um clique: o segundo ponto vem no próximo.
    if (Math.hypot(e.screen.x - press.x, e.screen.y - press.y) < DRAG_PX) return;
    this.#points.push(drawPoint(this.#host, e));
    this.#finish();
  }

  cancel(): boolean {
    if (this.#points.length) {
      this.#points = [];
      this.#host.setOverlay({});
      return true;
    }
    this.#leave();
    return true;
  }

  #shape(points: readonly Point[]): Shape | undefined {
    const s = shapeFrom(this.#kind, points, this.#options.src);
    return s && withStroke(s, this.#host.strokeStyle);
  }

  #preview(p: Point): void {
    const shape = this.#points.length ? this.#shape([...this.#points, p]) : undefined;
    const e = this.#last;
    const marks = e ? snapOverlay(this.#host, e, drawSnap(this.#host, e)) : { target: { at: p, ok: true } };
    this.#host.setOverlay({ ...marks, ...(shape ? { shape } : {}) });
  }

  #finish(): void {
    const shape = this.#shape(this.#points);
    this.#points = [];
    this.#host.setOverlay({});
    if (shape) this.#host.addGraphic(shape);
    if (!this.#options.sticky) this.#leave();
  }

  #leave(): void {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
  }
}

/** Texto (5.11): um clique põe a caixa; a edição dela abre em seguida. */
export class TextTool implements Tool {
  readonly #host: ToolHost;

  constructor(host: ToolHost) {
    this.#host = host;
    host.setCursor('crosshair');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const at = drawPoint(this.#host, e);
    this.cancel();
    this.#host.placeText(at);
  }

  move(e: PointerInput): void {
    this.#host.setOverlay(snapOverlay(this.#host, e, drawSnap(this.#host, e)));
  }

  up(): void {}

  cancel(): boolean {
    const h = this.#host;
    h.setOverlay({});
    h.setCursor('default');
    h.done();
    return true;
  }
}
