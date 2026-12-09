/**
 * Painéis de osciloscópio abertos (9.4): qualquer número, de qualquer
 * simulação. Enquanto uma simulação tem painel aberto, a sonda rápida dela
 * fica ligada com o passo máximo de "base de tempo / 500" (o menor entre os
 * painéis dela); sem painel, desligada. Os ajustes voltam aos parâmetros do
 * componente ao fechar o painel, numa entrada de desfazer, e o painel fecha
 * quando a simulação termina.
 */
import { OSCILLOSCOPE_CLASS, type PageEditor, shortName } from '@sf/editor';
import { Store } from '../app/store.ts';
import type { SimulationController } from '../sim/controller.ts';
import type { SimulationSession } from '../sim/session.ts';
import type { ChannelColumns } from './screen.ts';
import { readSettings, type ScopeSettings, settingsRecipe } from './settings.ts';

/** Pontos da sonda por tela inteira. */
export const POINTS_PER_SCREEN = 500;

export interface ScopeWindow {
  readonly key: string;
  readonly session: SimulationSession;
  readonly editor: PageEditor;
  readonly ident: string;
  readonly settings: ScopeSettings;
  /** Ajustes ao abrir: ao fechar, só o que mudou volta ao componente. */
  readonly initial: ScopeSettings;
  /** Canto superior esquerdo do painel na janela (px). */
  readonly x: number;
  readonly y: number;
}

/** Osciloscópio de uma das páginas da simulação. */
export interface ScopeSource {
  editor: PageEditor;
  ident: string;
  /** A identificação dada pelo usuário, ou o ident. */
  name: string;
}

/** Os osciloscópios das páginas da simulação, pela ordem das páginas e dos idents. */
export function scopeSources(session: SimulationSession): ScopeSource[] {
  return session.pages.flatMap((editor) =>
    [...editor.state.scene.components.entries()]
      .filter(([, c]) => c.object.objectRef === OSCILLOSCOPE_CLASS)
      .map(([ident, c]) => ({ editor, ident, name: shortName(c.object, ident) })),
  );
}

/**
 * Colunas da sonda dos quatro canais: o canal 1 é o próprio osciloscópio;
 * os canais 2 a 4, o osciloscópio cuja identificação (ou ident) é o texto
 * do canal, sem diferenciar maiúsculas.
 */
export function channelColumns(session: SimulationSession, w: Pick<ScopeWindow, 'editor' | 'ident' | 'settings'>): ChannelColumns {
  const sources = scopeSources(session);
  return w.settings.channels.map((c, k) => {
    if (!k) return session.probeColumn(w.editor, w.ident);
    const name = c.source.toLowerCase();
    if (!name) return undefined;
    const src = sources.find((s) => s.name.toLowerCase() === name) ?? sources.find((s) => s.ident.toLowerCase() === name);
    return src ? session.probeColumn(src.editor, src.ident) : undefined;
  });
}

export class ScopeController {
  readonly windows = new Store<readonly ScopeWindow[]>([]);
  #next = 1;

  constructor(simulation: SimulationController) {
    // Simulação encerrada: os painéis dela fecham (e gravam os ajustes).
    simulation.sessions.subscribe(() => {
      const open = new Set(simulation.sessions.state.values());
      for (const w of this.windows.state) if (!open.has(w.session)) this.close(w.key);
    });
  }

  #find(key: string): ScopeWindow | undefined {
    return this.windows.state.find((w) => w.key === key);
  }

  #replace(next: ScopeWindow): void {
    this.windows.set(this.windows.state.map((w) => (w.key === next.key ? next : w)));
  }

  /** Clique no osciloscópio em simulação: abre o painel dele, ou traz o aberto para a frente. */
  open(session: SimulationSession, editor: PageEditor, ident: string): void {
    const same = this.windows.state.find((w) => w.session === session && w.editor === editor && w.ident === ident);
    if (same) {
      this.front(same.key);
      return;
    }
    const o = editor.state.scene.components.get(ident)?.object;
    if (!o) return;
    const settings = readSettings(o);
    const n = this.windows.state.length % 8;
    this.windows.set([...this.windows.state, { key: `scope-${this.#next++}`, session, editor, ident, settings, initial: settings, x: 120 + 28 * n, y: 110 + 28 * n }]);
    this.#probe(session);
  }

  /** Novos ajustes, ou uma mudança sobre os atuais (passos seguidos de um botão se somam). */
  update(key: string, change: ScopeSettings | ((current: ScopeSettings) => ScopeSettings)): void {
    const w = this.#find(key);
    if (!w) return;
    const settings = typeof change === 'function' ? change(w.settings) : change;
    this.#replace({ ...w, settings });
    if (settings.timebase !== w.settings.timebase) this.#probe(w.session);
  }

  move(key: string, x: number, y: number): void {
    const w = this.#find(key);
    if (w && (w.x !== x || w.y !== y)) this.#replace({ ...w, x, y });
  }

  /** O último da lista fica por cima. */
  front(key: string): void {
    const list = this.windows.state;
    const w = this.#find(key);
    if (w && list[list.length - 1] !== w) this.windows.set([...list.filter((x) => x !== w), w]);
  }

  close(key: string): void {
    const w = this.#find(key);
    if (!w) return;
    this.windows.set(this.windows.state.filter((x) => x !== w));
    const o = w.editor.state.scene.components.get(w.ident)?.object;
    const recipe = o ? settingsRecipe(o, w.initial, w.settings) : undefined;
    if (recipe) w.editor.apply('Osciloscópio', recipe);
    this.#probe(w.session);
  }

  /** Liga a sonda da simulação com o menor passo pedido pelos painéis dela, ou desliga. */
  #probe(session: SimulationSession): void {
    const mine = this.windows.state.filter((w) => w.session === session);
    session.setProbe(mine.length ? Math.min(...mine.map((w) => w.settings.timebase)) / POINTS_PER_SCREEN : undefined);
  }
}
