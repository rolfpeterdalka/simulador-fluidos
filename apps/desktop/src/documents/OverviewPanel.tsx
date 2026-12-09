/**
 * Visão geral (4.1): miniatura navegável da página ativa. Mostra a folha, os
 * objetos e, num retângulo, a parte da página visível na janela ativa;
 * clicar leva a vista para o ponto e arrastar o retângulo a desloca; a roda
 * muda o zoom da janela ativa.
 */
import { makeStyles, tokens } from '@fluentui/react-components';
import { type PageEditor, paintScene, type Point, type Rect, type ScreenSize, visibleRect } from '@sf/editor';
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { themedContext } from '../app/theme.ts';

const useStyles = makeStyles({
  root: { position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: tokens.colorNeutralBackground3 },
  canvas: { display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor: 'pointer', color: tokens.colorNeutralForeground1 },
  empty: { display: 'grid', placeItems: 'center', height: '100%', color: tokens.colorNeutralForeground3 },
});

/** Margem da miniatura, em pixels. */
const MARGIN = 8;

/** Escala e canto da miniatura que mostram o retângulo inteiro, centrado (sem os limites de zoom das janelas). */
export function overviewMap(r: Rect, box: ScreenSize): { k: number; x: number; y: number } {
  const k = Math.min((box.width - 2 * MARGIN) / Math.max(r.w, 1), (box.height - 2 * MARGIN) / Math.max(r.h, 1));
  return { k, x: r.x + r.w / 2 - box.width / 2 / k, y: r.y + r.h / 2 - box.height / 2 / k };
}

function union(a: Rect, b: Rect | undefined): Rect {
  if (!b) return a;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

export function OverviewPanel({ app }: { app: App }) {
  const styles = useStyles();
  const editor = useStore(app.documents.active);
  return editor ? <Overview app={app} editor={editor} /> : <div className={styles.empty}>Nenhuma página ativa</div>;
}

function Overview({ app, editor }: { app: App; editor: PageEditor }) {
  const styles = useStyles();
  const ref = useRef<HTMLCanvasElement>(null);
  const docs = app.documents;
  const state = useSyncExternalStore(editor.subscribe, () => editor.state);
  useStore(docs.views);
  const theme = useStore(app.theme);
  const [box, setBox] = useState<ScreenSize>({ width: 0, height: 0 });
  /** Deslocamento entre o ponto agarrado e o centro da parte visível, ao arrastar o retângulo. */
  const grab = useRef<Point>({ x: 0, y: 0 });
  const id = docs.activeId;
  const shown = (id === undefined ? undefined : docs.viewportOf(id)) ?? { view: state.view, size: state.size };
  const visible = visibleRect(shown.view, shown.size);
  const bounds = useMemo(() => union(state.sheet, state.scene.bounds), [state.sheet, state.scene]);
  const map = useMemo(() => (box.width > 2 * MARGIN && box.height > 2 * MARGIN ? overviewMap(bounds, box) : undefined), [bounds, box]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const r = canvas.getBoundingClientRect();
      setBox((b) => (b.width === r.width && b.height === r.height ? b : { width: r.width, height: r.height }));
    });
    observer.observe(canvas);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      docs.claimActive(editor);
      editor.zoomBy(e.deltaY < 0 ? 1.25 : 0.8);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      observer.disconnect();
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [docs, editor]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !map) return;
    const frame = requestAnimationFrame(() => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(box.width * dpr);
      const h = Math.round(box.height * dpr);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const plain = canvas.getContext('2d');
      if (!plain) return;
      const g = themedContext(plain, theme);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      const k = map.k * dpr;
      g.setTransform(k, 0, 0, k, -map.x * k, -map.y * k);
      const { sheet } = state;
      g.fillStyle = '#fff';
      g.fillRect(sheet.x, sheet.y, sheet.w, sheet.h);
      g.lineWidth = dpr / k;
      g.strokeStyle = '#8a8a8a';
      g.strokeRect(sheet.x, sheet.y, sheet.w, sheet.h);
      paintScene(g, state.scene, '#000000', k);
      g.fillStyle = 'rgba(0, 120, 212, 0.12)';
      g.fillRect(visible.x, visible.y, visible.w, visible.h);
      g.lineWidth = (1.5 * dpr) / k;
      g.strokeStyle = '#0078d4';
      g.strokeRect(visible.x, visible.y, visible.w, visible.h);
    });
    return () => cancelAnimationFrame(frame);
  }, [map, box, state, visible.x, visible.y, visible.w, visible.h, theme]);

  /** Ponto da página sob o mouse. */
  const at = (e: ReactPointerEvent<HTMLCanvasElement>): Point | undefined => {
    if (!map) return undefined;
    const r = e.currentTarget.getBoundingClientRect();
    return { x: map.x + (e.clientX - r.left) / map.k, y: map.y + (e.clientY - r.top) / map.k };
  };
  /** Centra a vista da janela ativa no ponto, menos o deslocamento agarrado. */
  const go = (p: Point) => {
    docs.claimActive(editor);
    const { view, size } = editor.state;
    const c = { x: p.x - grab.current.x, y: p.y - grab.current.y };
    editor.setView({ ...view, x: c.x - size.width / 2 / view.zoom, y: c.y - size.height / 2 / view.zoom });
  };

  return (
    <div className={styles.root}>
      <canvas
        ref={ref}
        className={styles.canvas}
        aria-label="Visão geral da página"
        onPointerDown={(e) => {
          const p = at(e);
          if (!p || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const inside = p.x >= visible.x && p.x <= visible.x + visible.w && p.y >= visible.y && p.y <= visible.y + visible.h;
          grab.current = inside ? { x: p.x - (visible.x + visible.w / 2), y: p.y - (visible.y + visible.h / 2) } : { x: 0, y: 0 };
          go(p);
        }}
        onPointerMove={(e) => {
          const p = (e.buttons & 1) === 1 ? at(e) : undefined;
          if (p) go(p);
        }}
      />
    </div>
  );
}
