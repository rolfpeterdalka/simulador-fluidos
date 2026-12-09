/**
 * Desenho de uma página para exportar e imprimir (6.10, 6.11): o mesmo
 * desenho da tela, sem seleção, prévias, auxílios nem contorno da folha,
 * com a vista exatamente sobre a área pedida, em escala 1 (espessuras como
 * a 100%). A resolução e o recorte por faixas entram por uma transformação
 * de base aplicada antes de toda transformação do desenho.
 */
import { cachedImage, imagesSettled } from '@sf/symbols';
import type { Rect } from '../geometry.ts';
import { LIGHT_PALETTE, paint, type PaintOptions } from '../paint.ts';
import type { EditorState } from '../state.ts';
import { UNITS_PER_MM } from '../frame/layout.ts';
import { IDENTITY, invert, type Matrix, multiply, RecordingContext, type Drawing } from './recorder.ts';
import type { PdfImage } from './pdf.ts';

export interface ExportPaint extends Omit<PaintOptions, 'dpr' | 'sheetEdge' | 'palette'> {
  /** Sem fundo: nem a área de trabalho nem a folha são pintadas (6.11). */
  transparent?: boolean;
  /** Área da página, em unidades; padrão a folha. */
  area?: Rect;
}

/** O estado da página para exportar: sem seleção, prévias nem auxílios, com a vista sobre a área em escala 1. */
export function exportState(s: EditorState, area: Rect): EditorState {
  const { insert: _insert, linkFocus: _focus, pointer: _pointer, ...rest } = s;
  return { ...rest, selection: new Set(), overlay: {}, view: { ...s.view, x: area.x, y: area.y, zoom: 1 }, size: { width: area.w, height: area.h } };
}

/** Desenha a página num Canvas 2D (real ou de gravação) com a área a partir da origem, 1 px por unidade antes da base. */
export function paintForExport(g: CanvasRenderingContext2D, s: EditorState, opts: ExportPaint = {}): void {
  const { transparent, area = s.sheet, ...rest } = opts;
  const palette = transparent ? { ...LIGHT_PALETTE, workspace: 'transparent', sheet: 'transparent' } : { ...LIGHT_PALETTE, workspace: LIGHT_PALETTE.sheet };
  paint(g, exportState(s, area), { ...rest, dpr: 1, sheetEdge: false, palette });
}

/** Grava a página como lista vetorial (SVG, PDF e impressão); 1 px gravado = 1 unidade. */
export function recordPage(s: EditorState, opts: ExportPaint = {}): Drawing {
  const area = opts.area ?? s.sheet;
  const g = new RecordingContext(area.w, area.h);
  paintForExport(g.context, s, opts);
  return g.drawing();
}

/** Tamanho em milímetros de uma área da página. */
export function areaMm(area: Rect): { width: number; height: number } {
  return { width: area.w / UNITS_PER_MM, height: area.h / UNITS_PER_MM };
}

/**
 * Um Canvas 2D em que a `base` fica antes de toda transformação que o
 * desenho define (resolução da exportação, faixa da imagem grande).
 */
export function withBase(g: CanvasRenderingContext2D, base: Matrix): CanvasRenderingContext2D {
  const inverse = invert(base);
  const set = (m: Matrix) => g.setTransform(...multiply(base, m));
  const asMatrix = (a: number | DOMMatrix2DInit, b: number, c: number, d: number, e: number, f: number): Matrix => (typeof a === 'object' ? [a.a ?? 1, a.b ?? 0, a.c ?? 0, a.d ?? 1, a.e ?? 0, a.f ?? 0] : [a, b, c, d, e, f]);
  const methods: Record<string, unknown> = {
    setTransform: (a: number | DOMMatrix2DInit = 1, b = 0, c = 0, d = 1, e = 0, f = 0) => set(asMatrix(a, b, c, d, e, f)),
    resetTransform: () => set(IDENTITY),
    getTransform: () => {
      const t = g.getTransform();
      const m = multiply(inverse, [t.a, t.b, t.c, t.d, t.e, t.f]);
      return new DOMMatrix([...m]);
    },
  };
  return new Proxy(g, {
    get(target, prop) {
      if (typeof prop === 'string' && prop in methods) return methods[prop];
      const v = Reflect.get(target, prop, target) as unknown;
      return typeof v === 'function' ? (v as (...args: unknown[]) => unknown).bind(target) : v;
    },
    set(target, prop, value) {
      return Reflect.set(target, prop, value, target);
    },
  });
}

/**
 * Espera as imagens da página carregarem: um desenho de ensaio pede as que
 * faltam e a exportação só segue quando todas abriram (ou falharam).
 */
export async function loadPageImages(s: EditorState, opts: ExportPaint = {}): Promise<void> {
  for (let i = 0; i < 3; i++) {
    recordPage(s, opts);
    if (!(await imagesSettled())) return;
  }
}

function imageCanvas(src: string): { g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D; w: number; h: number; canvas: HTMLCanvasElement | OffscreenCanvas } | undefined {
  const img = cachedImage(src);
  if (!img) return undefined;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : undefined;
  const g = canvas?.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null | undefined;
  if (!canvas || !g) return undefined;
  g.drawImage(img, 0, 0);
  return { g, w, h, canvas };
}

/** Pixels de uma imagem já carregada, para o PDF. */
export function imagePixels(src: string): PdfImage | undefined {
  try {
    const c = imageCanvas(src);
    if (!c) return undefined;
    return { width: c.w, height: c.h, rgba: c.g.getImageData(0, 0, c.w, c.h).data };
  } catch {
    return undefined;
  }
}

/** Endereço embutível (data:) de uma imagem, para o SVG. */
export function imageDataUrl(src: string): string | undefined {
  if (src.startsWith('data:')) return src;
  try {
    const c = imageCanvas(src);
    if (!c || !('toDataURL' in c.canvas)) return undefined;
    return c.canvas.toDataURL('image/png');
  } catch {
    return undefined;
  }
}
