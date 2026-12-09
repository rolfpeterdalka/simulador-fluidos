/**
 * Uma simulação em andamento (8.1): as páginas simuladas, o worker com o
 * laço (8.4), o quadro mais recente visto da página (8.7) e os acionamentos
 * do usuário (8.5). Os ajustes de controles deslizantes voltam ao documento
 * ao parar (8.6); o resto volta ao estado normal sozinho, porque o
 * documento não muda durante a simulação. As grandezas dos diagramas de
 * estados ficam no registro de amostras (9.3); as tensões dos osciloscópios,
 * na sonda rápida, ligada enquanto houver painel aberto (9.4). As falhas da
 * configuração escolhida e os reparos ficam em `faults` (11.3); o estado do
 * GRAFCET simulado, em `grafcet` (12).
 */
import wasmUrl from '@sf/sim/wasm/sf_core.wasm?url';
import { getClass } from '@sf/catalog';
import { ERROR_MODE, FrameView, type Translation } from '@sf/circuit';
import type { FailureConfiguration } from '@sf/document';
import { type Actuation, type DiagramData, FlowBelt, type PageEditor } from '@sf/editor';
import { ProbeRing, SampleLog } from '@sf/sim';
import { Store } from '../app/store.ts';
import { FaultTracker } from './faults.ts';
import { beep, GrafcetLive, type GrafcetSetup } from './grafcet.ts';
import type { BuildStage, FromSimWorker, StartMode, ToSimWorker } from './sim-protocol.ts';

export type SimStatus = 'building' | 'running' | 'paused';

export interface SessionState {
  status: SimStatus;
  /** Etapa da construção, enquanto constrói (8.1). */
  stage?: BuildStage;
  /** Tempo simulado (s). */
  time: number;
  /** Porcentagem do tempo real atingida (8.3); ausente pausada. */
  realtime?: number;
  /** Avisos do núcleo: os da construção e os da simulação (8.8). */
  warnings: readonly string[];
  /** Falha numérica (8.8); some no próximo comando. */
  error?: string;
}

/** Componente da página `page` e um parâmetro dele. */
export interface ParamKey {
  page: number;
  ident: string;
  param: string;
}

/** Parâmetro ajustado na simulação, em SI, para gravar de volta (8.6). */
export interface Adjustment extends ParamKey {
  value: number;
}

export interface Modifiers {
  shift: boolean;
  ctrl: boolean;
}

const keyOf = (k: ParamKey) => `${k.page}\u0000${k.ident}\u0000${k.param}`;

export class SimulationSession {
  readonly state = new Store<SessionState>({ status: 'building', time: 0, warnings: [] });
  /** Conta os quadros: as janelas das páginas redesenham a cada um. */
  readonly frames = new Store(0);
  readonly pages: readonly PageEditor[];
  readonly translation: Translation;
  view?: FrameView;
  /** Grandezas observadas pelos diagramas, desde o início ou o último Redefinir (9.3). */
  log?: SampleLog;
  /** Linhas recentes da sonda rápida dos osciloscópios (9.4). */
  probe?: ProbeRing;
  /** Defeitos, reparos e marcas de resultado (11.3). */
  readonly faults: FaultTracker;
  /** GRAFCET de cada página (12), pelo índice da página. */
  readonly grafcets: readonly (GrafcetLive | undefined)[];
  /** Páginas dos GRAFCET simulados, na ordem do worker. */
  readonly #grafcetPages: number[];
  readonly #worker: Worker;
  /** Fases da esteira de cada página (8.7). */
  readonly #belts = new Map<PageEditor, FlowBelt>();
  readonly #values = new Map<string, number>();
  readonly #adjusted = new Map<string, Adjustment>();
  /** Pulsantes fixados com Shift: um clique simples solta (8.5). */
  readonly #fixed = new Set<string>();
  /** Pulsantes segurados com Ctrl: soltam juntos quando a tecla sobe. */
  #ctrlHeld: ParamKey[] = [];
  /** Pulsante segurado pelo botão do mouse. */
  #pressed?: ParamKey;
  #ended = false;
  readonly #onFail: (message: string) => void;

  /** `onFail`: a construção falhou, com a mensagem do núcleo (8.2); `configs`: a configuração de falha de cada página. */
  constructor(
    pages: readonly PageEditor[],
    translation: Translation,
    start: StartMode,
    slowMotion: number,
    onFail: (message: string) => void,
    configs: readonly (FailureConfiguration | undefined)[] = [],
    grafcets: readonly (GrafcetSetup | undefined)[] = [],
    sync = true,
  ) {
    this.pages = pages;
    this.translation = translation;
    this.#onFail = onFail;
    this.faults = new FaultTracker(configs, translation, (core) => this.#send({ type: 'param', component: core, param: ERROR_MODE, value: 0 }));
    this.#worker = new Worker(new URL('./sim-worker.ts', import.meta.url), { type: 'module' });
    this.#worker.onmessage = (e: MessageEvent<FromSimWorker>) => this.#receive(e.data);
    this.#worker.onerror = (e) => this.#fail(e.message || 'falha no worker da simulação');
    this.grafcets = pages.map((_, i) => {
      const g = grafcets[i];
      return g ? new GrafcetLive(g) : undefined;
    });
    const specs = grafcets.flatMap((g, i) => (g?.spec ? [{ ...g.spec, page: i }] : []));
    this.#grafcetPages = specs.map((x) => x.page);
    this.#send({ type: 'create', wasmUrl: new URL(wasmUrl, location.href).href, desc: translation.desc, start, slowMotion, sync, ...(specs.length ? { grafcet: specs } : {}) });
  }

  #send(m: ToSimWorker): void {
    if (!this.#ended) this.#worker.postMessage(m);
  }

  #fail(message: string): void {
    if (this.#ended) return;
    this.#ended = true;
    this.#worker.terminate();
    this.#onFail(message);
  }

  #receive(m: FromSimWorker): void {
    if (this.#ended) return;
    switch (m.type) {
      case 'progress':
        if (this.state.state.status === 'building') this.state.update({ stage: m.stage });
        return;
      case 'created':
        this.view = new FrameView(this.translation, m.report);
        this.log = new SampleLog(m.report.columns.slice(1));
        if (m.report.probeColumns.length > 1) this.probe = new ProbeRing(m.report.probeColumns.slice(1));
        // Os avisos dados antes de o modelo ficar pronto (E/S, OPC UA) continuam.
        this.state.update({ warnings: [...m.report.warnings, ...this.state.state.warnings] });
        return;
      case 'failed':
        this.#fail(m.message);
        return;
      case 'frame':
        if (m.samples && this.log) {
          if (m.samples.restart) this.log.clear();
          this.log.append(m.samples.data, m.samples.count, m.samples.width);
        }
        if (m.probe && this.probe) {
          if (m.probe.restart) this.probe.clear();
          this.probe.append(m.probe.data, m.probe.count, m.probe.width);
        }
        this.view?.setFrame(m.frame);
        m.grafcet?.forEach((frame, k) => {
          const live = this.grafcets[this.#grafcetPages[k] ?? -1];
          if (live) live.frame = frame;
        });
        this.#patch({ status: m.running ? 'running' : 'paused', stage: undefined, time: m.frame[0] ?? 0, realtime: m.realtime });
        this.frames.set((n) => n + 1);
        return;
      case 'warnings':
        this.state.update({ warnings: [...this.state.state.warnings, ...m.list] });
        return;
      case 'grafcetFailed': {
        const g = this.grafcets[m.page];
        const where = this.pages.length > 1 ? ` (página ${m.page + 1})` : '';
        this.state.update({ warnings: [...this.state.state.warnings, ...m.actions.map((a) => `GRAFCET${where}: a ação ${g?.setup.actions.get(a)?.label ?? a} falhou no monitoramento (12.8).`)] });
        if (g?.setup.options.sound || m.actions.some((a) => g?.setup.actions.get(a)?.sound)) beep();
        return;
      }
      case 'error':
        this.state.update({ status: 'paused', error: m.message });
        return;
    }
  }

  /** Muda campos do estado; os dados como `undefined` saem. */
  #patch(p: Partial<SessionState>): void {
    const next: SessionState = { ...this.state.state, ...p };
    for (const k of Object.keys(p) as (keyof SessionState)[]) if (p[k] === undefined) delete (next as Partial<SessionState>)[k];
    this.state.set(next);
  }

  /** Comandos de 8.1 com a simulação construída. */
  command(type: 'run' | 'pause' | 'step' | 'untilChange' | 'forward' | 'reset' | 'rewind'): void {
    if (this.state.state.error) this.#patch({ error: undefined });
    this.#send({ type });
  }

  /** Liga a sonda rápida com o intervalo dado (s), ou desliga (9.4). */
  setProbe(interval: number | undefined): void {
    this.#send({ type: 'probe', interval: interval ?? null });
  }

  /** Coluna da sonda com a tensão do osciloscópio `ident` da página. */
  probeColumn(editor: PageEditor, ident: string): number | undefined {
    const page = this.pageOf(editor);
    if (page < 0) return undefined;
    return this.probe?.column(`${this.translation.prefixes[page] ?? ''}${ident}.v`);
  }

  setSlowMotion(factor: number): void {
    this.#send({ type: 'slowMotion', factor });
  }

  /** GRAFCET da página do editor, se houver. */
  grafcetOf(editor: PageEditor): GrafcetLive | undefined {
    return this.grafcets[this.pageOf(editor)];
  }

  /** Esteira da página (8.7): as fases dos traços de cada linha. */
  belt(editor: PageEditor): FlowBelt {
    let b = this.#belts.get(editor);
    if (!b) {
      b = new FlowBelt();
      this.#belts.set(editor, b);
    }
    return b;
  }

  /** Índice da página na simulação, ou -1. */
  pageOf(editor: PageEditor): number {
    return this.pages.indexOf(editor);
  }

  /** Registro visto pelos diagramas de uma página da simulação (9.3). */
  diagramData(editor: PageEditor): DiagramData | undefined {
    const page = this.pageOf(editor);
    const log = this.log;
    if (page < 0 || !log) return undefined;
    const prefix = this.translation.prefixes[page] ?? '';
    return {
      get time() {
        return log.time;
      },
      series: (object, output) => log.series(`${prefix}${object}.${output}`),
    };
  }

  #id(k: ParamKey): string {
    return (this.translation.prefixes[k.page] ?? '') + k.ident;
  }

  #set(k: ParamKey, value: number): void {
    this.#values.set(keyOf(k), value);
    this.#send({ type: 'param', component: this.#id(k), param: k.param, value });
  }

  /** Valor atual (SI) de um parâmetro: o mexido na simulação, o do desenho ou o padrão da classe. */
  value(k: ParamKey): number {
    const mine = this.#values.get(keyOf(k));
    if (mine !== undefined) return mine;
    const c = this.translation.desc.components.find((x) => x.id === this.#id(k));
    const drawn = c?.params?.[k.param];
    if (drawn !== undefined) return drawn;
    const p = c ? getClass(c.class)?.parameters.find((x) => x.ident === k.param) : undefined;
    if (!p) return 0;
    if (p.type === 'Boolean') return p.default.trim().toLowerCase() === 'true' ? 1 : 0;
    return p.si?.default ?? (Number(p.default) || 0);
  }

  /** Botão do mouse desceu num componente com acionamento (8.5). */
  press(page: number, ident: string, a: Actuation, mods: Modifiers): void {
    if (a.kind === 'sliders' || a.kind === 'scope') return;
    const k: ParamKey = { page, ident, param: a.param };
    if (a.kind === 'latching') {
      this.#set(k, this.value(k) ? 0 : 1);
      return;
    }
    if (a.kind === 'selector') {
      const pos = Math.round(this.value(k));
      const first = a.first ?? 1;
      this.#set(k, pos >= first + a.positions - 1 || pos < first ? first : pos + 1);
      return;
    }
    const key = keyOf(k);
    if (this.#fixed.has(key)) {
      this.#fixed.delete(key);
      this.#set(k, 0);
      return;
    }
    this.#set(k, 1);
    if (mods.shift) this.#fixed.add(key);
    else if (mods.ctrl) this.#ctrlHeld.push(k);
    else this.#pressed = k;
  }

  /** Botão do mouse subiu: solta o pulsante segurado por ele. */
  release(): void {
    if (!this.#pressed) return;
    this.#set(this.#pressed, 0);
    this.#pressed = undefined;
  }

  /** A tecla Ctrl subiu: soltam juntos os acionados com Ctrl+clique. */
  releaseCtrl(): void {
    for (const k of this.#ctrlHeld) this.#set(k, 0);
    this.#ctrlHeld = [];
  }

  /** Posição escolhida no menu do seletor (8.5). */
  choose(k: ParamKey, position: number): void {
    this.#set(k, position);
  }

  /** Acionamento por fora do mouse (botão do controle de jogo, 8.5): pulsante segurado enquanto `on`. */
  hold(k: ParamKey, on: boolean): void {
    this.#set(k, on ? 1 : 0);
  }

  /** Valor vindo de fora (módulo de E/S, 13.4): vale na hora e não volta ao documento. */
  setExternal(k: ParamKey, value: number): void {
    if (this.#values.get(keyOf(k)) !== value) this.#set(k, value);
  }

  /** Avisos de fora do núcleo (8.8). */
  warn(list: readonly string[]): void {
    if (list.length) this.state.update({ warnings: [...this.state.state.warnings, ...list] });
  }

  /** Controle deslizante (8.5): vale na hora e volta ao documento ao parar (8.6). */
  adjust(k: ParamKey, value: number): void {
    this.#set(k, value);
    this.#adjusted.set(keyOf(k), { ...k, value });
  }

  /**
   * Encerra (8.6) e devolve os ajustes a gravar no documento. Durante a
   * construção (cancelar, 8.1), o worker para na hora, mesmo no meio da
   * montagem, que não devolve o controle até acabar.
   */
  stop(): Adjustment[] {
    if (!this.#ended) {
      this.#ended = true;
      if (this.state.state.status === 'building') this.#worker.terminate();
      else this.#worker.postMessage({ type: 'stop' } satisfies ToSimWorker);
    }
    return [...this.#adjusted.values()];
  }
}
