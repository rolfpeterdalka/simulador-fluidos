/**
 * GRAFCET da simulação (12.1): o modo da página (somente desenho, observação
 * ou controle), a compilação na partida (erros de sintaxe impedem simular,
 * 8.2 passo 2) e o estado recebido do worker, visto pelos símbolos: etapa
 * ativa, transição com condição verdadeira, ação ativa ou aguardando,
 * monitoramento (12.8) e o valor da variável de cada ação.
 */
import { grafcetProperties, type PageProperties } from '@sf/document';
import { ACTION, type ComponentItem, compilePage, hasGrafcet, PARTIAL, type PageEditor, plcOf, type Scene } from '@sf/editor';
import { blocking, type GrafcetFrame } from '@sf/grafcet';
import type { Values } from '@sf/symbols';
import type { GrafcetSpec } from './sim-protocol.ts';

export const GrafcetMode = { Drawing: 0, Observation: 1, Control: 2 } as const;
export type GrafcetMode = (typeof GrafcetMode)[keyof typeof GrafcetMode];

/** Cor da moldura da página na simulação (12.1): cinza, azul e vermelha. */
export const MODE_COLOR: Record<GrafcetMode, string> = { 0: '#8a8a8a', 1: '#2f6fd6', 2: '#d13438' };
/** Moldura do GRAFCET ligado a um CLP-GRAFCET (12.1, 12.7; cor: Modelo proposto, D108). */
export const PLC_COLOR = '#8a3ffc';

export interface GrafcetOptions {
  mode: GrafcetMode;
  monitoring: boolean;
  pause: boolean;
  sound: boolean;
}

/**
 * Opções da página (19.2) com o que ela herda (6.1: nós do projeto e opções
 * globais, já resolvidos em `props`); sem de onde herdar, os padrões de
 * 19.2: observação, monitoramento e pausa ligados, som desligado.
 */
export function grafcetOptions(props: PageProperties): GrafcetOptions {
  const p = grafcetProperties(props);
  if (p.inherit) return { mode: GrafcetMode.Observation, monitoring: true, pause: true, sound: false };
  const mode = p.mode === 0 || p.mode === 2 ? p.mode : GrafcetMode.Observation;
  return { mode, monitoring: p.enableMonitoring, pause: p.pauseOnActionFailed, sound: p.soundOnActionFailed };
}

export interface GrafcetSetup {
  options: GrafcetOptions;
  /** Ausente no modo somente desenho. */
  spec?: GrafcetSpec;
  /** Erros de sintaxe: a simulação não começa. */
  error?: string;
  /** Moldura de cada parcial, pelo nome. */
  frames: Map<string, string>;
  /** Ações pelo ident: o nome nos avisos e as opções de falha delas (12.8). */
  actions: Map<string, ActionInfo>;
  /** CLP-GRAFCET ligado (12.7): simulado isolado em qualquer modo, escrevendo nas saídas dele. */
  plc?: string;
}

export interface ActionInfo {
  label: string;
  pause: boolean;
  sound: boolean;
}

/** CLP-GRAFCET de outra página que lista esta entre as relacionadas (12.7), e o prefixo da página dele. */
export interface RelatedPlc {
  item: ComponentItem;
  prefix: string;
}

export interface SetupOptions {
  /** Prefixo dos idents da página no núcleo (simulação de várias páginas). */
  prefix?: string;
  /** Propriedades efetivas da página (6.1); padrão, as dela. */
  properties?: PageProperties;
  plc?: RelatedPlc;
  /** Índice da página na simulação. */
  page?: number;
}

/** O GRAFCET da página para a simulação; nada sem etapas. */
export function grafcetSetup(editor: PageEditor, opts: SetupOptions = {}): GrafcetSetup | undefined {
  const scene = editor.state.scene;
  if (!hasGrafcet(scene)) return undefined;
  const options = grafcetOptions(opts.properties ?? editor.state.page.properties);
  const frames = partialFrames(scene);
  const actions = actionInfo(scene);
  const own = plcOf(scene);
  const related = own ? undefined : opts.plc;
  const plc = own?.ident ?? related?.item.ident;
  const prefix = opts.prefix ?? '';
  if (options.mode === GrafcetMode.Drawing && !plc) return { options, frames, actions };
  const g = compilePage(scene, { monitoring: options.monitoring, ...(related ? { plc: related.item } : {}) });
  const errors = blocking(g.issues);
  if (errors.length) {
    const list = errors.slice(0, 8).map((e) => `${e.element}: ${e.message}`);
    const where = plc ? 'no CLP-GRAFCET' : options.mode === GrafcetMode.Control ? 'em controle' : 'em observação';
    return { options, frames, actions, ...(plc ? { plc } : {}), error: `Erros de sintaxe do GRAFCET impedem a simulação ${where} (12.4):\n${list.join('\n')}${errors.length > 8 ? '\n…' : ''}` };
  }
  const bindings = g.chart.externals.map((e) => {
    const b = g.bindings.get(e.key);
    if (!b) throw new Error(`variável externa sem lugar: ${e.key}`);
    return { ...b, component: (related ? related.prefix : prefix) + b.component };
  });
  const pauseOn = [...actions].flatMap(([id, a]) => (a.pause ? [id] : []));
  const control = !!plc || options.mode === GrafcetMode.Control;
  return { options, frames, actions, ...(plc ? { plc } : {}), spec: { page: opts.page ?? 0, chart: g.chart, control, bindings, pauseOnFailure: options.pause, pauseOn } };
}

const paramOf = (c: ComponentItem, ident: string) => c.object.parameters.find((p) => p.ident === ident)?.value ?? '';
const on = (v: string) => /^(true|1)$/i.test(v.trim());

/** Nome de cada ação nos avisos (a variável, ou o parcial forçado) e as opções de falha dela. */
function actionInfo(scene: Scene): Map<string, ActionInfo> {
  const out = new Map<string, ActionInfo>();
  for (const c of scene.components.values()) {
    if (c.object.objectRef !== ACTION) continue;
    const label = paramOf(c, 'var').trim() || paramOf(c, 'sub-grafcet').trim() || c.ident;
    out.set(c.ident, { label, pause: on(paramOf(c, 'pause_on_false')), sound: on(paramOf(c, 'sound_on_false')) });
  }
  return out;
}

function partialFrames(scene: Scene): Map<string, string> {
  const out = new Map<string, string>();
  for (const c of scene.components.values()) {
    if (c.object.objectRef !== PARTIAL) continue;
    const name = (c.object.parameters.find((p) => p.ident === 'name')?.value ?? '').trim().replace(/^G(?=.)/i, '');
    if (name && !out.has(name)) out.set(name, c.ident);
  }
  return out;
}

type Element = { kind: 'step' | 'transition' | 'action'; i: number };

/** Estado do GRAFCET recebido do worker, por elemento da página. */
export class GrafcetLive {
  readonly setup: GrafcetSetup;
  frame?: GrafcetFrame;
  readonly #index = new Map<string, Element>();

  constructor(setup: GrafcetSetup) {
    this.setup = setup;
    const chart = setup.spec?.chart;
    chart?.steps.forEach((s, i) => this.#index.set(s.id, { kind: 'step', i }));
    chart?.transitions.forEach((t, i) => this.#index.set(t.id, { kind: 'transition', i }));
    chart?.actions.forEach((a, i) => this.#index.set(a.id, { kind: 'action', i }));
  }

  get mode(): GrafcetMode {
    return this.setup.options.mode;
  }

  /** Cor da moldura da página (12.1). */
  get color(): string {
    return this.setup.plc ? PLC_COLOR : MODE_COLOR[this.mode];
  }

  /** Variáveis de animação do elemento (12.2). */
  values(ident: string): Values | undefined {
    const e = this.#index.get(ident);
    const f = this.frame;
    if (!e || !f) return undefined;
    switch (e.kind) {
      case 'step': {
        const active = f.steps[e.i] ?? 0;
        return (n) => (n === 'active' ? active : undefined);
      }
      case 'transition': {
        const cond = (f.transitions[e.i] ?? 0) & 1;
        return (n) => (n === 'cond' ? cond : undefined);
      }
      case 'action': {
        const bits = f.actions[e.i] ?? 0;
        const value = f.values[e.i] ?? Number.NaN;
        return (n) => (n === 'state' ? bits & 3 : n === 'monitor' ? (bits >> 2) & 3 : n === 'value' ? value : undefined);
      }
    }
  }

  /** Nome da envolvente ativa no canto de cada moldura de parcial (12.5, regra 10). */
  notes(scene: Scene): { at: { x: number; y: number }; text: string; color: string }[] {
    const f = this.frame;
    const chart = this.setup.spec?.chart;
    if (!f || !chart) return [];
    return chart.partials.flatMap((p, i) => {
      const label = f.enclosing[i];
      const frame = this.setup.frames.get(p.name);
      const item = frame ? scene.components.get(frame) : undefined;
      return label && item ? [{ at: { x: item.bounds.x + 3, y: item.bounds.y + 3 }, text: label, color: '#169c3c' }] : [];
    });
  }
}

let audio: AudioContext | undefined;

/** Aviso sonoro da falha de monitoramento (12.8): bipe sintetizado. */
export function beep(): void {
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.setValueAtTime(660, t + 0.18);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  } catch {
    // Sem áudio no ambiente: só o aviso escrito.
  }
}
