/**
 * Prévia do quadro de desenho (6.2) numa folha do tamanho dado: o quadro
 * paramétrico e os objetos de uma página usada como quadro, com os textos
 * no escopo recebido (os valores da página, ou os nomes no editor de quadros).
 */
import { tokens } from '@fluentui/react-components';
import { createPage, type DrawingFrame, frameObjects } from '@sf/document';
import { layoutFrame, paintFrame, paintScene, SceneBuilder, type TextScope, UNITS_PER_MM } from '@sf/editor';
import { cachedImage, standardSymbols } from '@sf/symbols';
import { useEffect, useReducer, useRef } from 'react';

let builder: SceneBuilder | undefined;

export interface FramePreviewProps {
  frame: DrawingFrame | undefined;
  /** Folha, em mm. */
  sheet: { width: number; height: number };
  scope: TextScope;
  width?: number;
  height?: number;
  /** Retângulos a destacar (por exemplo a célula escolhida), em unidades da folha. */
  marks?: readonly { x: number; y: number; w: number; h: number }[];
}

export function FramePreview({ frame, sheet, scope, width = 240, height = 240, marks = [] }: FramePreviewProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Imagens do carimbo (logotipos) chegam depois: redesenha quando carregam.
  const [loads, loaded] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const g = canvas.getContext('2d');
    if (!g) return;
    const rect = { x: 0, y: 0, w: sheet.width * UNITS_PER_MM, h: sheet.height * UNITS_PER_MM };
    const k = Math.min((width - 12) / Math.max(rect.w, 1), (height - 12) / Math.max(rect.h, 1));
    const ox = (width - rect.w * k) / 2;
    const oy = (height - rect.h * k) / 2;
    g.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, rect.w, rect.h);
    g.strokeStyle = '#9a9a9a';
    g.lineWidth = 1 / k;
    g.strokeRect(0, 0, rect.w, rect.h);
    if (frame?.spec) {
      const layout = layoutFrame(frame.spec, rect, scope);
      paintFrame(g, layout.picture, k * dpr, '#000000');
      if (loads < 20 && layout.picture.images.some((im) => !cachedImage(im.src))) setTimeout(loaded, 200);
    }
    if (frame?.objects) {
      builder ??= new SceneBuilder(standardSymbols());
      const { objects, symbols } = frameObjects(frame);
      paintScene(g, builder.build({ ...createPage(), objects, symbols }), '#000000', k * dpr, true);
    }
    g.strokeStyle = '#0f6cbd';
    g.lineWidth = 2 / k;
    for (const m of marks) g.strokeRect(m.x, m.y, m.w, m.h);
  }, [frame, sheet.width, sheet.height, scope, width, height, marks, loads]);

  return <canvas ref={ref} role="img" aria-label="Prévia do quadro de desenho" style={{ width, height, display: 'block', flexShrink: 0, background: tokens.colorNeutralBackground3, borderRadius: tokens.borderRadiusMedium }} />;
}
