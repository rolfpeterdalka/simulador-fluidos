/**
 * Simulações abertas (8.1): uma por página avulsa e uma para o projeto
 * inteiro (todas as páginas dele numa simulação só, com rótulos e potenciais
 * de mesmo nome ligando as páginas); várias podem rodar ao mesmo tempo.
 * Iniciar na edição verifica o desenho (8.2, passo 2, só as mensagens
 * ligadas nas opções), traduz as páginas e cria a sessão; Parar volta à
 * edição e grava no documento os ajustes dos controles deslizantes (8.6),
 * numa entrada só de desfazer por página. Os diagramas de estados mostram a
 * última simulação até a próxima (9.3). A configuração de falha escolhida
 * em cada página entra na tradução (11.1, 11.3). As opções de simulação,
 * ambiente e fluido vêm das propriedades efetivas da página iniciada (6.1);
 * o GRAFCET, das de cada página.
 */
import { translate, type Translation } from '@sf/circuit';
import { environmentProperties, fluidProperties, type PageProperties, simulationProperties } from '@sf/document';
import { type CheckCode, type ComponentItem, type DiagramData, type PageEditor, parameterFields, parseField, plcOf, rulerAttachments, siToShown, valveEditor, writeParameter } from '@sf/editor';
import { Store } from '../app/store.ts';
import type { DialogRequest } from '../dialogs/dialogs.ts';
import type { FailureController } from '../failures/controller.ts';
import { grafcetSetup, type GrafcetSetup, type RelatedPlc } from './grafcet.ts';
import { type Adjustment, SimulationSession } from './session.ts';
import { sessionSoundSources, type SoundOutput, SoundWatch } from './sound-watch.ts';
import type { StartMode } from './sim-protocol.ts';

/** O que a simulação pede ao resto do aplicativo. */
export interface SimulationEnv {
  /** Origens dos rótulos (tabela do núcleo) para a verificação antes de simular. */
  signalOut?: () => ((classId: string, connector: string) => boolean) | undefined;
  /** Configuração de falha escolhida em cada página. */
  failures?: FailureController;
  /** Propriedades efetivas da página (6.1); padrão, as dela. */
  properties?: (editor: PageEditor) => PageProperties;
  /** Páginas simuladas junto com a do editor (o projeto inteiro); padrão, só ela. */
  pages?: (editor: PageEditor) => PageEditor[];
  /** Ligação com o módulo de E/S externo (13.4); devolve como desligar. */
  externalIo?: (session: SimulationSession) => (() => void) | undefined;
  /** Mensagens da verificação ligadas nas opções (4.8). */
  checks?: () => ReadonlySet<CheckCode>;
  /** Sons dos componentes (8.7). */
  sounds?: SoundOutput & { stopLoops(prefix: string): void };
}

export class SimulationController {
  readonly sessions = new Store<ReadonlyMap<PageEditor, SimulationSession>>(new Map());
  /** Fator de câmera lenta f (8.3), o mesmo para todas as simulações. */
  readonly slowMotion = new Store(1);
  /** Muda quando uma simulação começa, termina ou muda de estado (não a cada quadro). */
  readonly revision = new Store(0);
  readonly #dialog: Store<DialogRequest | undefined>;
  readonly #unwatch = new Map<SimulationSession, () => void>();
  /** Registro da última simulação parada de cada página (9.3). */
  readonly #lastRun = new WeakMap<PageEditor, DiagramData>();
  readonly #env: SimulationEnv;

  constructor(dialog: Store<DialogRequest | undefined>, env: SimulationEnv = {}) {
    this.#dialog = dialog;
    this.#env = env;
    this.slowMotion.subscribe(() => {
      for (const s of new Set(this.sessions.state.values())) s.setSlowMotion(this.slowMotion.state);
    });
  }

  sessionOf(editor: PageEditor | undefined): SimulationSession | undefined {
    return editor ? this.sessions.state.get(editor) : undefined;
  }

  /** Valores dos diagramas de uma página: os da simulação aberta ou os da última. */
  diagramData(editor: PageEditor | undefined): DiagramData | undefined {
    if (!editor) return undefined;
    return this.sessionOf(editor)?.diagramData(editor) ?? this.#lastRun.get(editor);
  }

  #properties(editor: PageEditor): PageProperties {
    return this.#env.properties?.(editor) ?? editor.state.page.properties;
  }

  /** Iniciar, Pausar ou Passo único na edição (8.1): avisos da verificação com opção de cancelar. */
  begin(editor: PageEditor, start: StartMode): void {
    if (this.sessionOf(editor)) return;
    const pages = this.#env.pages?.(editor) ?? [editor];
    if (pages.some((p) => this.sessionOf(p))) return;
    const signalOut = this.#env.signalOut?.();
    const enabled = this.#env.checks?.();
    const check = (p: PageEditor) => p.check({ physicalOnly: true, ...(signalOut ? { signalOut } : {}), ...(enabled ? { enabled } : {}) }).length > 0;
    // A página iniciada primeiro; com o projeto, a primeira página com avisos.
    const warned = check(editor) ? editor : pages.find((p) => p !== editor && check(p));
    if (warned) this.#dialog.set({ kind: 'check', editor: warned, onContinue: () => this.#build(editor, pages, start) });
    else this.#build(editor, pages, start);
  }

  #build(editor: PageEditor, pages: PageEditor[], start: StartMode): void {
    if (pages.some((p) => this.sessionOf(p))) return;
    const multi = pages.length > 1;
    const prefixOf = (i: number) => (multi ? `${i + 1}/` : '');
    const configs = pages.map((p) => this.#failures?.active(p));
    const props = pages.map((p) => this.#properties(p));
    const own = this.#properties(editor);
    const sim = simulationProperties(own);
    const env = environmentProperties(own);
    const fluid = fluidProperties(own);
    // GRAFCET de cada página (12.1): erros de sintaxe impedem a observação e o controle (8.2, passo 2).
    const related = relatedPlcs(pages, prefixOf);
    const grafcets: (GrafcetSetup | undefined)[] = [];
    for (let i = 0; i < pages.length; i++) {
      let g: GrafcetSetup | undefined;
      try {
        const plc = related.get(i);
        g = grafcetSetup(pages[i] as PageEditor, { prefix: prefixOf(i), properties: props[i] as PageProperties, page: i, ...(plc ? { plc } : {}) });
      } catch (err) {
        this.#failed(err instanceof Error ? err.message : String(err));
        return;
      }
      if (g?.error) {
        this.#failed(multi ? `Página ${i + 1}: ${g.error}` : g.error);
        return;
      }
      grafcets.push(g);
    }
    let translation: Translation;
    try {
      translation = translate(
        pages.map((p) => ({ page: p.state.page })),
        {
          connectorType: (i, component, connector) => pages[i]?.state.scene.components.get(component)?.connectors.find((k) => k.name === connector)?.type,
          // Régua encaixada no cilindro (10.3): liga pelo ponto, sem linha.
          attachments: (i) => rulerAttachments(pages[i]?.state.scene.rulers ?? new Map()),
          failures: (i) => configs[i]?.components,
          lineType: (i, connect) => {
            const item = pages[i]?.state.scene.byIdent.get(connect);
            return item?.kind === 'line' ? item.type : undefined;
          },
          defaultConfig: (cls) => (valveEditor.isConfigurableValve(cls) ? valveEditor.readValve(cls, undefined) : undefined),
          idealLines: (i) => simulationProperties(props[i] as PageProperties).idealLines,
          options: {
            atmosphericPressure: env.atmosphericPressure,
            ambientTemperature: env.temperature,
            bulkModulus: fluid.bulkModulus,
            autoStep: sim.autoStep,
            ...(sim.outputInterval >= 1e-4 && sim.outputInterval <= 0.1 ? { outputInterval: sim.outputInterval } : {}),
          },
        },
      );
    } catch (err) {
      this.#failed(err instanceof Error ? err.message : String(err));
      return;
    }
    if (sim.slowMotionFactor > 0 && sim.slowMotionFactor !== this.slowMotion.state) this.slowMotion.set(sim.slowMotionFactor);
    for (const p of pages) {
      p.setSimulating(true);
      this.#lastRun.delete(p);
    }
    const session = new SimulationSession(
      pages,
      translation,
      start,
      this.slowMotion.state,
      (message) => {
        this.#end(session);
        this.#failed(message);
      },
      configs,
      grafcets,
      sim.syncScreen,
    );
    let signature = '';
    const watch = () => {
      const s = session.state.state;
      const f = session.faults.state.state;
      const next = `${s.status}${s.error ?? ''}${f.armed}${f.faults.filter((x) => x.repaired).length}`;
      if (next === signature) return;
      signature = next;
      this.#bump();
    };
    const offState = session.state.subscribe(watch);
    const offFaults = session.faults.state.subscribe(watch);
    const offSounds = this.#watchSounds(session);
    const offIo = this.#env.externalIo?.(session);
    this.#unwatch.set(session, () => {
      offState();
      offFaults();
      offSounds?.();
      offIo?.();
    });
    const next = new Map(this.sessions.state);
    for (const p of pages) next.set(p, session);
    this.sessions.set(next);
    this.#bump();
  }

  /** Sons dos componentes a cada quadro (8.7); devolve como desligar. */
  #watchSounds(session: SimulationSession): (() => void) | undefined {
    const player = this.#env.sounds;
    if (!player) return undefined;
    const prefix = `${++this.#serial}:`;
    const sounds = new SoundWatch(sessionSoundSources(session.pages), player, prefix);
    if (!sounds.size) return undefined;
    const off = session.frames.subscribe(() => {
      const view = session.view;
      if (view) sounds.frame((page, ident) => view.values(page, ident));
    });
    return () => {
      off();
      player.stopLoops(prefix);
    };
  }

  #serial = 0;

  get #failures(): FailureController | undefined {
    return this.#env.failures;
  }

  /** Parar (8.6): volta à edição; os ajustes vão para o documento, a menos que `keep` seja falso. */
  stop(editor: PageEditor | undefined, keep = true): void {
    const session = this.sessionOf(editor);
    if (!editor || !session) return;
    const adjustments = session.stop();
    this.#end(session);
    for (const page of session.pages) {
      const data = keep ? session.diagramData(page) : undefined;
      if (data) this.#lastRun.set(page, data);
      else this.#lastRun.delete(page);
    }
    if (keep) writeBack(session, adjustments);
  }

  #end(session: SimulationSession): void {
    if (!this.#unwatch.has(session)) return;
    this.#unwatch.get(session)?.();
    this.#unwatch.delete(session);
    const next = new Map(this.sessions.state);
    for (const p of session.pages) if (next.get(p) === session) next.delete(p);
    this.sessions.set(next);
    for (const page of session.pages) page.setSimulating(false);
    this.#bump();
  }

  #failed(message: string): void {
    this.#dialog.set({ kind: 'confirm', title: 'Não foi possível simular', message });
  }

  #bump(): void {
    this.revision.set((n) => n + 1);
  }
}

/**
 * Páginas relacionadas dos CLP-GRAFCET (12.7): o parâmetro
 * `related_grafcet_pages` lista, separados por vírgula ou ponto e vírgula,
 * números ou descrições de páginas (Modelo proposto, D109); o GRAFCET delas
 * enxerga só o CLP. A primeira indicação vale.
 */
export function relatedPlcs(pages: readonly PageEditor[], prefixOf: (i: number) => string): Map<number, RelatedPlc> {
  const out = new Map<number, RelatedPlc>();
  const norm = (t: string) => t.trim().toLowerCase();
  const keys = pages.map((p) => {
    const props = p.state.page.properties;
    const attr = (name: string) => props.attrs.find(([k]) => k === name)?.[1] ?? '';
    return [norm(attr('page-number')), norm(attr('name'))].filter(Boolean);
  });
  pages.forEach((p, i) => {
    const plc: ComponentItem | undefined = plcOf(p.state.scene);
    const list = plc?.object.parameters.find((x) => x.ident === 'related_grafcet_pages')?.value ?? '';
    if (!plc || !list.trim()) return;
    for (const name of list.split(/[;,]/).map(norm).filter(Boolean)) {
      const j = keys.findIndex((k) => k.includes(name));
      if (j >= 0 && j !== i && !out.has(j)) out.set(j, { item: plc, prefix: prefixOf(i) });
    }
  });
  return out;
}

/** Grava os ajustes (SI) nos parâmetros, como o diálogo de propriedades gravaria (8.6). */
function writeBack(session: SimulationSession, adjustments: readonly Adjustment[]): void {
  session.pages.forEach((editor, page) => {
    const writes = adjustments.flatMap((a) => {
      if (a.page !== page) return [];
      const o = editor.state.scene.components.get(a.ident)?.object;
      const f = o ? parameterFields([o]).find((x) => x.ident === a.param) : undefined;
      if (!f) return [];
      const parsed = parseField(f, String(Number(siToShown(f, a.value).toPrecision(12))));
      return parsed.ok ? [{ a, parsed }] : [];
    });
    if (writes.length) editor.apply('Ajustes da simulação', (p) => writes.forEach(({ a, parsed }) => writeParameter(p, [a.ident], a.param, parsed)));
  });
}
