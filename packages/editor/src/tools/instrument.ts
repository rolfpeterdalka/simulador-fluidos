/**
 * Instrumentos virtuais (9.2). Inserir: o clique põe o mostrador; depois
 * cada ponta vai num conector ou numa linha válidos (a linha dá a
 * extremidade aceita mais perto); tensão e diferença de pressão pedem a
 * segunda ponta. Recolocar ou arrastar uma ponta usa o mesmo alvo. Esc
 * cancela sem mudar nada.
 */
import type { InstrumentObject, InstrumentQuantity } from '@sf/document';
import { type Point, snap } from '../geometry.ts';
import { endAt, lineAt } from '../hit.ts';
import { defaultQuantity, INSTRUMENT_H, INSTRUMENT_W, type TipColor, tipsOf, tipTarget } from '../instruments/instrument.ts';
import { DRAG_PX, HIT_PX, type PointerInput, type Tool, type ToolHost } from './tool.ts';

/** Alvo da ponta sob o mouse, com o realce de 5.2 (proibido quando não serve). */
function targetAt(h: ToolHost, screen: Point, q: InstrumentQuantity | undefined, other?: string) {
  const p = h.toPage(screen);
  const tol = HIT_PX / h.state.view.zoom;
  const scene = h.state.scene;
  return tipTarget(
    scene,
    p,
    q,
    (x) => lineAt(scene, x, tol)?.item,
    (x) => endAt(scene, x, tol),
    other,
  );
}

/** Mostrador centrado no ponto, com o canto na grade. */
function displayAt(h: ToolHost, screen: Point): Point {
  const p = h.toPage(screen);
  return { x: snap(p.x - INSTRUMENT_W / 2, h.grid), y: snap(p.y - INSTRUMENT_H / 2, h.grid) };
}

export class InsertInstrumentTool implements Tool {
  readonly #host: ToolHost;
  #object: InstrumentObject;
  /** Ponta sendo colocada; ausente, o mostrador. */
  #which: TipColor | undefined;

  constructor(host: ToolHost, ident: string, quantity: InstrumentQuantity | undefined) {
    this.#host = host;
    this.#object = { kind: 'instrument', ident, x1: 0, y1: 0, ...(quantity ? { quantity } : {}), extra: [] };
    host.setCursor('crosshair');
  }

  down(e: PointerInput): void {
    if (e.button !== 0) return;
    const h = this.#host;
    if (!this.#which) {
      const at = displayAt(h, e.screen);
      this.#object = { ...this.#object, x1: at.x, y1: at.y };
      this.#which = 'red';
      this.#show(e.screen);
      return;
    }
    const other = this.#which === 'black' ? this.#object.red : undefined;
    const t = targetAt(h, e.screen, this.#object.quantity, other);
    if (!t?.ok) return;
    const quantity = this.#object.quantity ?? defaultQuantity(t.end.type);
    this.#object = { ...this.#object, [this.#which]: t.end.key, ...(quantity ? { quantity } : {}) };
    if (this.#which === 'red' && tipsOf(quantity) === 2) {
      this.#which = 'black';
      this.#show(e.screen);
      return;
    }
    h.setOverlay({});
    h.setCursor('default');
    h.done();
    h.addInstrument(this.#object);
  }

  move(e: PointerInput): void {
    this.#show(e.screen);
  }

  up(): void {}

  cancel(): boolean {
    this.#host.setOverlay({});
    this.#host.setCursor('default');
    this.#host.done();
    return true;
  }

  #show(screen: Point): void {
    const h = this.#host;
    if (!this.#which) {
      const at = displayAt(h, screen);
      h.setOverlay({ instrument: { object: { ...this.#object, x1: at.x, y1: at.y } } });
      return;
    }
    const other = this.#which === 'black' ? this.#object.red : undefined;
    const t = targetAt(h, screen, this.#object.quantity, other);
    h.setCursor(t ? (t.ok ? 'crosshair' : 'not-allowed') : 'crosshair');
    h.setOverlay({
      instrument: { object: this.#object, loose: { which: this.#which, at: t?.ok ? t.end.at : h.toPage(screen) } },
      ...(t ? { target: { at: t.end.at, ok: t.ok } } : {}),
    });
  }
}

/**
 * Uma ponta de um instrumento existente seguindo o mouse: arrastada (solta
 * ao soltar o botão) ou recolocada pelo diálogo (presa no próximo clique).
 * Fora de um alvo válido, nada muda.
 */
export class TipTool implements Tool {
  readonly #host: ToolHost;
  readonly #object: InstrumentObject;
  readonly #which: TipColor;
  /** Ponto do botão pressionado, no arrasto. */
  readonly #press: Point | undefined;
  #moved = false;

  constructor(host: ToolHost, object: InstrumentObject, which: TipColor, press?: Point) {
    this.#host = host;
    this.#object = object;
    this.#which = which;
    this.#press = press;
    if (!press) this.#show(undefined);
  }

  down(e: PointerInput): void {
    if (e.button !== 0 || this.#press) return;
    this.#drop(e.screen);
  }

  move(e: PointerInput): void {
    if (this.#press && !this.#moved && Math.hypot(e.screen.x - this.#press.x, e.screen.y - this.#press.y) < DRAG_PX) return;
    this.#moved = true;
    this.#show(e.screen);
  }

  up(e: PointerInput): void {
    if (!this.#press) return;
    if (this.#moved) this.#drop(e.screen);
    else this.#finish();
  }

  cancel(): boolean {
    this.#finish();
    return true;
  }

  #other(): string | undefined {
    return tipsOf(this.#object.quantity) === 2 ? this.#object[this.#which === 'red' ? 'black' : 'red'] : undefined;
  }

  #drop(screen: Point): void {
    const t = targetAt(this.#host, screen, this.#object.quantity, this.#other());
    if (!this.#press && !t?.ok) return;
    this.#finish();
    if (t?.ok && t.end.key !== this.#object[this.#which]) {
      const quantity = this.#object.quantity ?? defaultQuantity(t.end.type);
      this.#host.setInstrumentTip(this.#object.ident, this.#which, t.end.key, quantity);
    }
  }

  #finish(): void {
    this.#host.setOverlay({});
    this.#host.setCursor('default');
    this.#host.done();
  }

  #show(screen: Point | undefined): void {
    const h = this.#host;
    const t = screen ? targetAt(h, screen, this.#object.quantity, this.#other()) : undefined;
    h.setCursor(t && !t.ok ? 'not-allowed' : 'crosshair');
    const { [this.#which]: _, ...rest } = this.#object;
    const at = t?.ok ? t.end.at : screen ? h.toPage(screen) : undefined;
    h.setOverlay({
      instrument: { ident: this.#object.ident, object: rest as InstrumentObject, ...(at ? { loose: { which: this.#which, at } } : {}) },
      ...(t ? { target: { at: t.end.at, ok: t.ok } } : {}),
    });
  }
}
