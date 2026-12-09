/**
 * Saída das páginas para exportar (6.11) e imprimir (6.10): quais páginas
 * existem, com que nome, e os bytes de cada formato. O desenho é o da
 * janela da página (opções de exibição e simulação), sem auxílios.
 */
import { walkPages } from '@sf/document';
import { areaMm, type ColorDepth, drawingsToPdf, drawingToSvg, drawingToWmf, type ExportPaint, imageDataUrl, type ImageFormat, imagePixels, loadPageImages, type PageEditor, type PdfPage, recordPage, renderRaster } from '@sf/editor';
import type { App } from '../app/app.ts';
import { pagePaintOptions } from '../documents/paintOptions.ts';
import type { ExportKind } from '../files/host.ts';
import { labelOf } from '../project/controller.ts';

export const PRODUCER = 'Simulador de circuitos';

export interface OutputPage {
  editor: PageEditor;
  label: string;
}

/** As páginas do projeto na ordem da árvore, depois as avulsas abertas. */
export function outputPages(app: App): OutputPage[] {
  const out: OutputPage[] = [];
  const seen = new Set<PageEditor>();
  const tree = app.project.project?.tree;
  if (tree)
    for (const page of walkPages(tree.root)) {
      const editor = app.project.editorOf(page);
      seen.add(editor);
      out.push({ editor, label: labelOf(page, editor) });
    }
  for (const open of app.documents.all())
    if (!seen.has(open.editor)) {
      seen.add(open.editor);
      out.push({ editor: open.editor, label: app.workspace.titleOf(open) });
    }
  return out;
}

/** Nome de arquivo sugerido para uma página. */
export function pageFileName(app: App, editor: PageEditor): string {
  const label = outputPages(app).find((p) => p.editor === editor)?.label ?? 'Página';
  return label.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'Página';
}

/** Opções do desenho de uma página para a saída: as da janela, com ou sem a grade e o fundo. */
export function outputPaint(app: App, editor: PageEditor, choice: { grid: boolean; transparent: boolean }): ExportPaint {
  return { ...pagePaintOptions(app, editor), ...(choice.grid ? { grid: editor.grid } : {}), transparent: choice.transparent };
}

/** As páginas num PDF, uma folha cada no tamanho dela. */
export async function pagesPdf(app: App, editors: readonly PageEditor[], choice: { grid: boolean; transparent: boolean }, title: string): Promise<Uint8Array> {
  const pages: PdfPage[] = [];
  for (const editor of editors) {
    const opts = outputPaint(app, editor, choice);
    await loadPageImages(editor.state, opts);
    const drawing = recordPage(editor.state, opts);
    const mm = areaMm(editor.state.sheet);
    pages.push({ drawing, widthMm: mm.width, heightMm: mm.height });
  }
  return drawingsToPdf(pages, { title, creator: PRODUCER, image: imagePixels });
}

export type ExportFormat = ImageFormat | 'svg' | 'pdf' | 'wmf';

export const FORMAT_KIND: Record<ExportFormat, ExportKind> = { png: 'png', jpeg: 'jpeg', bmp: 'bmp', tiff: 'tiff', gif: 'gif', svg: 'svg', pdf: 'pdf', wmf: 'wmf' };

export interface ExportChoice {
  format: ExportFormat;
  /** Pontos por polegada (imagens). */
  dpi: number;
  depth: ColorDepth;
  /** Qualidade do JPEG, de 1 a 100. */
  quality: number;
  transparent: boolean;
  grid: boolean;
  /** PDF: só a página ativa ou todas. */
  allPages: boolean;
}

/** Os bytes do arquivo exportado. */
export async function exportBytes(app: App, editor: PageEditor, choice: ExportChoice, title: string, run: { signal?: AbortSignal; onProgress?: (done: number) => void } = {}): Promise<Uint8Array> {
  if (choice.format === 'pdf') return pagesPdf(app, choice.allPages ? outputPages(app).map((p) => p.editor) : [editor], choice, title);
  const opts = outputPaint(app, editor, choice);
  await loadPageImages(editor.state, opts);
  if (choice.format === 'wmf') {
    const mm = areaMm(editor.state.sheet);
    return drawingToWmf(recordPage(editor.state, opts), { widthMm: mm.width, heightMm: mm.height, image: imagePixels });
  }
  if (choice.format === 'svg') {
    const mm = areaMm(editor.state.sheet);
    return new TextEncoder().encode(drawingToSvg(recordPage(editor.state, opts), { widthMm: mm.width, heightMm: mm.height, image: imageDataUrl, title }));
  }
  return renderRaster(editor.state, { ...opts, format: choice.format, dpi: choice.dpi, depth: choice.depth, quality: choice.quality / 100, ...(run.signal ? { signal: run.signal } : {}), ...(run.onProgress ? { onProgress: run.onProgress } : {}) });
}
