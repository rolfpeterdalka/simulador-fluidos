/**
 * Galeria de desenvolvimento: todos os símbolos registrados, em repouso ou
 * com as variáveis de animação no estado acionado, com os conectores marcados.
 */
import { getClass } from '@sf/catalog';
import { connectorPoint, drawSymbol, standardSymbols, type SymbolDef, WIRED } from '@sf/symbols';

// Parâmetros da URL: ?scale=6&q=hyd.&act=1 (mantêm a vista entre recargas).
const url = new URLSearchParams(location.search);
const SCALE = Number(url.get('scale') ?? 3);
const registry = standardSymbols();
/** Valores de teste do estado acionado; nas válvulas direcionais, a primeira caixa. */
const active =
  (classId: string) =>
  (name: string): number | undefined =>
    name === 'PIC_x' && classId.includes('DirectionalValve')
      ? 0
      : ({ PIC_x: 1, mode: 2, signal: 1, signal_14: 1, brightness: 1, tripped: 1, PIC_DV_x: 1, PIC_PV_x: 1, PIC_x2: 1, p: 6e5, dp: 2e5 } as Record<string, number>)[name];

const bar = document.createElement('div');
bar.style.cssText = 'position:sticky;top:0;background:#f3f3f3;padding:8px;border-bottom:1px solid #ccc;z-index:1';
bar.innerHTML = '<label><input type="checkbox" id="act"> Acionado</label> <input id="q" placeholder="Filtrar" style="margin-left:12px">';
document.body.append(bar);
const grid = document.createElement('div');
grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;padding:8px';
document.body.append(grid);

function card(classId: string, sym: SymbolDef, acted: boolean): HTMLElement {
  const box = document.createElement('div');
  box.dataset.id = classId.toLowerCase();
  box.style.cssText = 'border:1px solid #ddd;padding:4px;background:#fff';
  const pad = 6;
  const c = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  const w = (sym.width + 2 * pad) * SCALE;
  const h = (sym.height + 2 * pad) * SCALE;
  c.width = w * dpr;
  c.height = h * dpr;
  c.style.width = `${w}px`;
  c.style.height = `${h}px`;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.scale(dpr * SCALE, dpr * SCALE);
  g.translate(pad, pad);
  g.strokeStyle = '#e8e8e8';
  g.lineWidth = 0.3;
  g.strokeRect(0, 0, sym.width, sym.height);
  const values = acted ? active(classId) : undefined;
  drawSymbol(g, sym, { values, pixelsPerUnit: SCALE * dpr, displays: true });
  for (const k of sym.connectors) {
    const at = connectorPoint(sym, k, values);
    g.beginPath();
    g.arc(at.x, at.y, WIRED.has(k.type) ? 1.2 : 1.8, 0, 2 * Math.PI);
    g.strokeStyle = WIRED.has(k.type) ? '#0078d4' : '#d83b01';
    g.lineWidth = 0.4;
    g.stroke();
  }
  const title = document.createElement('div');
  title.style.cssText = 'font-size:11px;max-width:' + Math.max(w, 140) + 'px';
  title.textContent = `${getClass(classId)?.title ?? ''} — ${classId}`;
  box.append(c, title);
  return box;
}

function render(): void {
  const acted = (document.getElementById('act') as HTMLInputElement).checked;
  grid.replaceChildren();
  for (const id of registry.classIds().sort()) {
    const sym = registry.create({ classId: id, params: {} });
    if (sym) grid.append(card(id, sym, acted));
  }
  filter();
}

function filter(): void {
  const q = (document.getElementById('q') as HTMLInputElement).value.toLowerCase();
  for (const el of grid.children) (el as HTMLElement).style.display = (el as HTMLElement).dataset.id?.includes(q) ? '' : 'none';
}

(document.getElementById('act') as HTMLInputElement).checked = url.get('act') === '1';
(document.getElementById('q') as HTMLInputElement).value = url.get('q') ?? '';
document.getElementById('act')?.addEventListener('change', render);
document.getElementById('q')?.addEventListener('input', filter);
render();
