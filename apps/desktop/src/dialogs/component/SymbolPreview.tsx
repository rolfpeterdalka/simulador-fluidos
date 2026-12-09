/**
 * Pré-visualização de um símbolo (editores de 5.7), em repouso, ajustada ao
 * quadro e sem aumentar além de 4 px por unidade. A largura acompanha o
 * diálogo até `width`. `highlight` faz piscar um conector (aba de rótulos, 5.12).
 */
import { tokens } from '@fluentui/react-components';
import { connectorPoint, drawSymbol, type SymbolDef } from '@sf/symbols';
import { useEffect, useRef } from 'react';

const PAD = 8;
const MAX_K = 4;
/** Meio período da piscada, em ms, e a cor do conector destacado. */
const BLINK_MS = 350;
const HIGHLIGHT = '#d13438';

export function SymbolPreview({ symbol, width, height, highlight }: { symbol: SymbolDef; width: number; height: number; highlight?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let lit = true;
    const draw = () => {
      const g = canvas.getContext('2d');
      if (!g) return;
      const w = canvas.clientWidth || width;
      const h = canvas.clientHeight || height;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      const k = Math.min(MAX_K, (w - 2 * PAD) / symbol.width, (h - 2 * PAD) / symbol.height);
      g.setTransform(dpr * k, 0, 0, dpr * k, (dpr * (w - symbol.width * k)) / 2, (dpr * (h - symbol.height * k)) / 2);
      drawSymbol(g, symbol, { pixelsPerUnit: k * dpr, color: getComputedStyle(canvas).color });
      const c = highlight ? symbol.connectors.find((x) => x.name === highlight) : undefined;
      if (c && lit) {
        const p = connectorPoint(symbol, c);
        // O Canvas não lê variáveis CSS: a cor vai fixa.
        g.fillStyle = HIGHLIGHT;
        g.globalAlpha = 0.6;
        g.beginPath();
        g.arc(p.x, p.y, 6 / k, 0, 2 * Math.PI);
        g.fill();
        g.globalAlpha = 1;
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    const timer = highlight
      ? window.setInterval(() => {
          lit = !lit;
          draw();
        }, BLINK_MS)
      : undefined;
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [symbol, width, height, highlight]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label="Pré-visualização do símbolo"
      style={{ width: '100%', maxWidth: width, height, boxSizing: 'border-box', flexShrink: 0, color: tokens.colorNeutralForeground1, background: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium }}
    />
  );
}
