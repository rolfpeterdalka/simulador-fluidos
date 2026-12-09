/**
 * Réguas (5.10) e divisões de página (6.3) nas bordas superior e esquerda
 * da janela da página. Seguem a vista da janela: as réguas contam
 * milímetros a partir do canto da folha, clareiam o trecho da folha e marcam
 * o mouse; as faixas mostram os rótulos das colunas (topo) e das linhas
 * (esquerda), as do quadro nos eixos em que ele as mostra ou as da página.
 * No modo especialista, as divisões da página se ajustam com o mouse:
 * arrastar uma divisão interna (só as vizinhas mudam), uma ponta (redimensiona
 * todas proporcionalmente) ou uma faixa inteira.
 */
import {
  type DivisionAxis,
  divisionLabels,
  type DivisionLimits,
  moveBand,
  moveDivision,
  type PageDivisions,
  pageDivisions,
} from "@sf/document";
import type { PageEditor, Point, Rect, ScreenSize, View } from "@sf/editor";
import { darkCss, type Theme, themedContext } from "../app/theme.ts";
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

/** Espessura da régua e da faixa de divisões, em px. */
export const RULER_PX = 18;
export const BAND_PX = 16;
const UNITS_PER_MM = 4;
/** Distância, em px, em que o mouse pega uma divisão. */
const GRIP_PX = 4;
/** Largura mínima de uma faixa ajustada com o mouse: 5 mm. */
const MIN_GAP = 5 * UNITS_PER_MM;
const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];

const COLORS = {
  bar: "#ededed",
  sheet: "#ffffff",
  band: "#e3e3e3",
  hover: "#d6e6f7",
  line: "#8a8a8a",
  text: "#3b3b3b",
  mark: "#0f6cbd",
};
/** Uma cor das barras fora do canvas, no tema em vigor (D165). */
const tone = (c: string, theme: Theme) => (theme === "dark" ? darkCss(c) : c);

/** Passo das marcas, em mm: as maiores (com número) a pelo menos `minPx` uma da outra, as menores a pelo menos 5 px. */
export function rulerStep(
  pxPerMm: number,
  minPx = 50,
): { major: number; minor: number } {
  const major =
    STEPS.find((s) => s * pxPerMm >= minPx) ??
    (STEPS[STEPS.length - 1] as number);
  const minor =
    [10, 5, 2].map((d) => major / d).find((m) => m * pxPerMm >= 5) ?? major;
  return { major, minor };
}

export interface RulerTicks {
  major: { px: number; mm: number }[];
  minor: number[];
}

/** Marcas de uma régua de `length` px cujo começo mostra o ponto `origin` da página (unidades), a `zoom` px por unidade. */
export function rulerTicks(
  origin: number,
  zoom: number,
  length: number,
): RulerTicks {
  const pxPerMm = zoom * UNITS_PER_MM;
  const out: RulerTicks = { major: [], minor: [] };
  if (!(pxPerMm > 0) || length <= 0) return out;
  const { major, minor } = rulerStep(pxPerMm);
  const first = origin / UNITS_PER_MM;
  const ratio = Math.round(major / minor);
  const n1 = Math.floor((first + length / pxPerMm) / minor);
  for (let n = Math.ceil(first / minor); n <= n1; n++) {
    const mm = n * minor;
    const px = (mm - first) * pxPerMm;
    if (n % ratio === 0)
      out.major.push({ px, mm: Math.round(mm * 1000) / 1000 });
    else out.minor.push(px);
  }
  return out;
}

export interface Band {
  from: number;
  to: number;
  label: string;
}

/** Faixas de um eixo em px da janela; sem rótulos gravados, números nas colunas e letras nas linhas (ISO 5457). */
export function bandsOf(
  axis: DivisionAxis,
  style: "numbers" | "upper",
  origin: number,
  zoom: number,
): Band[] {
  const n = Math.max(0, axis.stops.length - 1);
  const fallback = divisionLabels(n, style);
  return Array.from({ length: n }, (_, i) => ({
    from: ((axis.stops[i] as number) - origin) * zoom,
    to: ((axis.stops[i + 1] as number) - origin) * zoom,
    label: axis.labels[i] || (fallback[i] as string),
  }));
}

/** O que o mouse pega numa faixa: uma divisão (perto dela) ou a faixa inteira. */
export function gripAt(
  bands: readonly Band[],
  px: number,
): { stop: number } | { band: number } | undefined {
  let best: { stop: number; d: number } | undefined;
  bands.forEach((b, i) => {
    for (const [stop, at] of [
      [i, b.from],
      [i + 1, b.to],
    ] as const) {
      const d = Math.abs(px - at);
      if (d <= GRIP_PX && (!best || d < best.d)) best = { stop, d };
    }
  });
  if (best) return { stop: best.stop };
  const band = bands.findIndex((b) => px > b.from && px < b.to);
  return band >= 0 ? { band } : undefined;
}

type Axis = "rows" | "cols";

interface Drag {
  axis: Axis;
  grip: { stop: number } | { band: number };
  start: number;
  from: number[];
  stops: number[];
}

interface BarProps {
  orient: "h" | "v";
  /** Ponto da página no começo da barra e px por unidade. */
  origin: number;
  zoom: number;
  length: number;
  /** Folha no eixo da barra, em unidades. */
  sheet: [number, number];
  pointer: number | undefined;
  ruler: boolean;
  axis: DivisionAxis | undefined;
  /** Com o ajuste pelo mouse ligado (modo especialista e divisões da página). */
  adjust: ((d: Omit<Drag, "stops">) => void) | undefined;
  dragging: boolean;
  onMove: (along: number) => void;
  theme: Theme;
}

function Bar({
  orient,
  origin,
  zoom,
  length,
  sheet,
  pointer,
  ruler,
  axis,
  adjust,
  dragging,
  onMove,
  theme,
}: BarProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<number>();
  const band = axis ? BAND_PX : 0;
  const thick = band + (ruler ? RULER_PX : 0);
  const style = orient === "h" ? "numbers" : "upper";
  const bands = axis ? bandsOf(axis, style, origin, zoom) : [];

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const frame = requestAnimationFrame(() => {
      const dpr = window.devicePixelRatio || 1;
      const [w, h] = orient === "h" ? [length, thick] : [thick, length];
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;
      const plain = canvas.getContext("2d");
      if (!plain) return;
      const g = themedContext(plain, theme);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      // Desenho num sistema "ao longo" × "através"; na vertical, os eixos trocam.
      const rect = (a: number, c: number, la: number, lc: number) =>
        orient === "h" ? g.fillRect(a, c, la, lc) : g.fillRect(c, a, lc, la);
      const seg = (a0: number, c0: number, a1: number, c1: number) => {
        g.beginPath();
        if (orient === "h") {
          g.moveTo(a0, c0);
          g.lineTo(a1, c1);
        } else {
          g.moveTo(c0, a0);
          g.lineTo(c1, a1);
        }
        g.stroke();
      };
      g.lineWidth = 1;
      g.font = "9px sans-serif";
      if (axis) {
        g.fillStyle = COLORS.band;
        rect(0, 0, length, band);
        bands.forEach((b, i) => {
          if (i === hover) {
            g.fillStyle = COLORS.hover;
            rect(b.from, 0, b.to - b.from, band);
          }
          g.strokeStyle = COLORS.line;
          seg(Math.round(b.from) + 0.5, 0, Math.round(b.from) + 0.5, band);
          seg(Math.round(b.to) + 0.5, 0, Math.round(b.to) + 0.5, band);
          const mid = (b.from + b.to) / 2;
          g.save();
          g.beginPath();
          if (orient === "h") g.rect(b.from, 0, b.to - b.from, band);
          else g.rect(0, b.from, band, b.to - b.from);
          g.clip();
          g.fillStyle = COLORS.text;
          g.font = "10px sans-serif";
          g.textAlign = "center";
          g.textBaseline = "middle";
          if (orient === "h") g.fillText(b.label, mid, band / 2 + 0.5);
          else g.fillText(b.label, band / 2, mid + 0.5);
          g.restore();
        });
      }
      if (ruler) {
        const c0 = band;
        const c1 = thick;
        g.fillStyle = COLORS.bar;
        rect(0, c0, length, RULER_PX);
        g.fillStyle = COLORS.sheet;
        const s0 = (sheet[0] - origin) * zoom;
        const s1 = (sheet[1] - origin) * zoom;
        rect(s0, c0, s1 - s0, RULER_PX);
        const ticks = rulerTicks(origin, zoom, length);
        g.strokeStyle = COLORS.line;
        for (const px of ticks.minor)
          seg(Math.round(px) + 0.5, c1, Math.round(px) + 0.5, c1 - 4);
        g.fillStyle = COLORS.text;
        g.textBaseline = "top";
        g.textAlign = "left";
        for (const t of ticks.major) {
          const a = Math.round(t.px) + 0.5;
          seg(a, c1, a, c0 + 2);
          const label = String(t.mm);
          if (orient === "h") g.fillText(label, a + 2, c0 + 1);
          else {
            g.save();
            g.translate(c0 + 1, a + 2 + g.measureText(label).width);
            g.rotate(-Math.PI / 2);
            g.fillText(label, 0, 0);
            g.restore();
          }
        }
        g.strokeStyle = COLORS.line;
        seg(0, c1 - 0.5, length, c1 - 0.5);
        if (pointer !== undefined) {
          const a = Math.round((pointer - origin) * zoom) + 0.5;
          g.strokeStyle = COLORS.mark;
          seg(a, c0, a, c1);
        }
      }
    });
    return () => cancelAnimationFrame(frame);
  });

  const along = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return orient === "h"
      ? { a: e.clientX - r.left, c: e.clientY - r.top }
      : { a: e.clientY - r.top, c: e.clientX - r.left };
  };
  const gripOf = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = along(e);
    return adjust && p.c < band ? gripAt(bands, p.a) : undefined;
  };
  const resize = orient === "h" ? "col-resize" : "row-resize";
  const [cursor, setCursor] = useState("default");

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        background: tone(COLORS.bar, theme),
        cursor: dragging ? (cursor === "grab" ? "grabbing" : cursor) : cursor,
      }}
      onPointerMove={(e) => {
        const p = along(e);
        if (dragging) {
          onMove(p.a);
          return;
        }
        const grip = gripOf(e);
        setCursor(!grip ? "default" : "stop" in grip ? resize : "grab");
        const i =
          axis && p.c < band
            ? bands.findIndex((b) => p.a > b.from && p.a < b.to)
            : -1;
        setHover(i >= 0 ? i : undefined);
      }}
      onPointerLeave={() => {
        if (dragging) return;
        setHover(undefined);
        setCursor("default");
      }}
      onPointerDown={(e) => {
        const grip = e.button === 0 ? gripOf(e) : undefined;
        if (!grip || !adjust || !axis) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        adjust({
          axis: orient === "h" ? "cols" : "rows",
          grip,
          start: origin + along(e).a / zoom,
          from: axis.stops,
        });
      }}
    />
  );
}

export interface EdgeBarsProps {
  editor: PageEditor;
  view: View;
  size: ScreenSize;
  sheet: Rect;
  pointer: Point | undefined;
  divisions: PageDivisions;
  rulers: boolean;
  showDivisions: boolean;
  /** Modo especialista: ajuste das divisões da página com o mouse. */
  expert: boolean;
  theme: Theme;
}

/** Os três pedaços da grade da janela: o canto, a barra de cima e a da esquerda. */
export function EdgeBars({
  editor,
  view,
  size,
  sheet,
  pointer,
  divisions,
  rulers,
  showDivisions,
  expert,
  theme,
}: EdgeBarsProps) {
  const [drag, setDrag] = useState<Drag>();
  const own = editor.state.frame?.layout?.divisions ?? {};
  const shown: PageDivisions = drag
    ? {
        ...divisions,
        [drag.axis]: { ...divisions[drag.axis], stops: drag.stops },
      }
    : divisions;
  const limits = (axis: Axis): DivisionLimits => ({
    gap: MIN_GAP,
    from: 0,
    to: axis === "cols" ? sheet.w : sheet.h,
  });
  const adjust = (axis: Axis) =>
    expert && showDivisions && !own[axis]
      ? (d: Omit<Drag, "stops">) => setDrag({ ...d, stops: d.from })
      : undefined;
  const onMove = (axis: Axis) => (a: number) => {
    if (!drag || drag.axis !== axis) return;
    const at =
      Math.round(
        ((axis === "cols" ? view.x : view.y) + a / view.zoom) / UNITS_PER_MM,
      ) * UNITS_PER_MM;
    const stops =
      "stop" in drag.grip
        ? moveDivision(drag.from, drag.grip.stop, at, limits(axis))
        : moveBand(
            drag.from,
            drag.grip.band,
            at - Math.round(drag.start / UNITS_PER_MM) * UNITS_PER_MM,
            limits(axis),
          );
    setDrag({ ...drag, stops });
  };

  useEffect(() => {
    if (!drag) return;
    const finish = () => {
      setDrag(undefined);
      if (drag.stops.every((v, i) => v === drag.from[i])) return;
      const page = pageDivisions(editor.state.page.properties);
      editor.setPageProperties({
        divisions: {
          ...page,
          [drag.axis]: { ...page[drag.axis], stops: drag.stops },
        },
      });
    };
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
  }, [drag, editor]);

  const common = { ruler: rulers, dragging: drag !== undefined, theme };
  return (
    <>
      <div
        aria-hidden
        style={{
          gridArea: "1 / 1",
          background: tone(COLORS.bar, theme),
          borderRight: `1px solid ${tone(COLORS.line, theme)}`,
          borderBottom: `1px solid ${tone(COLORS.line, theme)}`,
          boxSizing: "border-box",
        }}
      />
      <div style={{ gridArea: "1 / 2", minWidth: 0, overflow: "hidden" }}>
        <Bar
          {...common}
          orient="h"
          origin={view.x}
          zoom={view.zoom}
          length={size.width}
          sheet={[sheet.x, sheet.x + sheet.w]}
          pointer={pointer?.x}
          axis={showDivisions ? shown.cols : undefined}
          adjust={adjust("cols")}
          onMove={onMove("cols")}
        />
      </div>
      <div style={{ gridArea: "2 / 1", minHeight: 0, overflow: "hidden" }}>
        <Bar
          {...common}
          orient="v"
          origin={view.y}
          zoom={view.zoom}
          length={size.height}
          sheet={[sheet.y, sheet.y + sheet.h]}
          pointer={pointer?.y}
          axis={showDivisions ? shown.rows : undefined}
          adjust={adjust("rows")}
          onMove={onMove("rows")}
        />
      </div>
    </>
  );
}

/** Espessura das barras com os auxílios ligados. */
export function edgeThickness(rulers: boolean, divisions: boolean): number {
  return (rulers ? RULER_PX : 0) + (divisions ? BAND_PX : 0);
}
