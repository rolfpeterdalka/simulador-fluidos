/**
 * Janela de uma página (4.1): a área de desenho do editor, em Canvas 2D. Em
 * simulação (8.1), a página mostra o quadro mais recente (8.7) e o clique
 * aciona componentes (8.5) em vez de editar; os instrumentos virtuais
 * (9.2) continuam editáveis, e o menu de contexto deles os apaga. Os
 * diagramas de estados (9.3) mostram a simulação aberta ou a última. Com
 * uma configuração de falha (11.3), a faixa do topo mostra título e
 * descrição na cor do estado; no modo de reparo, o clique num componente ou
 * numa linha é uma tentativa, com a marca de resultado no ponto clicado.
 * Com GRAFCET (12.1), a moldura da página tem a cor do modo, e etapas,
 * transições e ações mostram o estado recebido do motor.
 */
import { appearancePaint } from "./appearance-paint.ts";
import {
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
} from "@fluentui/react-components";
import {
  CheckmarkCircleFilled,
  DeleteRegular,
  DismissCircleFilled,
  SettingsRegular,
} from "@fluentui/react-icons";
import {
  cssColor,
  DEFAULT_DEFECT_COLOR,
  DEFAULT_INTACT_COLOR,
  type FailureConfiguration,
} from "@sf/document";
import {
  type Actuation,
  type Cursor,
  type PageEditor,
  paint,
  type Point,
  type PointerInput,
  toScreen,
  divisionAt,
} from "@sf/editor";
import { GRAFCET_TEXT_VAR } from "@sf/grafcet";
import { setImageListener } from "@sf/symbols";
import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { App } from "../app/app.ts";
import { DRAWING_AREA } from "../app/shortcuts.ts";
import { Store, useStore } from "../app/store.ts";
import { themedContext } from "../app/theme.ts";
import {
  type FaultState,
  failureChoices,
  repairSummary,
  type RepairTarget,
  repairTarget,
} from "../sim/faults.ts";
import type { SimulationSession } from "../sim/session.ts";
import { SliderPopup, type SliderTarget } from "../sim/SliderPopup.tsx";
import { openProperties } from "../dialogs/dialogs.ts";
import {
  grafcetPalette,
  lineColorTable,
} from "../settings/settings.ts";
import { DRAG_SYMBOL } from "../library/LibraryPanel.tsx";
import { EdgeBars, edgeThickness } from "./EdgeBars.tsx";
import { simulationPaint } from "./paintOptions.ts";
import { SimulationMenu } from "../sim/SimulationMenu.tsx";
import { HoverTip, type Tip, TIP_DELAY_MS, tipAt, useBackgroundCheck } from "./hover.tsx";

const CURSOR: Record<Cursor, string> = {
  default: "default",
  crosshair: "crosshair",
  move: "move",
  copy: "copy",
  "not-allowed": "not-allowed",
  grabbing: "grabbing",
  "zoom-in": "zoom-in",
  pointer: "pointer",
};

/** Sem simulação, nenhum quadro nem falha. */
const NO_FRAMES = new Store(0);
const NO_FAULTS = new Store<FaultState>({
  faults: [],
  marks: [],
  armed: false,
});

/** Faixa do topo na simulação com falhas (11.3): título e descrição, na cor de "há defeitos" ou de "tudo reparado". */
function FaultBand({
  config,
  defective,
  summary,
}: {
  config: FailureConfiguration;
  defective: boolean;
  /** Registro do reparo (11.3): tentativas e o tempo até o reparo completo. */
  summary?: string | undefined;
}) {
  const background = defective
    ? cssColor(config.defectColor, cssColor(DEFAULT_DEFECT_COLOR, "yellow"))
    : cssColor(
        config.intactColor,
        cssColor(DEFAULT_INTACT_COLOR, "lightgreen"),
      );
  return (
    <div
      role="status"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        padding: "4px 10px",
        background,
        color: "#000",
        font: "13px sans-serif",
        pointerEvents: "none",
      }}
    >
      <strong>{config.title}</strong>
      {config.description ? (
        <span
          style={{ whiteSpace: "pre-line" }}
        >{` — ${config.description}`}</span>
      ) : null}
      {summary ? (
        <span style={{ float: "right", marginLeft: 12 }}>{summary}</span>
      ) : null}
    </div>
  );
}

function local(el: HTMLElement, clientX: number, clientY: number) {
  const r = el.getBoundingClientRect();
  return { x: clientX - r.left, y: clientY - r.top };
}

function inputOf(e: ReactPointerEvent<HTMLCanvasElement>): PointerInput {
  return {
    screen: local(e.currentTarget, e.clientX, e.clientY),
    button: e.button,
    shift: e.shiftKey,
    ctrl: e.ctrlKey || e.metaKey,
    alt: e.altKey,
  };
}

/**
 * `windowId`: a janela de documento (4.1). Com outra janela da mesma página,
 * só uma manda na vista do editor; esta toma a vista antes de cada evento e
 * desenha com a vista guardada enquanto não manda (D115).
 */
export function PageView({
  app,
  editor,
  windowId,
  onActivate,
}: {
  app: App;
  editor: PageEditor;
  windowId?: string;
  onActivate?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useSyncExternalStore(editor.subscribe, () => editor.state);
  const docs = app.documents;
  useStore(docs.views);
  const stored = windowId === undefined ? undefined : docs.viewportOf(windowId);
  const view = stored?.view ?? state.view;
  const size = stored?.size ?? state.size;
  const claim = useCallback(() => {
    if (windowId !== undefined) docs.claimView(windowId);
  }, [docs, windowId]);
  const release = () => docs.claimActive(editor);
  const {
    grid,
    connectorLabels,
    designations,
    linkFrames,
    quantities,
    grafcetText,
    rulers,
    divisions,
    pageBorders,
    expert,
    flowDirection,
    flowAnimation,
    referenceArrows,
    pathNumbers,
  } = useStore(app.display);
  const edge = edgeThickness(rulers, divisions);
  const session = useStore(app.simulation.sessions, (m) => m.get(editor));
  const theme = useStore(app.theme);
  const {
    lineColors,
    grafcetColors,
    warnings: warningOptions,
    appearance,
    projectAppearance,
    texts,
  } = useStore(app.settings.state);
  const colorTable = useMemo(() => lineColorTable(lineColors), [lineColors]);
  const symbolPalette = useMemo(
    () => grafcetPalette(grafcetColors),
    [grafcetColors],
  );
  const frames = useStore(session?.frames ?? NO_FRAMES);
  const [sliders, setSliders] = useState<SliderTarget>();
  /** Menu de contexto de um instrumento virtual, na posição do mouse (janela). */
  const [menu, setMenu] = useState<{ ident: string; x: number; y: number }>();
  /** Menu de um componente na simulação: as posições do seletor e o controle de jogo (8.5). */
  const [simMenu, setSimMenu] = useState<{
    ident: string;
    actuation: Actuation;
    x: number;
    y: number;
  }>();
  /** Lista das falhas possíveis do objeto clicado no reparo da falha específica (11.3). */
  const [guess, setGuess] = useState<{
    target: RepairTarget;
    at: Point;
    x: number;
    y: number;
  }>();
  const faults = useStore(session?.faults.state ?? NO_FAULTS);
  const page = session ? session.pageOf(editor) : -1;
  const config =
    session && page >= 0 ? session.faults.configs[page] : undefined;
  const live = session?.grafcetOf(editor);
  const closeSliders = useCallback(() => setSliders(undefined), []);
  // Verificação em segundo plano e dicas sob o mouse (4.7).
  const warnings = useBackgroundCheck(
    app,
    editor,
    state.page,
    warningOptions.background && !session,
  );
  const [tip, setTip] = useState<Tip>();
  const tipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hideTip = () => {
    clearTimeout(tipTimer.current);
    setTip(undefined);
  };
  useEffect(() => () => clearTimeout(tipTimer.current), []);
  // Redesenha quando uma imagem de elemento gráfico termina de carregar (5.11).
  const [images, imageLoaded] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    setImageListener(imageLoaded);
    // Um texto recém-posto abre a edição dele (5.11).
    // Um clique num instrumento virtual na simulação abre as propriedades dele (9.2).
    // Um componente solto sobre um diagrama de estados abre a escolha das grandezas (9.3).
    const off = editor.onRequest((r) => {
      if (r.kind === "edit-text")
        app.dialog.set({
          kind: "text",
          editor,
          ident: r.ident,
          fresh: r.fresh,
        });
      else if (r.kind === "diagram-traces")
        app.dialog.set({
          kind: "diagram-traces",
          editor,
          diagram: r.diagram,
          component: r.component,
        });
      else app.dialog.set({ kind: r.kind, editor, ident: r.ident });
    });
    return () => {
      off();
      setImageListener(undefined);
    };
  }, [app, editor]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const r = canvas.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const size = { width: r.width, height: r.height };
      if (windowId === undefined || docs.ownsView(windowId))
        editor.resize(size);
      else docs.resizeView(windowId, size);
    });
    observer.observe(canvas);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      claim();
      const lines = e.deltaMode === 1 ? 16 : 1;
      editor.wheel({
        screen: local(canvas, e.clientX, e.clientY),
        dx: e.deltaX * lines,
        dy: e.deltaY * lines,
        ctrl: e.ctrlKey || e.metaKey,
        shift: e.shiftKey,
      });
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [editor, docs, windowId, claim]);

  // Ctrl solto solta os pulsantes segurados com Ctrl+clique; a janela sem foco solta todos (8.5).
  useEffect(() => {
    setSliders(undefined);
    if (!session) return;
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Control" || e.key === "Meta") session.releaseCtrl();
    };
    const onBlur = () => {
      session.release();
      session.releaseCtrl();
    };
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [session]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const frame = requestAnimationFrame(() => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(size.width * dpr);
      const h = Math.round(size.height * dpr);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const plain = canvas.getContext("2d");
      const g = plain && themedContext(plain, theme);
      // Esteira (8.7): as fases andam com o relógio só com a simulação em execução.
      const belt = flowAnimation && session ? session.belt(editor) : undefined;
      belt?.tick(
        performance.now(),
        session?.state.state.status === "running",
      );
      const simulation = simulationPaint(
        session,
        editor,
        state.scene,
        quantities,
        lineColors,
        colorTable,
        { arrows: flowDirection, ...(belt ? { belt } : {}) },
      );
      const diagrams = app.simulation.diagramData(editor);
      const symbolView = (n: string) =>
        n === GRAFCET_TEXT_VAR ? grafcetText : undefined;
      const { gridStep, ...lookOptions } = appearancePaint(app.settings.value);
      if (g)
        paint(g, stored ? { ...state, view, size } : state, {
          dpr,
          sheetEdge: pageBorders,
          connectorLabels,
          designations,
          linkFrames,
          quantities,
          symbolView,
          symbolPalette,
          referenceArrows,
          ...(pathNumbers ? { pathNumbers: (x: number) => divisionAt(editor.state.page, { x, y: 0 }, editor.divisions).column } : {}),
          ...(warnings?.idents.size ? { warnings: warnings.idents } : {}),
          ...lookOptions,
          ...(grid ? { grid: gridStep } : {}),
          ...(simulation ? { simulation } : {}),
          ...(diagrams ? { diagrams } : {}),
        });
    });
    return () => cancelAnimationFrame(frame);
  }, [
    app,
    state,
    stored,
    view,
    size,
    pageBorders,
    grid,
    connectorLabels,
    designations,
    linkFrames,
    quantities,
    grafcetText,
    appearance,
    projectAppearance,
    texts,
    editor,
    images,
    session,
    frames,
    lineColors,
    colorTable,
    symbolPalette,
    flowDirection,
    flowAnimation,
    referenceArrows,
    pathNumbers,
    warnings,
    theme,
  ]);

  // Marcas de resultado com duração: somem sozinhas (11.3).
  useEffect(() => {
    if (!session || !faults.marks.some((m) => m.until !== undefined)) return;
    const wait = session.faults.prune();
    if (wait === undefined) return;
    const timer = setTimeout(
      () => session.faults.prune(),
      Math.max(0, wait) + 20,
    );
    return () => clearTimeout(timer);
  }, [session, faults.marks]);

  // Esc desliga o modo de reparo.
  useEffect(() => {
    if (!session || !faults.armed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") session.faults.arm(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session, faults.armed]);

  /**
   * Tentativa de reparo (11.3), no clique: o objeto sob o mouse; na falha
   * específica, primeiro a lista das falhas, aberta depois do evento para que
   * o próprio clique não a feche.
   */
  const repair = (
    e: ReactMouseEvent<HTMLCanvasElement>,
    s: SimulationSession,
  ) => {
    const screen = local(e.currentTarget, e.clientX, e.clientY);
    const target = page >= 0 ? repairTarget(editor, screen) : undefined;
    if (!target) return;
    const at = editor.toPage(screen);
    const pick = { target, at, x: e.clientX, y: e.clientY };
    if (s.faults.asksFailure(page)) setTimeout(() => setGuess(pick), 0);
    else s.faults.attempt(page, target.idents, at);
  };

  /** Clique em simulação (8.5): aciona o componente, abre a janela de ajuste ou o painel do osciloscópio (9.4). */
  const actuate = (
    e: ReactPointerEvent<HTMLCanvasElement>,
    s: SimulationSession,
  ) => {
    const at = local(e.currentTarget, e.clientX, e.clientY);
    const target = s.view ? editor.simulationTarget(at) : undefined;
    const page = s.pageOf(editor);
    if (target?.actuation.kind === "sliders") {
      setSliders({ ident: target.ident, params: target.actuation.params, at });
      return;
    }
    setSliders(undefined);
    if (target?.actuation.kind === "scope") {
      app.scopes.open(s, editor, target.ident);
      return;
    }
    if (target && page >= 0)
      s.press(page, target.ident, target.actuation, {
        shift: e.shiftKey,
        ctrl: e.ctrlKey || e.metaKey,
      });
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        display: "grid",
        gridTemplateColumns: `${edge}px minmax(0, 1fr)`,
        gridTemplateRows: `${edge}px minmax(0, 1fr)`,
      }}
    >
      {edge > 0 && (
        <EdgeBars
          editor={editor}
          view={view}
          size={size}
          sheet={state.sheet}
          pointer={state.pointer}
          divisions={editor.divisions}
          rulers={rulers}
          showDivisions={divisions}
          expert={expert}
          theme={theme}
        />
      )}
      <div
        style={{ position: "relative", gridArea: "2 / 2", overflow: "hidden" }}
      >
        <canvas
          ref={ref}
          tabIndex={0}
          {...{ [DRAWING_AREA]: "" }}
          aria-label="Área de desenho"
          style={{
            width: "100%",
            height: "100%",
            display: "block",
            outline: "none",
            touchAction: "none",
            cursor: faults.armed ? "crosshair" : CURSOR[state.cursor],
          }}
          onFocus={claim}
          onPointerEnter={claim}
          onPointerDown={(e) => {
            hideTip();
            claim();
            onActivate?.();
            e.currentTarget.focus();
            e.currentTarget.setPointerCapture(e.pointerId);
            if (e.button === 1) e.preventDefault();
            const input = inputOf(e);
            // Na simulação o clique aciona, a não ser num instrumento virtual ou com uma ferramenta dele em curso;
            // no modo de reparo, o clique é uma tentativa (11.3).
            if (session && e.button === 0 && faults.armed) return;
            if (
              session &&
              e.button === 0 &&
              !editor.busy &&
              !editor.instrumentUnder(input.screen)
            )
              actuate(e, session);
            else editor.pointerDown(input);
          }}
          onClick={(e) => {
            if (session && faults.armed) repair(e, session);
          }}
          onPointerMove={(e) => {
            claim();
            editor.pointerMove(inputOf(e));
            clearTimeout(tipTimer.current);
            if (tip) setTip(undefined);
            const tipWarnings = warningOptions.tooltip ? warnings : undefined;
            if (e.buttons !== 0 || session || (!appearance.propertiesTooltip && !tipWarnings)) return;
            const at = local(e.currentTarget, e.clientX, e.clientY);
            const { clientX: x, clientY: y } = e;
            tipTimer.current = setTimeout(() => {
              const found = tipAt(app, editor, at, tipWarnings, appearance.propertiesTooltip);
              if (found) setTip({ ...found, x, y });
            }, TIP_DELAY_MS);
          }}
          onPointerUp={(e) => {
            if (session && e.button === 0) session.release();
            editor.pointerUp(inputOf(e));
          }}
          onPointerCancel={() => session?.release()}
          onPointerLeave={() => {
            hideTip();
            editor.pointerLeave();
            release();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            const at = local(e.currentTarget, e.clientX, e.clientY);
            const ident = editor.instrumentUnder(at);
            if (ident) {
              setMenu({ ident, x: e.clientX, y: e.clientY });
              return;
            }
            const target = session?.view
              ? editor.simulationTarget(at)
              : undefined;
            if (target && target.actuation.kind !== "scope")
              setSimMenu({
                ident: target.ident,
                actuation: target.actuation,
                x: e.clientX,
                y: e.clientY,
              });
          }}
          onDoubleClick={(e) => {
            const at = local(e.currentTarget, e.clientX, e.clientY);
            const openDiagram = () => {
              const diagram = editor.diagramUnder(at);
              if (!diagram) return;
              if (!session) editor.setSelection([diagram]);
              app.dialog.set({ kind: "diagram", editor, ident: diagram });
            };
            if (session) {
              if (
                !editor.instrumentUnder(at, false) &&
                !editor.simulationTarget(at)
              )
                openDiagram();
              return;
            }
            const instrument = editor.instrumentUnder(at, false);
            if (instrument) {
              editor.setSelection([instrument]);
              app.dialog.set({ kind: "instrument", editor, ident: instrument });
              return;
            }
            const link = editor.linkLabelUnder(at);
            if (link) {
              app.dialog.set({ kind: "link-label", editor, ...link });
              return;
            }
            const connector = editor.connectorUnder(at);
            if (connector) {
              app.dialog.set({ kind: "connector", editor, ...connector });
              return;
            }
            const ident = editor.propertiesTarget(at);
            // Com o componente na seleção, edita todos os selecionados; dentro de um grupo, só ele (5.9).
            if (ident)
              openProperties(
                app,
                editor.state.selection.has(ident) ? undefined : [ident],
              );
            else {
              const line = editor.lineUnder(at);
              if (line) {
                editor.setSelection([line]);
                app.dialog.set({ kind: "line", editor, ident: line });
              } else openDiagram();
            }
          }}
          onDragOver={(e) => {
            if (session || !e.dataTransfer.types.includes(DRAG_SYMBOL)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            claim();
            editor.previewInsert(
              app.libraries.dragging,
              local(e.currentTarget, e.clientX, e.clientY),
            );
          }}
          onDragLeave={() => {
            editor.previewInsert(undefined);
            release();
          }}
          onDrop={(e) => {
            const src = app.libraries.dragging;
            if (session || !src || !e.dataTransfer.types.includes(DRAG_SYMBOL))
              return;
            e.preventDefault();
            claim();
            editor.insertSource(
              src,
              local(e.currentTarget, e.clientX, e.clientY),
            );
            onActivate?.();
            e.currentTarget.focus();
          }}
        />
        {live && (
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              border: `3px solid ${live.color}`,
              pointerEvents: "none",
            }}
          />
        )}
        {config && (
          <FaultBand
            config={config}
            defective={session?.faults.defective(page) ?? false}
            summary={repairSummary(faults)}
          />
        )}
        {faults.marks
          .filter((m) => m.page === page)
          .map((m, i) => {
            const p = toScreen(view, m.at);
            const Icon = m.ok ? CheckmarkCircleFilled : DismissCircleFilled;
            return (
              <Icon
                key={`${i}:${m.at.x}:${m.at.y}`}
                aria-label={m.ok ? "Reparo certo" : "Reparo errado"}
                style={{
                  position: "absolute",
                  left: p.x - 14,
                  top: p.y - 14,
                  fontSize: 28,
                  color: m.ok ? "#107c10" : "#c50f1f",
                  pointerEvents: "none",
                  filter: "drop-shadow(0 0 2px #fff)",
                }}
              />
            );
          })}
        {session && guess && (
          <Menu
            open
            positioning={{
              target: {
                getBoundingClientRect: () =>
                  new DOMRect(guess.x, guess.y, 0, 0),
              },
              position: "below",
              align: "start",
            }}
            onOpenChange={(_, d) => {
              if (d.open) return;
              setGuess(undefined);
              session.faults.arm(false);
            }}
          >
            <MenuPopover>
              <MenuList>
                {failureChoices(guess.target.classId).map((m) => (
                  <MenuItem
                    key={m.index}
                    onClick={() =>
                      session.faults.attempt(
                        page,
                        guess.target.idents,
                        guess.at,
                        m.index,
                      )
                    }
                  >
                    {m.label}
                  </MenuItem>
                ))}
              </MenuList>
            </MenuPopover>
          </Menu>
        )}
        {session && sliders && (
          <SliderPopup
            editor={editor}
            session={session}
            page={session.pageOf(editor)}
            target={sliders}
            units={app.display.state.units}
            onClose={closeSliders}
          />
        )}
        {session && simMenu && (
          <SimulationMenu
            app={app}
            editor={editor}
            session={session}
            target={simMenu}
            onClose={() => setSimMenu(undefined)}
          />
        )}
        {tip && <HoverTip tip={tip} />}
        {menu && (
          <Menu
            open
            positioning={{
              target: {
                getBoundingClientRect: () => new DOMRect(menu.x, menu.y, 0, 0),
              },
              position: "below",
              align: "start",
            }}
            onOpenChange={(_, d) => !d.open && setMenu(undefined)}
          >
            <MenuPopover>
              <MenuList>
                <MenuItem
                  icon={<SettingsRegular />}
                  onClick={() =>
                    app.dialog.set({
                      kind: "instrument",
                      editor,
                      ident: menu.ident,
                    })
                  }
                >
                  Propriedades
                </MenuItem>
                <MenuItem
                  icon={<DeleteRegular />}
                  onClick={() => editor.deleteInstrument(menu.ident)}
                >
                  Excluir instrumento
                </MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        )}
      </div>
    </div>
  );
}
