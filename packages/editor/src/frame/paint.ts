/** Desenho do quadro (6.2) em Canvas 2D: traços com tipo de linha, imagens ajustadas e textos cortados na célula. */
import type { FrameLineType } from '@sf/document';
import { cachedImage } from '@sf/symbols';
import { cssColor, drawTextItem } from '../text/draw.ts';
import type { FramePicture } from './layout.ts';

/** Padrões de traço, em espessuras de linha (ISO 128: traço 12, espaço 3, ponto 1). */
const DASHES: Record<FrameLineType, number[]> = { solid: [], dash: [12, 3], dot: [1, 3], dashdot: [24, 3, 1, 3] };

/** `k`: pixels por unidade; `color`: a cor de reserva (cor gravada inválida). */
export function paintFrame(g: CanvasRenderingContext2D, p: FramePicture, k: number, color: string): void {
  g.save();
  g.lineJoin = 'miter';
  g.lineCap = 'butt';
  for (const s of p.strokes) {
    const [first, ...rest] = s.points;
    if (!first) continue;
    const width = Math.max(s.width, 1 / k);
    g.strokeStyle = cssColor(s.color, color);
    g.lineWidth = width;
    g.setLineDash(DASHES[s.type].map((v) => v * width));
    g.beginPath();
    g.moveTo(first.x, first.y);
    for (const q of rest) g.lineTo(q.x, q.y);
    if (s.closed) g.closePath();
    g.stroke();
  }
  g.setLineDash([]);
  for (const im of p.images) {
    const img = cachedImage(im.src);
    if (!img || im.rect.w <= 0 || im.rect.h <= 0) continue;
    const scale = Math.min(im.rect.w / img.naturalWidth, im.rect.h / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    g.drawImage(img, im.rect.x + (im.rect.w - w) / 2, im.rect.y + (im.rect.h - h) / 2, w, h);
  }
  for (const t of p.texts) {
    if (t.rect.w <= 0 || t.rect.h <= 0) continue;
    g.save();
    g.beginPath();
    g.rect(t.rect.x, t.rect.y, t.rect.w, t.rect.h);
    g.clip();
    drawTextItem(g, { matrix: [1, 0, 0, 1, t.rect.x, t.rect.y], size: { width: t.rect.w, height: t.rect.h }, style: t.style, text: t.text }, color, k, true);
    g.restore();
  }
  g.restore();
}
