/**
 * Miniatura de um símbolo da biblioteca (4.3), ajustada ao quadro: o
 * símbolo da classe em repouso, ou os objetos da página embutida de um
 * símbolo de biblioteca do usuário; o diagrama de estados tem desenho próprio.
 */
import { tokens } from '@fluentui/react-components';
import type { CircuitPage } from '@sf/document';
import { DIAGRAM_CLASS, paintScene, type Scene, SceneBuilder } from '@sf/editor';
import { drawSymbol, standardSymbols } from '@sf/symbols';
import { useEffect, useRef } from 'react';

const registry = standardSymbols();
const PAD = 2;
let builder: SceneBuilder | undefined;
const scenes = new WeakMap<CircuitPage, Scene>();

/** Cena da página embutida, guardada enquanto a página existir. */
function sceneOf(page: CircuitPage): Scene {
  let scene = scenes.get(page);
  if (!scene) {
    builder ??= new SceneBuilder(registry);
    scene = builder.build(page);
    scenes.set(page, scene);
  }
  return scene;
}

/** Desenha os objetos da página ajustados ao quadro de `size` pixels CSS. */
export function drawPageThumb(g: CanvasRenderingContext2D, page: CircuitPage, size: number, dpr: number, color: string): void {
  const b = sceneOf(page).bounds;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  if (!b) return;
  const k = Math.min((size - 2 * PAD) / Math.max(b.w, 1), (size - 2 * PAD) / Math.max(b.h, 1), 4);
  g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (size / 2 - (b.x + b.w / 2) * k), dpr * (size / 2 - (b.y + b.h / 2) * k));
  paintScene(g, sceneOf(page), color, k * dpr);
}

/** Moldura com duas curvas, uma em degraus: o diagrama de estados (9.3). */
function drawDiagramGlyph(g: CanvasRenderingContext2D, size: number, dpr: number, color: string): void {
  g.setTransform(dpr * (size / 28), 0, 0, dpr * (size / 28), 0, 0);
  g.lineWidth = 1.2;
  g.strokeStyle = color;
  g.strokeRect(3.5, 5.5, 21, 17);
  g.beginPath();
  g.moveTo(6, 12);
  g.lineTo(10, 12);
  g.lineTo(10, 8);
  g.lineTo(17, 8);
  g.lineTo(17, 12);
  g.lineTo(22, 12);
  g.stroke();
  g.strokeStyle = '#0063b1';
  g.beginPath();
  g.moveTo(6, 20);
  g.lineTo(10, 20);
  g.lineTo(17, 15);
  g.lineTo(22, 15);
  g.stroke();
}

export function SymbolThumb({ classId, page, size = 28 }: { classId?: string | undefined; page?: CircuitPage | undefined; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (page) {
      const g = canvas?.getContext('2d');
      if (!canvas || !g) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      drawPageThumb(g, page, size, dpr, getComputedStyle(canvas).color);
      return;
    }
    if (!classId) return;
    if (classId === DIAGRAM_CLASS) {
      const g = canvas?.getContext('2d');
      if (!canvas || !g) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      drawDiagramGlyph(g, size, dpr, getComputedStyle(canvas).color);
      return;
    }
    const sym = registry.create({ classId, params: {} });
    const g = canvas?.getContext('2d');
    if (!canvas || !sym || !g) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const k = Math.min((size - 2 * PAD) / sym.width, (size - 2 * PAD) / sym.height);
    g.setTransform(dpr * k, 0, 0, dpr * k, (dpr * (size - sym.width * k)) / 2, (dpr * (size - sym.height * k)) / 2);
    drawSymbol(g, sym, { pixelsPerUnit: k * dpr, color: getComputedStyle(canvas).color });
  }, [classId, page, size]);
  return <canvas ref={ref} aria-hidden style={{ width: size, height: size, flexShrink: 0, color: tokens.colorNeutralForeground1 }} />;
}
