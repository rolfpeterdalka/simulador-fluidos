/**
 * Selecionar e mover (5.1): clique seleciona, Ctrl+clique alterna, arrastar
 * em área livre abre o retângulo de seleção, arrastar um objeto move a
 * seleção na grade (Ctrl desliga a grade, Shift copia). Sobre um conector
 * livre ou uma derivação, arrastar liga (5.2); sobre uma linha, move o
 * segmento (5.5). Um conector já ligado seleciona a linha dele. Ao mover,
 * conectores que ficam alinhados com os de outros objetos mostram linhas de
 * alinhamento e o objeto encaixa nelas (5.10). O mostrador de um
 * instrumento virtual fica por cima de tudo; as pontas do instrumento
 * selecionado se arrastam (9.2). Um componente solto sobre um diagrama de
 * estados não se move: abre a escolha das grandezas dele (9.3). O texto de
 * um rótulo de ligação se escolhe com um clique (as setas o movem) e se
 * arrasta sozinho (10.6).
 */
import { distance, type Point, rectFrom, snap } from '../geometry.ts';
import { type ConnectorRef, linkLabelAt } from '../couplings/labels.ts';
import { diagramAt, endAt, itemAt, itemsInRect, lineAt } from '../hit.ts';
import { instrumentAt, TIP_GRAB, tipAt } from '../instruments/instrument.ts';
import { TipTool } from './instrument.ts';
import { acceptsLine, linesAt, type PlacedItem, type Scene, withDescendants } from '../scene.ts';
import { linkTargets } from '../text/textbox.ts';
import { ConnectTool } from './connect.ts';
import { PoseTool } from './pose.ts';
import { SegmentTool } from './segment.ts';
import { DRAG_PX, HIT_PX, type PointerInput, type Tool, type ToolHost } from './tool.ts';

export { DRAG_PX, HIT_PX };

/** Distância, em pixels, para o objeto encaixar no alinhamento de conectores (5.10). */
const ALIGN_PX = 6;

interface Alignment {
  /** Conectores e derivações que se movem. */
  moving: Point[];
  /** Os que ficam. */
  others: Point[];
}

type Mode =
  | { kind: 'idle' }
  | { kind: 'press'; start: Point; screen: Point; anchor: Point; only?: string }
  | { kind: 'drag'; start: Point; anchor: Point; align: Alignment }
  | { kind: 'rubber'; start: Point; add: boolean }
  | { kind: 'link'; ref: ConnectorRef; start: Point; screen: Point; moved: boolean };

function alignmentOf(scene: Scene, selection: ReadonlySet<string>): Alignment {
  const moved = new Set<string>();
  for (const id of selection) {
    const item = scene.byIdent.get(id);
    if (item) for (const x of withDescendants(item)) moved.add(x);
  }
  const moving: Point[] = [];
  const others: Point[] = [];
  for (const e of scene.ends.values()) (moved.has(e.object) ? moving : others).push(e.at);
  return { moving, others };
}

/** Linhas de alinhamento: para cada ponto que se move, o mais perto alinhado em x e em y. */
function guidesOf(a: Alignment, dx: number, dy: number): [Point, Point][] {
  const out: [Point, Point][] = [];
  for (const m of a.moving) {
    const p = { x: m.x + dx, y: m.y + dy };
    let vx: Point | undefined;
    let hy: Point | undefined;
    for (const o of a.others) {
      if (Math.abs(o.x - p.x) < 1e-6 && (!vx || Math.abs(o.y - p.y) < Math.abs(vx.y - p.y))) vx = o;
      if (Math.abs(o.y - p.y) < 1e-6 && (!hy || Math.abs(o.x - p.x) < Math.abs(hy.x - p.x))) hy = o;
    }
    if (vx && Math.abs(vx.y - p.y) > 1e-6) out.push([p, vx]);
    if (hy && Math.abs(hy.x - p.x) > 1e-6) out.push([p, hy]);
  }
  return out;
}

/** Deslocamento do texto de um rótulo: unidades inteiras, sem grade. */
const linkDelta = (a: Point, b: Point) => ({ dx: Math.round(b.x - a.x), dy: Math.round(b.y - a.y) });

export class SelectTool implements Tool {
  readonly #host: ToolHost;
  #mode: Mode = { kind: 'idle' };

  constructor(host: ToolHost) {
    this.#host = host;
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const h = this.#host;
    const p = h.toPage(e.screen);
    const { scene, selection } = h.state;
    const tol = HIT_PX / h.state.view.zoom;
    if (h.locked) return this.#selectOnly(e, p, tol);
    if (h.poseMode) {
      const target = itemAt(scene, p, tol);
      if (target && selection.has(target.ident) && (target.kind === 'component' || target.kind === 'text')) {
        h.setTool(new PoseTool(h, h.poseMode, target, p));
        return;
      }
    }
    const tip = e.ctrl ? undefined : tipAt(scene, p, Math.max(tol, TIP_GRAB), (i) => selection.has(i.ident));
    if (tip) {
      h.setTool(new TipTool(h, tip.item.object, tip.which, e.screen));
      return;
    }
    const instrument = instrumentAt(scene, p, 0);
    if (instrument) {
      if (e.ctrl) return this.#toggle(instrument.ident);
      return this.#press(e, p, instrument.ident, { x: instrument.object.x1, y: instrument.object.y1 });
    }
    const link = e.ctrl || h.protectConnectorTexts ? undefined : linkLabelAt(scene, p, tol);
    if (link) {
      const ref = { ident: link.item.ident, key: link.connector.key };
      h.focusLink(ref);
      this.#mode = { kind: 'link', ref, start: p, screen: e.screen, moved: false };
      return;
    }
    const end = endAt(scene, p, tol);
    if (end) {
      const lines = linesAt(scene, end.key);
      if (end.junction) {
        if (e.ctrl) return this.#toggle(end.object);
        if (!selection.has(end.object) && acceptsLine(scene, end)) {
          h.setTool(new ConnectTool(h, { kind: 'end', end }, e.screen, () => h.setSelection([end.object])));
          return;
        }
        return this.#press(e, p, end.object, end.at);
      }
      if (lines.length === 0) {
        h.setTool(new ConnectTool(h, { kind: 'end', end }, e.screen, () => h.setSelection([end.object])));
        return;
      }
      return e.ctrl ? this.#toggle(lines[0] as string) : h.setSelection(lines);
    }
    const line = lineAt(scene, p, tol);
    if (line) {
      if (e.ctrl) return this.#toggle(line.item.ident);
      const chain = !selection.has(line.item.ident);
      h.setTool(new SegmentTool(h, line, e.screen, chain, () => h.setSelection([line.item.ident])));
      return;
    }
    const item = this.#owner(itemAt(scene, p, tol));
    const diagram = item ? undefined : diagramAt(scene, p);
    if (diagram) {
      if (e.ctrl) return this.#toggle(diagram.ident);
      return this.#press(e, p, diagram.ident, { x: diagram.object.x1, y: diagram.object.y1 });
    }
    if (!item) {
      if (!e.ctrl) h.setSelection([]);
      this.#mode = { kind: 'rubber', start: p, add: e.ctrl };
      return;
    }
    if (e.ctrl) return this.#toggle(item.ident);
    this.#press(e, p, item.ident, { x: item.object.x1, y: item.object.y1 });
  }

  /** Com "proteger textos de conectores" (5.10), o texto ligado a um símbolo vale pelo símbolo. */
  #owner(item: PlacedItem | undefined): PlacedItem | undefined {
    const h = this.#host;
    if (!h.protectConnectorTexts || item?.kind !== 'text') return item;
    const { scene } = h.state;
    for (const target of linkTargets(item.object)) {
      const owner = scene.byIdent.get(target.split('.')[0] ?? target);
      if (owner && (owner.kind === 'component' || owner.kind === 'group') && !scene.frozen.has(owner.ident)) return owner;
    }
    return item;
  }

  /** Circuito protegido (11.2): clicar seleciona (Ctrl alterna) e o laço seleciona; nada se move nem se liga. */
  #selectOnly(e: PointerInput, p: Point, tol: number): void {
    const h = this.#host;
    const { scene } = h.state;
    const ident = lineAt(scene, p, tol)?.item.ident ?? itemAt(scene, p, tol)?.ident ?? diagramAt(scene, p)?.ident;
    if (ident) return e.ctrl ? this.#toggle(ident) : h.setSelection([ident]);
    if (!e.ctrl) h.setSelection([]);
    this.#mode = { kind: 'rubber', start: p, add: e.ctrl };
  }

  move(e: PointerInput): void {
    const h = this.#host;
    const p = h.toPage(e.screen);
    let m = this.#mode;
    if (m.kind === 'idle') {
      const tol = HIT_PX / h.state.view.zoom;
      const end = endAt(h.state.scene, p, tol);
      h.setCursor(end && acceptsLine(h.state.scene, end) ? 'crosshair' : linkLabelAt(h.state.scene, p, tol) ? 'move' : 'default');
      return;
    }
    if (m.kind === 'link') {
      if (!m.moved && distance(e.screen, m.screen) < DRAG_PX) return;
      this.#mode = { ...m, moved: true };
      h.setOverlay({ link: { ...m.ref, ...linkDelta(m.start, p) } });
      h.setCursor('move');
      return;
    }
    if (m.kind === 'rubber') {
      h.setOverlay({ rubber: rectFrom(m.start, p) });
      return;
    }
    if (m.kind === 'press') {
      if (distance(e.screen, m.screen) < DRAG_PX) return;
      m = this.#mode = { kind: 'drag', start: m.start, anchor: m.anchor, align: alignmentOf(h.state.scene, h.state.selection) };
    }
    const d = this.#delta(m, p, e.ctrl);
    const guides = e.ctrl ? [] : guidesOf(m.align, d.dx, d.dy);
    const drop = e.shift ? undefined : this.#diagramDrop(p);
    h.setOverlay({
      drag: { ...d, copy: e.shift },
      ...(e.shift || drop ? {} : h.movePreview(d.dx, d.dy)),
      ...(guides.length && !drop ? { guides } : {}),
      ...(drop ? { diagramDrop: drop.diagram } : {}),
    });
    h.setCursor(e.shift || drop ? 'copy' : 'move');
  }

  up(e: PointerInput): void {
    const h = this.#host;
    const m = this.#mode;
    this.#mode = { kind: 'idle' };
    h.setOverlay({});
    h.setCursor('default');
    if (m.kind === 'press' && m.only) h.setSelection([m.only]);
    if (m.kind === 'link' && m.moved) {
      const d = linkDelta(m.start, h.toPage(e.screen));
      h.moveLink(m.ref, d.dx, d.dy);
    }
    if (m.kind === 'rubber') {
      const inside = itemsInRect(h.state.scene, rectFrom(m.start, h.toPage(e.screen))).map((i) => i.ident);
      h.setSelection(m.add ? [...h.state.selection, ...inside] : inside);
    }
    if (m.kind === 'drag') {
      const drop = e.shift ? undefined : this.#diagramDrop(h.toPage(e.screen));
      if (drop) {
        h.request({ kind: 'diagram-traces', ...drop });
        return;
      }
      const { dx, dy } = this.#delta(m, h.toPage(e.screen), e.ctrl);
      if (dx === 0 && dy === 0) return;
      if (e.shift) h.copySelection(dx, dy);
      else h.moveSelection(dx, dy);
    }
  }

  cancel(): boolean {
    if (this.#mode.kind === 'idle') return false;
    this.#mode = { kind: 'idle' };
    this.#host.setOverlay({});
    this.#host.setCursor('default');
    return true;
  }

  /** Um componente com modelo arrastado sozinho sobre um diagrama de estados (9.3). */
  #diagramDrop(p: Point): { diagram: string; component: string } | undefined {
    const { scene, selection } = this.#host.state;
    if (selection.size !== 1) return undefined;
    const [component] = selection as Iterable<string>;
    const item = component === undefined ? undefined : scene.byIdent.get(component);
    if (item?.kind !== 'component' || item.graphic || !item.object.objectRef) return undefined;
    const diagram = diagramAt(scene, p);
    return diagram ? { diagram: diagram.ident, component: item.ident } : undefined;
  }

  #toggle(ident: string): void {
    const next = new Set(this.#host.state.selection);
    if (!next.delete(ident)) next.add(ident);
    this.#host.setSelection(next);
  }

  /** Botão pressionado sobre um objeto: seleciona e prepara o arrasto. */
  #press(e: PointerInput, p: Point, ident: string, anchor: Point): void {
    const h = this.#host;
    const selection = h.state.selection;
    const wasSelected = selection.has(ident);
    if (!wasSelected) h.setSelection([ident]);
    this.#mode = { kind: 'press', start: p, screen: e.screen, anchor, ...(wasSelected && selection.size > 1 ? { only: ident } : {}) };
  }

  /**
   * Deslocamento do arrasto: o canto do objeto agarrado vai para a grade e,
   * perto de um alinhamento de conectores, encaixa nele; Ctrl desliga os dois (5.10).
   */
  #delta(m: { start: Point; anchor: Point; align: Alignment }, p: Point, free: boolean): { dx: number; dy: number } {
    const raw = { dx: p.x - m.start.x, dy: p.y - m.start.y };
    if (free) return raw;
    const g = this.#host.grid;
    let dx = snap(m.anchor.x + raw.dx, g) - m.anchor.x;
    let dy = snap(m.anchor.y + raw.dy, g) - m.anchor.y;
    const tol = ALIGN_PX / this.#host.state.view.zoom;
    let ex: number | undefined;
    let ey: number | undefined;
    for (const a of m.align.moving) {
      for (const o of m.align.others) {
        const x = o.x - (a.x + dx);
        const y = o.y - (a.y + dy);
        if (Math.abs(x) <= tol && (ex === undefined || Math.abs(x) < Math.abs(ex))) ex = x;
        if (Math.abs(y) <= tol && (ey === undefined || Math.abs(y) < Math.abs(ey))) ey = y;
      }
    }
    dx += ex ?? 0;
    dy += ey ?? 0;
    return { dx, dy };
  }
}
