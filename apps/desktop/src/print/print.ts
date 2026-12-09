/**
 * Impressão (6.10): as páginas escolhidas viram folhas no papel, com as
 * margens adicionais e a escala; as cópias repetem as folhas, agrupadas ou
 * não. A impressão usa as folhas em SVG num bloco só visível na impressão;
 * o aplicativo de desktop manda para a impressora escolhida, o navegador
 * abre o próprio diálogo. Imprimir em arquivo grava as mesmas folhas em PDF.
 */
import { drawingsToPdf, drawingToSvg, type Drawing, imageDataUrl, imagePixels, loadPageImages, type PageEditor, UNITS_PER_MM } from '@sf/editor';
import type { App } from '../app/app.ts';
import { desktopApi } from '../desktop/api.ts';
import { outputPaint, PRODUCER } from '../export/output.ts';
import type { PrintSettings } from '../settings/settings.ts';
import { orientPaper, PAPER_FORMATS, type PaperFormat, sheetDrawing, type Tiling, tilePage } from './sheets.ts';

export interface PrintChoice {
  settings: PrintSettings;
  /** Percentual do tamanho real, ou ajustar à folha. */
  scale: number | 'fit';
  copies: number;
  /** Agrupar: cada cópia sai inteira antes da próxima. */
  collate: boolean;
  grid: boolean;
}

export function paperFormat(name: string): PaperFormat {
  return PAPER_FORMATS.find((p) => p.name === name) ?? (PAPER_FORMATS[1] as PaperFormat);
}

/** Tamanho da folha de desenho da página, em mm. */
export function pageMm(editor: PageEditor): { width: number; height: number } {
  const s = editor.state.sheet;
  return { width: s.w / UNITS_PER_MM, height: s.h / UNITS_PER_MM };
}

/** O papel orientado (automática: pela página de referência, a ativa). */
export function paperOf(choice: PrintChoice, reference: PageEditor): { width: number; height: number } {
  return orientPaper(paperFormat(choice.settings.paper), choice.settings.orientation, pageMm(reference));
}

export function tilingOf(choice: PrintChoice, paper: { width: number; height: number }, editor: PageEditor): Tiling {
  return tilePage(pageMm(editor), { paper, margins: choice.settings.margins, scale: choice.scale === 'fit' ? 'fit' : choice.scale / 100 });
}

/** As folhas de uma página como desenhos no tamanho do papel. */
export function pageSheets(app: App, editor: PageEditor, choice: PrintChoice, paper: { width: number; height: number }): Drawing[] {
  const tiling = tilingOf(choice, paper, editor);
  const paint = outputPaint(app, editor, { grid: choice.grid, transparent: false });
  return tiling.sheets.map((sheet) => sheetDrawing(editor.state, paint, paper, sheet, tiling.scale));
}

/** A ordem das folhas com as cópias: agrupadas (1 2 3, 1 2 3) ou não (1 1, 2 2, 3 3). */
export function withCopies<T>(sheets: readonly T[], copies: number, collate: boolean): T[] {
  const n = Math.max(1, Math.floor(copies));
  if (collate) return Array.from({ length: n }, () => sheets).flat();
  return sheets.flatMap((s) => Array.from({ length: n }, () => s));
}

async function allSheets(app: App, editors: readonly PageEditor[], choice: PrintChoice, paper: { width: number; height: number }): Promise<Drawing[]> {
  const out: Drawing[] = [];
  for (const editor of editors) {
    await loadPageImages(editor.state, outputPaint(app, editor, { grid: choice.grid, transparent: false }));
    out.push(...pageSheets(app, editor, choice, paper));
  }
  return out;
}

/** Imprimir em arquivo: as folhas (uma vez cada) num PDF. */
export async function sheetsPdf(app: App, editors: readonly PageEditor[], choice: PrintChoice, paper: { width: number; height: number }, title: string): Promise<Uint8Array> {
  const sheets = await allSheets(app, editors, choice, paper);
  return drawingsToPdf(
    sheets.map((drawing) => ({ drawing, widthMm: paper.width, heightMm: paper.height })),
    { title, creator: PRODUCER, image: imagePixels },
  );
}

const ROOT_ID = 'sf-print-root';

/** Monta o bloco de impressão, chama `print` e o desmonta. */
async function withPrintRoot(svgs: readonly string[], paper: { width: number; height: number }, print: () => Promise<void> | void): Promise<void> {
  const w = paper.width;
  const h = paper.height;
  const style = document.createElement('style');
  style.textContent = [
    `@media screen { #${ROOT_ID} { display: none; } }`,
    `@media print {`,
    `  html, body { margin: 0 !important; padding: 0 !important; height: auto !important; min-height: 0 !important; overflow: visible !important; background: #fff !important; }`,
    `  body > *:not(#${ROOT_ID}) { display: none !important; }`,
    `  #${ROOT_ID} { display: block; }`,
    `  #${ROOT_ID} .sf-sheet { width: ${w}mm; height: ${h}mm; overflow: hidden; break-after: page; page-break-after: always; }`,
    `  #${ROOT_ID} .sf-sheet:last-child { break-after: auto; page-break-after: auto; }`,
    `  #${ROOT_ID} svg { display: block; width: ${w}mm; height: ${h}mm; }`,
    `}`,
    `@page { size: ${w}mm ${h}mm; margin: 0; }`,
  ].join('\n');
  const root = document.createElement('div');
  root.id = ROOT_ID;
  // As folhas são SVG gerado aqui (textos escapados, imagens embutidas).
  root.innerHTML = svgs.map((svg) => `<div class="sf-sheet">${svg}</div>`).join('');
  document.head.appendChild(style);
  document.body.appendChild(root);
  try {
    await print();
  } finally {
    root.remove();
    style.remove();
  }
}

/** Manda as folhas para a impressora; responde se imprimiu (falso se o usuário desistiu no diálogo). */
export async function printSheets(app: App, editors: readonly PageEditor[], choice: PrintChoice, paper: { width: number; height: number }, dialog: boolean, title: string): Promise<boolean> {
  const sheets = await allSheets(app, editors, choice, paper);
  // Ids próprios em cada folha impressa, também nas cópias.
  const ordered = withCopies(sheets, choice.copies, choice.collate).map((d, i) => drawingToSvg(d, { widthMm: paper.width, heightMm: paper.height, image: imageDataUrl, ids: `s${i}c`, declaration: false }));
  const api = desktopApi();
  let printed = true;
  const previous = document.title;
  document.title = title;
  try {
    await withPrintRoot(ordered, paper, async () => {
      if (!api) {
        window.print();
        return;
      }
      const r = await api.print({ printer: choice.settings.printer, dialog, width: paper.width, height: paper.height });
      if (!r.ok) {
        if (r.error === 'cancelled' || r.error === 'Print job canceled') printed = false;
        else throw new Error(`A impressão falhou: ${r.error ?? 'motivo desconhecido'}.`);
      }
    });
  } finally {
    document.title = previous;
  }
  return printed;
}

/** SVG de uma folha para a pré-visualização. */
export function sheetSvg(drawing: Drawing, paper: { width: number; height: number }): string {
  return drawingToSvg(drawing, { widthMm: paper.width, heightMm: paper.height, image: imageDataUrl });
}
