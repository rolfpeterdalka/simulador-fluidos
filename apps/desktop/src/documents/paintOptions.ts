/**
 * Opções de desenho de uma página como a janela dela mostra (8.7, 4.8),
 * também para exportar e imprimir (6.10, 6.11).
 */
import { appearancePaint } from "./appearance-paint.ts";
import { faultWire } from "@sf/circuit";
import { type ConnectObject, suppressesLineAnimation } from "@sf/document";
import {
  type FlowBelt,
  flowing,
  type FrameReader,
  type LineColors,
  type LineItem,
  lineStateColor,
  type PageEditor,
  type PaintOptions,
  type QuantitySettings,
  quantityLabels,
  type Scene,
  type SimulationPaint,
  divisionAt,
} from "@sf/editor";
import { GRAFCET_TEXT_VAR } from "@sf/grafcet";
import type { App } from "../app/app.ts";
import type { SimulationSession } from "../sim/session.ts";
import {
  grafcetPalette,
  lineColorTable,
  type LineColorSettings,
  potentialColor,
} from "../settings/settings.ts";

/** Animação de fluxo (8.7): setas do sentido e a esteira (só na janela, que avança as fases). */
export interface FlowLook {
  arrows: boolean;
  belt?: FlowBelt;
}

/** Componentes do núcleo que podem estar no lugar da linha: a linha com modelo físico e o fio com falha (11.1). */
const lineComponents = (o: ConnectObject): string[] => [
  ...(o.lineRef ? [o.lineRef] : []),
  ...(o.ident ? [faultWire(o.ident)] : []),
];

/** Valores dos símbolos, cores das linhas (opções, 4.8), valores de grandezas e fluxo pelo quadro da simulação (8.7). */
export function simulationPaint(
  session: SimulationSession | undefined,
  editor: PageEditor,
  scene: Scene,
  quantities: QuantitySettings,
  colors: LineColorSettings,
  table: LineColors,
  flow: FlowLook = { arrows: false },
): SimulationPaint | undefined {
  const view = session?.view;
  const page = session ? session.pageOf(editor) : -1;
  if (!view || page < 0) return undefined;
  // O estado do GRAFCET (12.2) vem do motor; o resto, do quadro do núcleo.
  const grafcet = session.grafcetOf(editor);
  const values = grafcet
    ? (ident: string) => grafcet.values(ident) ?? view.values(page, ident)
    : (ident: string) => view.values(page, ident);
  const read: FrameReader = {
    values,
    port: (ident, connector) => view.port(page, ident, connector),
    node: (end) => view.node(page, end),
    pAtm: view.pAtm,
  };
  const labels = quantityLabels(scene, quantities, read);
  // Configuração de falha com a animação suprimida: as linhas ficam na cor normal e sem fluxo (11.2).
  const config = session?.faults.configs[page];
  const animate = !config || !suppressesLineAnimation(config);
  const belt = flow.belt;
  const lineFlow =
    animate && (flow.arrows || belt)
      ? (line: LineItem) => {
          const o = line.object;
          const q = view.lineFlow(page, o.con1, o.con2, lineComponents(o));
          if (!flowing(q, line.type)) return undefined;
          return {
            dir: q > 0 ? (1 as const) : (-1 as const),
            ...(belt ? { phase: belt.phase(line, q) } : {}),
          };
        }
      : undefined;
  return {
    values,
    lineColor: (line) => {
      if (!animate) return undefined;
      // Linhas elétricas pela tensão do nó, quando escolhido nas opções.
      if (line.type === "electric" && colors.byPotential) {
        const u =
          view.node(page, line.object.con1) ??
          view.node(page, line.object.con2);
        if (u !== undefined) return potentialColor(colors.potential, u);
      }
      return lineStateColor(
        line.type,
        view.lineState(page, line.object.con1, line.object.con2, line.type),
        table,
      );
    },
    ...(labels.length ? { labels } : {}),
    ...(grafcet ? { notes: grafcet.notes(scene) } : {}),
    ...(lineFlow ? { flow: lineFlow, flowArrows: flow.arrows } : {}),
    read,
  };
}

/** As opções com que a janela da página desenha agora, sem densidade, grade nem contorno da folha; sem a esteira, que é animação. */
export function pagePaintOptions(
  app: App,
  editor: PageEditor,
): Omit<PaintOptions, "dpr"> {
  const {
    connectorLabels,
    designations,
    linkFrames,
    quantities,
    grafcetText,
    flowDirection,
    referenceArrows,
    pathNumbers,
  } = app.display.state;
  const { lineColors, grafcetColors } = app.settings.value;
  const simulation = simulationPaint(
    app.simulation.sessions.state.get(editor),
    editor,
    editor.state.scene,
    quantities,
    lineColors,
    lineColorTable(lineColors),
    { arrows: flowDirection },
  );
  const diagrams = app.simulation.diagramData(editor);
  const { gridStep: _, ...look } = appearancePaint(app.settings.value);
  return {
    ...look,
    connectorLabels,
    designations,
    linkFrames,
    quantities,
    referenceArrows,
    ...(pathNumbers ? { pathNumbers: (x: number) => divisionAt(editor.state.page, { x, y: 0 }, editor.divisions).column } : {}),
    symbolView: (n: string) => (n === GRAFCET_TEXT_VAR ? grafcetText : undefined),
    symbolPalette: grafcetPalette(grafcetColors),
    ...(simulation ? { simulation } : {}),
    ...(diagrams ? { diagrams } : {}),
  };
}
