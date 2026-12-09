/**
 * Controle de jogo durante a simulação (8.5): enquanto houver simulação
 * aberta e atribuições, lê o primeiro controle ligado a cada quadro de tela
 * e escreve nas variáveis. Eixo em parâmetro de valor: ajuste como o do
 * controle deslizante (volta ao documento ao parar, 8.6), só quando muda
 * mais que 0,1 % da faixa da reta. Botão (ou eixo além da metade) em
 * acionamento: pulsante segura enquanto apertado; com trava e seletor
 * avançam a cada aperto. Variável que não existe na simulação ou que não é
 * ajustável gera aviso (8.8) uma vez e é ignorada.
 */
import { type PageEditor } from '@sf/editor';
import type { App } from '../app/app.ts';
import type { SimulationSession } from '../sim/session.ts';
import { axisToValue, componentVariables, firstPad, type GamepadBinding, type GamepadVariable, inputPosition, type PadReading } from './gamepad.ts';

/** Onde a variável está numa simulação: a página e o que ela é. */
interface Target {
  session: SimulationSession;
  page: number;
  variable: GamepadVariable;
}

export class GamepadRunner {
  readonly #app: App;
  #frame?: number;
  /** Último valor escrito (ou estado do botão) por atribuição e simulação. */
  readonly #last = new WeakMap<SimulationSession, Map<string, number>>();
  readonly #warned = new WeakMap<SimulationSession, Set<string>>();

  constructor(app: App) {
    this.#app = app;
    const update = () => this.#update();
    app.simulation.sessions.subscribe(update);
    app.settings.state.subscribe(update);
  }

  #update(): void {
    const wanted = this.#app.simulation.sessions.state.size > 0 && this.#app.settings.value.gamepad.some((b) => b.input) && typeof requestAnimationFrame === 'function';
    if (wanted && this.#frame === undefined) this.#frame = requestAnimationFrame(() => this.#tick());
    else if (!wanted && this.#frame !== undefined) {
      cancelAnimationFrame(this.#frame);
      this.#frame = undefined;
    }
  }

  /** A variável na simulação: primeiro na página ativa, depois nas outras dela. */
  #resolve(session: SimulationSession, b: GamepadBinding): Target | undefined {
    const dot = b.variable.indexOf('.');
    const ident = b.variable.slice(0, dot);
    const active = this.#app.editor;
    const pages: PageEditor[] = active && session.pageOf(active) >= 0 ? [active, ...session.pages.filter((p) => p !== active)] : [...session.pages];
    for (const editor of pages) {
      const item = editor.state.scene.components.get(ident);
      if (!item) continue;
      const variable = componentVariables(item).find((v) => v.variable === b.variable);
      if (variable) return { session, page: session.pageOf(editor), variable };
      this.#warn(session, b, `Controle de jogo: ${b.variable} (${b.alias}) não é ajustável na simulação e foi ignorada (8.5).`);
      return undefined;
    }
    return undefined;
  }

  #warn(session: SimulationSession, b: GamepadBinding, message: string): void {
    let set = this.#warned.get(session);
    if (!set) {
      set = new Set();
      this.#warned.set(session, set);
    }
    if (set.has(b.alias)) return;
    set.add(b.alias);
    session.warn([message]);
  }

  #tick(): void {
    this.#frame = undefined;
    const pad = firstPad();
    if (pad) {
      const sessions = new Set(this.#app.simulation.sessions.state.values());
      for (const session of sessions) if (session.state.state.status !== 'building') this.#apply(session, pad);
    }
    this.#update();
  }

  #apply(session: SimulationSession, pad: PadReading): void {
    let last = this.#last.get(session);
    if (!last) {
      last = new Map();
      this.#last.set(session, last);
    }
    for (const b of this.#app.settings.value.gamepad) {
      if (!b.input) continue;
      const pos = inputPosition(pad, b.input);
      if (pos === undefined) continue;
      const t = this.#resolve(session, b);
      if (!t) continue;
      const k = { page: t.page, ident: t.variable.ident, param: t.variable.param };
      const key = `${b.alias}\u0000${b.variable}`;
      const before = last.get(key);
      if (t.variable.kind === 'value') {
        const value = b.input.kind === 'axis' ? axisToValue(pos, b) : pos > 0.5 ? b.line.y2 : b.line.y1;
        const span = Math.abs(b.line.y2 - b.line.y1) || 1;
        if (before !== undefined && Math.abs(value - before) <= span * 1e-3) continue;
        last.set(key, value);
        // A primeira leitura não mexe no circuito: só a partir do primeiro movimento.
        if (before !== undefined) session.adjust(k, value);
        continue;
      }
      const pressed = pos > 0.5 ? 1 : 0;
      if (pressed === before) continue;
      last.set(key, pressed);
      if (before === undefined && !pressed) continue;
      if (t.variable.kind === 'momentary') session.hold(k, pressed === 1);
      else if (pressed) {
        if (t.variable.kind === 'latching') session.hold(k, session.value(k) === 0);
        else session.press(t.page, t.variable.ident, { kind: 'selector', param: t.variable.param, positions: t.variable.positions ?? 2, ...(t.variable.first !== undefined ? { first: t.variable.first } : {}) }, { shift: false, ctrl: false });
      }
    }
  }
}
