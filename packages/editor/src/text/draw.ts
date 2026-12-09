/** Desenho das caixas de texto (5.11) em Canvas 2D: linhas, índices, expoentes, alinhamento e moldura. */
import { parseColor } from '@sf/document';
import type { TextItem } from '../scene.ts';
import { parseMarkup, SCRIPT_SCALE } from './markup.ts';
import { LINE_SPACING, TEXT_PADDING } from './textbox.ts';

/** Linha de base, em alturas de letra a partir do topo da linha. */
const BASELINE = 0.8;
/** Descida do índice e subida do expoente, em alturas de letra. */
const SUB_SHIFT = 0.25;
const SUP_SHIFT = 0.4;

/** "#AARRGGBB" em cor CSS; sem cor válida, a de reserva. */
export function cssColor(argb: string | undefined, fallback: string): string {
  const c = parseColor(argb);
  return c ? `rgba(${c.r}, ${c.g}, ${c.b}, ${Number((c.a / 255).toFixed(3))})` : fallback;
}

/**
 * Desenha a caixa com a matriz dela. `color` é a cor dos símbolos ou a de
 * realce; com `own`, a cor gravada no texto vale no lugar da dos símbolos.
 */
export function drawTextItem(g: CanvasRenderingContext2D, item: Pick<TextItem, 'style' | 'size' | 'text' | 'matrix'>, color: string, pixelsPerUnit: number, own: boolean): void {
  const { style, size, text } = item;
  const ink = own ? cssColor(style.color, color) : color;
  const h = style.height;
  const lines = text.split('\n');
  const total = h * (1 + LINE_SPACING * (lines.length - 1));
  const top = style.valign === 'top' ? TEXT_PADDING : style.valign === 'bottom' ? size.height - TEXT_PADDING - total : (size.height - total) / 2;
  g.save();
  g.transform(...item.matrix);
  g.fillStyle = ink;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  lines.forEach((line, i) => {
    const runs = parseMarkup(line);
    const fonts = runs.map((r) => `${r.shift ? h * SCRIPT_SCALE : h}px ${style.font}`);
    const widths = runs.map((r, j) => {
      g.font = fonts[j] as string;
      return g.measureText(r.text).width;
    });
    const width = widths.reduce((a, b) => a + b, 0);
    let x = style.halign === 'left' ? TEXT_PADDING : style.halign === 'right' ? size.width - TEXT_PADDING - width : (size.width - width) / 2;
    const base = top + i * h * LINE_SPACING + BASELINE * h;
    runs.forEach((r, j) => {
      g.font = fonts[j] as string;
      g.fillText(r.text, x, base + (r.shift < 0 ? SUB_SHIFT * h : r.shift > 0 ? -SUP_SHIFT * h : 0));
      x += widths[j] as number;
    });
  });
  if (style.frame) {
    g.strokeStyle = ink;
    g.lineWidth = Math.max(1, 1 / pixelsPerUnit);
    g.setLineDash([]);
    g.strokeRect(0, 0, size.width, size.height);
  }
  g.restore();
}
