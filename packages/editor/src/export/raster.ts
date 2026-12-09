/**
 * Exportação da página como imagem (6.11): a página é desenhada em faixas
 * num Canvas na resolução pedida e cada faixa vai ao codificador, com
 * pausa entre elas para a interface responder e a exportação poder ser
 * cancelada. O JPEG sai do próprio Canvas, então precisa caber num só.
 */
import type { Rect } from '../geometry.ts';
import type { EditorState } from '../state.ts';
import { UNITS_PER_MM } from '../frame/layout.ts';
import { type ColorDepth, concatBytes, createEncoder, type RasterFormat } from './images.ts';
import { type ExportPaint, paintForExport, withBase } from './page.ts';

export type ImageFormat = RasterFormat | 'jpeg';

export interface RasterOptions extends ExportPaint {
  format: ImageFormat;
  /** Pontos por polegada. */
  dpi: number;
  depth: ColorDepth;
  /** Qualidade do JPEG, de 0 a 1. */
  quality?: number;
  signal?: AbortSignal;
  /** Fração pronta, de 0 a 1. */
  onProgress?: (done: number) => void;
}

/** Lados e pixels máximos: o Canvas de uma faixa e o tamanho do arquivo sem compressão. */
export const RASTER_LIMITS: Record<ImageFormat, { side: number; pixels: number }> = {
  png: { side: 32000, pixels: 400e6 },
  tiff: { side: 32000, pixels: 400e6 },
  gif: { side: 32000, pixels: 400e6 },
  bmp: { side: 32000, pixels: 150e6 },
  jpeg: { side: 16000, pixels: 100e6 },
};

/** Pixels da imagem de uma área da página na resolução pedida. */
export function rasterSize(area: Rect, dpi: number): { width: number; height: number } {
  const f = dpi / 25.4 / UNITS_PER_MM;
  return { width: Math.max(1, Math.round(area.w * f)), height: Math.max(1, Math.round(area.h * f)) };
}

/** Motivo de não exportar nesse tamanho, ou undefined. */
export function rasterProblem(format: ImageFormat, size: { width: number; height: number }): string | undefined {
  const lim = RASTER_LIMITS[format];
  if (size.width > lim.side || size.height > lim.side) return `Imagem grande demais (${size.width} × ${size.height} pixels; no máximo ${lim.side} de lado). Diminua a resolução.`;
  if (size.width * size.height > lim.pixels) return `Imagem grande demais (${Math.round((size.width * size.height) / 1e6)} megapixels; no máximo ${lim.pixels / 1e6}). Diminua a resolução.`;
  return undefined;
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement | OffscreenCanvas; g: Context } {
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height });
  const g = canvas.getContext('2d', { willReadFrequently: true }) as Context | null;
  if (!g) throw new Error('Sem Canvas para desenhar a imagem.');
  return { canvas, g };
}

const pause = () => new Promise<void>((done) => setTimeout(done, 0));

function aborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Exportação cancelada.', 'AbortError');
}

/** Tamanho máximo de uma faixa, em pixels. */
const STRIP_PIXELS = 4e6;

export async function renderRaster(s: EditorState, opts: RasterOptions): Promise<Uint8Array> {
  const area = opts.area ?? s.sheet;
  const { width, height } = rasterSize(area, opts.dpi);
  const problem = rasterProblem(opts.format, { width, height });
  if (problem) throw new Error(problem);
  const f = width / area.w;
  const transparent = !!opts.transparent && opts.format !== 'jpeg' && (opts.depth === 'rgba' || opts.depth === 'palette');
  const paintOpts: ExportPaint = { ...opts, area, transparent };
  const draw = (g: Context, top: number) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    paintForExport(withBase(g as CanvasRenderingContext2D, [f, 0, 0, f, 0, -top]), s, paintOpts);
  };

  if (opts.format === 'jpeg') {
    const { canvas, g } = makeCanvas(width, height);
    draw(g, 0);
    opts.onProgress?.(0.5);
    await pause();
    aborted(opts.signal);
    const type = 'image/jpeg';
    const quality = opts.quality ?? 0.92;
    const blob = 'convertToBlob' in canvas ? await canvas.convertToBlob({ type, quality }) : await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
    if (!blob) throw new Error('O navegador não gerou o JPEG.');
    opts.onProgress?.(1);
    return new Uint8Array(await blob.arrayBuffer());
  }

  const enc = createEncoder(opts.format, width, height, opts.depth, { dpi: opts.dpi, transparent });
  const strip = Math.max(1, Math.min(height, Math.floor(STRIP_PIXELS / width)));
  const { g } = makeCanvas(width, strip);
  for (let top = 0; top < height; top += strip) {
    aborted(opts.signal);
    const rows = Math.min(strip, height - top);
    draw(g, top);
    await enc.rows(g.getImageData(0, 0, width, rows).data, rows);
    opts.onProgress?.((top + rows) / height);
    await pause();
  }
  aborted(opts.signal);
  return concatBytes(await enc.finish());
}
