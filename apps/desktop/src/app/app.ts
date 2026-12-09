/**
 * Estado do aplicativo fora do React: opções, comandos, núcleo, projeto,
 * páginas abertas e área de trabalho. Os componentes recebem o `App` e
 * leem os stores com `useStore`.
 */
import { ReferenceSync } from './references.ts';
import type { CircuitObject } from '@sf/document';
import { type CheckCode, CHECKS, DEFAULT_STROKE, type LayerDef, type PageEditor, type SelectKind, type StrokeStyle, type TextFonts } from '@sf/editor';
import { registerCommands } from '../commands/index.ts';
import type { DialogRequest } from '../dialogs/dialogs.ts';
import { DocumentsController } from '../documents/documents.ts';
import { FailureController } from '../failures/controller.ts';
import { FilesController } from '../files/controller.ts';
import { LibraryController } from '../library/libraries.ts';
import { ProjectController } from '../project/controller.ts';
import { ProjectUndo } from '../project/undo.ts';
import { ScopeController } from '../scope/scopes.ts';
import { type InternalSettings, SettingsController } from '../settings/settings.ts';
import { layersOf, type LayerSettings } from '../settings/layers.ts';
import { gridUnits, themeChoice } from '../settings/appearance.ts';
import { type Theme, themeStore } from './theme.ts';
import { folderMap } from '../settings/folders.ts';
import { setWidthUnit } from '../dialogs/graphic/stroke-options.ts';
import { desktopApi } from '../desktop/api.ts';
import type { Settings } from '../settings/settings.ts';
import { CoreClient } from '../sim/core-client.ts';
import { SimulationController } from '../sim/controller.ts';
import { SoundPlayer } from '../sim/sounds.ts';
import { GamepadRunner } from '../gamepad/runner.ts';
import { WorkspaceController } from '../workspace/controller.ts';
import { ProfileController } from '../profile/controller.ts';
import { TemplatesController } from '../templates/templates.ts';
import { IoController, watchIo } from '../io/controller.ts';
import { OpcController, watchOpc } from '../opc/controller.ts';
import { Mouse3d } from '../io/mouse3d.ts';
import type { Presentation } from '../didactic/presentation.ts';
import { allTechs, type Launch, type TechChoice } from './edition.ts';
import type { RibbonLayout } from '../profile/profile.ts';
import { QUICK_ACCESS, RIBBON } from '../ribbon/layout.ts';
import { type Command, CommandRegistry, type RunContext } from './commands.ts';
import { Store } from './store.ts';

export interface UiState {
  /** Mensagem contextual do primeiro campo da barra de status (4.1). */
  message: string;
}

/** Opções de exibição da área de desenho (página Vista, 4.2), gravadas com as opções internas (4.8). */
export type DisplayState = InternalSettings;

export class App {
  readonly commands = new CommandRegistry();
  readonly ui = new Store<UiState>({ message: 'Pronto' });
  /** Opções do usuário (4.8). */
  readonly settings = new SettingsController();
  readonly display = new Store<DisplayState>(this.settings.value.internal);
  /** Tema em vigor (D165): o das opções ou, em "O do sistema", o do sistema. */
  readonly theme: Store<Theme> = themeStore(
    () => themeChoice(this.settings.value.appearance),
    (f) => this.settings.state.subscribe(f),
  );
  readonly core = new CoreClient();
  readonly documents = new DocumentsController();
  readonly workspace = new WorkspaceController(this.documents);
  /** Projeto aberto (4.4). */
  readonly project = new ProjectController(
    (page) => this.documents.createEditor(page),
    (group) => this.settings.group(group),
  );
  /** Novo, Abrir, Salvar, Fechar (4.2). */
  readonly files: FilesController = new FilesController(this);
  /** Desfazer comum a todas as páginas do projeto (5.15, opção de 4.8). */
  readonly undo = new ProjectUndo(this.project, () => this.settings.value.general.projectUndo);
  /** Bibliotecas abertas (4.3). */
  readonly libraries: LibraryController = new LibraryController(this);
  /** Área de transferência interna: objetos copiados e quantas vezes já foram colados (5.1). */
  readonly clipboard = new Store<{ objects: readonly CircuitObject[]; pastes: number } | undefined>(undefined);
  /** Atributos de traço da faixa para os elementos gráficos novos (5.11). */
  readonly stroke = new Store<StrokeStyle>(DEFAULT_STROKE);
  /** Diálogo aberto (um de cada vez). */
  readonly dialog = new Store<DialogRequest | undefined>(undefined);
  /** Configuração de falha escolhida em cada página (11.2). */
  readonly failures = new FailureController(this.dialog);
  /** Sons da simulação (8.7), pelas opções da página Som (4.8). */
  readonly sounds = new SoundPlayer(() => this.settings.value.sound);
  /** Simulações abertas (8.1). */
  readonly simulation = new SimulationController(this.dialog, {
    signalOut: () => this.core.signalOut,
    failures: this.failures,
    properties: (editor) => this.project.effectiveProperties(editor),
    pages: (editor) => (this.project.pageOf(editor) ? this.project.allEditors() : [editor]),
    checks: () => this.enabledChecks(),
    sounds: this.sounds,
    externalIo: (session) => {
      const project = session.pages[0]?.environment.project?.description ?? '';
      const offs = [watchIo(session, this.io, this.settings.value.general.ioFromOne), watchOpc(session, this.opc, this.settings.value.opc, project)].filter((f) => f !== undefined);
      return offs.length ? () => offs.forEach((off) => off()) : undefined;
    },
  });
  /** Módulo de E/S pela porta serial (13.4). */
  readonly io = new IoController();
  /** Servidor e cliente OPC UA (13.1, 13.2), no processo principal do aplicativo. */
  readonly opc = new OpcController();
  /** Mouse 3D (13.5): desloca e aproxima a vista da página ativa. */
  readonly mouse3d = new Mouse3d((dx, dy, zoom) => {
    const ed = this.editor;
    if (!ed) return;
    const v = ed.state.view;
    ed.setView({ ...v, x: v.x + dx / v.zoom, y: v.y + dy / v.zoom });
    if (zoom !== 1) ed.zoomBy(zoom);
  });
  /** Edição só de desenho, sem simulação (1.4); vem da partida. */
  drawingOnly = false;
  /** Tecnologias ativas na sessão (1.4): filtram a biblioteca padrão. */
  readonly technologies = new Store<TechChoice>(allTechs());
  /** Painéis de osciloscópio abertos (9.4). */
  readonly scopes = new ScopeController(this.simulation);
  /** Controle de jogo nas simulações abertas (8.5). */
  readonly gamepad: GamepadRunner = new GamepadRunner(this);
  /** Modelos de projeto, página, quadro, relatório e tabela (7.3). */
  readonly templates = new TemplatesController();
  /** Apresentação em curso (7.4) e o item mostrado. */
  readonly show = new Store<{ p: Presentation; index: number } | undefined>(undefined);
  /** Tópico aberto na janela da ajuda (7.5); vazio, fechada. */
  readonly help = new Store<string | undefined>(undefined);
  /** Perfis do usuário e modo de configuração (7.1, 7.2). */
  readonly profiles = new ProfileController();
  /** Muda sempre que algo que habilita ou marca comandos muda. */
  readonly revision = new Store(0);

  /** Texto do alvo das interrupções e referências cruzadas (6.4). */
  readonly references: ReferenceSync = new ReferenceSync({
    projectEditors: () => this.project.allEditors(),
    looseEditors: () => this.files.loose.state.keys(),
    settings: () => this.settings.value,
    strips: () => this.project.strips(),
    cables: () => this.project.cables(),
    translations: () => new Map(this.project.translations().map((t) => [t.key, t.text])),
    isMain: (classId, connector) => this.core.signalOut?.(classId, connector) ?? false,
    open: (editor) => {
      const page = this.project.pageOf(editor);
      if (page) this.files.openProjectPage(page);
      else this.documents.open(editor);
    },
  });
  #unwatch?: () => void;
  #signature = '';

  constructor() {
    for (const s of [this.ui, this.display, this.clipboard, this.libraries.state, this.core.state, this.workspace.visible, this.workspace.titles, this.stroke, this.simulation.revision, this.failures.choices, this.project.state, this.files.loose, this.documents.windows, this.settings.state, this.profiles.active, this.profiles.configMode, this.profiles.showAll, this.technologies, this.io.status, this.opc.status, this.mouse3d.device, this.theme]) s.subscribe(() => this.#bump());
    // Atalhos do perfil (4.2) e opções gravadas com ele (7.2).
    this.commands.setOverrides(this.profiles.value.categories.ribbon.saved ? this.profiles.value.shortcuts : {});
    let profileId = this.profiles.value.id;
    this.profiles.active.subscribe(() => {
      const p = this.profiles.value;
      this.commands.setOverrides(p.categories.ribbon.saved ? p.shortcuts : {});
      if (p.id !== profileId && p.categories.options.saved && p.options.values !== undefined) this.settings.load(p.options.values);
      profileId = p.id;
    });
    // Janela fechada: a simulação da página avulsa termina sem gravar ajustes; a do projeto continua.
    this.documents.onClose((page) => {
      if (this.project.pageOf(page.editor) || this.documents.windowOf(page.editor)) return;
      this.simulation.stop(page.editor, false);
      this.failures.forget(page.editor);
    });
    this.stroke.subscribe(() => this.editor?.setStrokeStyle(this.stroke.state));
    // Espessura padrão e unidade das espessuras (opções, Aparência).
    let look = this.settings.value.appearance;
    const applyLook = () => {
      setWidthUnit(look.strokeUnit);
      this.stroke.set((st) => ({ ...st, width: look.strokeWidth }));
      desktopApi()?.setFolders(folderMap(this.settings.value.folders));
    };
    applyLook();
    this.settings.state.subscribe(() => {
      const next = this.settings.value.appearance;
      if (next.strokeWidth !== look.strokeWidth || next.strokeUnit !== look.strokeUnit) {
        look = next;
        applyLook();
      }
      if (this.settings.value.folders !== folders) {
        folders = this.settings.value.folders;
        desktopApi()?.setFolders(folderMap(folders));
      }
    });
    let folders = this.settings.value.folders;
    this.documents.active.subscribe(() => this.#watch(this.documents.active.state));
    // Opções do usuário nos editores novos e nos abertos.
    this.documents.onCreate((editor) => {
      this.#configure(editor);
      this.undo.track(editor);
      this.references.track(editor);
    });
    // Servidor OPC UA (13.1): segue a opção (ligado, porta); a primeira vez, na partida.
    let opcWanted = '';
    const followOpc = () => {
      const { server, port } = this.settings.value.opc;
      const want = server && this.opc.available ? String(port) : '';
      if (want === opcWanted) return;
      opcWanted = want;
      void this.opc.setServer(want !== '', port).then((error) => {
        if (error && want) this.ui.update({ message: `Servidor OPC UA não ligou na porta ${port}: ${error}` });
      });
    };
    followOpc();
    this.settings.state.subscribe(followOpc);
    let crossRefs = this.settings.value.crossRefs;
    this.settings.state.subscribe(() => {
      if (this.settings.value.crossRefs === crossRefs) return;
      crossRefs = this.settings.value.crossRefs;
      this.references.schedule();
    });
    this.project.state.subscribe(() => this.references.schedule());
    this.files.loose.subscribe(() => this.references.schedule());
    // A imagem de contatos depende do núcleo (quem é bobina): refaz quando ele fica pronto.
    this.core.state.subscribe(() => this.references.schedule());
    this.settings.state.subscribe(() => {
      for (const editor of [...this.project.allEditors(), ...this.files.loose.state.keys()]) this.#configure(editor);
    });
    // Projeto aberto ou fechado: o desfazer do projeto recomeça (5.15).
    let tree = this.project.project?.tree;
    this.project.state.subscribe(() => {
      const next = this.project.project?.tree;
      if (next === tree) return;
      tree = next;
      this.undo.clear();
    });
    // Exibição e grade gravadas com as opções internas (4.8).
    this.display.subscribe(() => {
      if (this.settings.value.internal !== this.display.state) this.settings.update((s) => ({ ...s, internal: this.display.state }));
    });
  }

  #fontsMemo?: { from: Settings['texts']; fonts: TextFonts };

  /** Fontes dos textos novos (opções, Textos) em unidades. */
  #textFonts(): TextFonts {
    const t = this.settings.value.texts;
    if (this.#fontsMemo?.from !== t) this.#fontsMemo = { from: t, fonts: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, { font: v.font, height: v.size * 4 }])) as unknown as TextFonts };
    return this.#fontsMemo.fonts;
  }

  /** Opções do usuário que o editor usa ao desenhar (4.8, 5.4, 5.10). */
  #configure(editor: PageEditor): void {
    const s = this.settings.value;
    editor.sameTypesOnly = s.connections.sameTypesOnly;
    editor.snaps = s.internal.snaps;
    editor.showSnapRadius = s.appearance.showSnapRadius;
    editor.keepLayerOnPaste = s.layers.keepOnPaste;
    editor.protectConnectorTexts = s.internal.protectConnectorTexts;
    editor.autoConnect = s.internal.autoConnect;
    editor.autoDirections = s.connections.autoConnect;
    editor.dimensionDefaults = s.dimensions;
    editor.snapGrid = gridUnits(s.appearance);
    editor.wheelZoom = { key: s.appearance.zoomKey, invert: s.appearance.invertWheel };
    editor.defaultFont = s.appearance.font;
    editor.textFonts = this.#textFonts();
    editor.setTextSeparator(s.projectAppearance.multiAttributes ? s.projectAppearance.separator : undefined);
    // As páginas do projeto herdam do projeto e das pastas; as avulsas, das opções (5.10).
    editor.setLayers({ onlyActive: s.internal.activeLayerOnly, types: this.#selectTypes(), ...(this.project.pageOf(editor) ? {} : { base: this.globalLayers() }) });
  }

  #typesMemo?: { from: InternalSettings['selectionFilter']; set: ReadonlySet<SelectKind> | undefined };

  /** Tipos do filtro de seleção "antes de selecionar"; nenhum filtro quando desligado (5.10). */
  #selectTypes(): ReadonlySet<SelectKind> | undefined {
    const from = this.settings.value.internal.selectionFilter;
    if (this.#typesMemo?.from !== from) {
      const on = (Object.keys(from.types) as SelectKind[]).filter((k) => from.types[k]);
      this.#typesMemo = { from, set: from.on ? new Set(on) : undefined };
    }
    return this.#typesMemo.set;
  }

  #layersMemo?: { from: LayerSettings['table']; list: LayerDef[] };

  /** Tabela padrão das camadas das opções (5.10, 4.8 Camadas). */
  globalLayers(): LayerDef[] {
    const from = this.settings.value.layers.table;
    if (this.#layersMemo?.from !== from) this.#layersMemo = { from, list: layersOf(this.settings.value.layers) };
    return this.#layersMemo.list;
  }

  /** Editor da página ativa. */
  get editor(): PageEditor | undefined {
    return this.documents.active.state;
  }

  /** Mensagens da verificação (5.14) ligadas nas opções (4.8, Avisos). */
  enabledChecks(): ReadonlySet<CheckCode> {
    const off = new Set(this.settings.value.warnings.off);
    return new Set(CHECKS.map((c) => c.code).filter((c) => !off.has(c)));
  }

  /** Há simulação em execução ou pausada no documento ativo (8.1). */
  isSimulating(): boolean {
    return this.simulation.sessionOf(this.editor) !== undefined;
  }

  /** Edição recusada: simulação no documento ativo ou circuito protegido (11.2). */
  /** Faixa de opções que vale (4.2): a do perfil, ou a de fábrica (também com "mostrar todas"). */
  ribbonLayout(): RibbonLayout {
    const p = this.profiles.value;
    const all = this.profiles.showAll.state && p.categories.ribbon.showAll;
    const layout = p.categories.ribbon.saved && p.ribbon && !all ? p.ribbon : { pages: RIBBON, quick: QUICK_ACCESS, small: [] };
    if (!this.drawingOnly) return layout;
    // Edição só de desenho (1.4): sem os comandos de simulação nem as páginas que ficam vazias.
    const keep = (id: string) => this.commands.get(id)?.kind !== 'simulation';
    const pages = layout.pages
      .map((pg) => ({ ...pg, groups: pg.groups.map((g) => ({ ...g, commands: g.commands.filter(keep) })).filter((g) => g.commands.length) }))
      .filter((pg) => pg.groups.length);
    return { ...layout, pages, quick: layout.quick.filter(keep) };
  }

  /** Partida (1.4): edição e tecnologias pedidas; sem elas, a pergunta ou a última escolha. */
  applyLaunch(launch: Launch): void {
    this.drawingOnly = launch.drawingOnly;
    const g = this.settings.value.general;
    if (launch.technologies) this.technologies.set(launch.technologies);
    else {
      this.technologies.set(g.technologies);
      if (g.askTechnologies) this.dialog.set({ kind: 'technologies', startup: true });
    }
    this.#bump();
  }

  isEnabled(c: Command): boolean {
    if (c.kind === 'edit' && (this.isSimulating() || this.editor?.locked)) return false;
    if (c.kind === 'simulation' && this.drawingOnly) return false;
    return c.enabled?.(this) ?? true;
  }

  execute(id: string, ctx: RunContext = { shift: false }): boolean {
    const c = this.commands.get(id);
    if (!c || !this.isEnabled(c)) return false;
    c.run(this, ctx);
    return true;
  }

  #bump(): void {
    this.revision.set((n) => n + 1);
  }

  /** Acompanha o editor ativo só no que habilita comandos, não a cada movimento do mouse. */
  #watch(editor: PageEditor | undefined): void {
    this.#unwatch?.();
    editor?.setStrokeStyle(this.stroke.state);
    this.#unwatch = editor?.subscribe(() => {
      const s = editor.state;
      const selected = s.selection.size === 1 ? [...s.selection][0] : Math.min(s.selection.size, 2);
      // As configurações de falha mudam a lista da faixa (11.2).
      const failures = s.page.failureConfigurations.map((f) => f.title).join('\n') + JSON.stringify(s.page.failureSettings ?? {});
      const signature = `${s.canUndo}${s.canRedo}${selected}${editor.hasLastView}${s.poseMode}${editor.locked}${failures}${editor.history.isModified}`;
      if (signature === this.#signature) return;
      this.#signature = signature;
      this.#bump();
    });
    this.#bump();
  }
}

export function createApp(): App {
  const app = new App();
  registerCommands(app.commands);
  app.core.start();
  app.files.newProject();
  return app;
}
