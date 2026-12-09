/**
 * Símbolos de documentação técnica (6.4, 6.6; D143), desenhados do zero pela
 * IEC 60617 e pela IEC 81346: interrupção ou potencial (a linha que continua
 * em outro lugar termina em seta, círculo ou traço), borne (círculo na
 * linha, com o número na régua, o nível e a seta da direção) e cabo (traço
 * oblíquo sobre as linhas, com uma marca em cada ponta; tracejado no
 * chicote, que é só gráfico).
 */
import { Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { type ConnectorType, M, type SymbolContext, type SymbolDef } from '../types.ts';

const KINDS: Readonly<Record<string, ConnectorType>> = {
  pneumatic: 'pneumatic',
  hydraulic: 'hydraulic',
  electric: 'electric',
  digital: 'digital',
  grafcet: 'grafcet',
};

/** Interrupção: conector à esquerda; a seta aponta para onde a linha continua. */
function interruption(ctx: SymbolContext): SymbolDef {
  const type = KINDS[ctx.params.kind ?? 'electric'] ?? 'electric';
  const look = ctx.params.look ?? 'arrow';
  const s = new Sym(3 * M, 2 * M);
  const y = M;
  s.pin('A', type, 0, y, 'w');
  if (look === 'circle') s.line(0, y, 1.6 * M, y).circle(2.2 * M, y, 0.6 * M);
  else if (look === 'bar') s.line(0, y, 2.4 * M, y).line(2.4 * M, 0.3 * M, 2.4 * M, 1.7 * M, { width: 1.5 });
  else s.line(0, y, 1.5 * M, y).path([1.5 * M, 0.3 * M, 2.7 * M, y, 1.5 * M, 1.7 * M]);
  return s.done();
}

const DIRECTION_ARROW = 0.9 * M;

/** Borne: círculo na linha vertical, conectores 1 em cima e 2 embaixo. */
function terminal(ctx: SymbolContext): SymbolDef {
  const s = new Sym(2 * M, 4 * M);
  const cx = M;
  const r = 0.55 * M;
  s.line(cx, 0, cx, 2 * M - r).circle(cx, 2 * M, r).line(cx, 2 * M + r, cx, 4 * M);
  s.pin('1', 'electric', cx, 0, 'n').pin('2', 'electric', cx, 4 * M, 's');
  const position = ctx.params.position ?? '1';
  const level = ctx.params.showLevel === 'true' ? `.${ctx.params.level ?? '1'}` : '';
  s.text(cx + r + 1.5, 2 * M, `${position}${level}`, 4, { align: 'left' });
  const direction = ctx.params.direction ?? 'none';
  if (ctx.params.showDirection === 'true' && direction !== 'none') {
    // Seta para o armário (interna) aponta para cima; para o campo (externa), para baixo.
    const up = direction === 'in';
    const x = cx - r - 1.5;
    const [from, to] = up ? [2.8 * M, 1.2 * M] : [1.2 * M, 2.8 * M];
    s.line(x, from, x, to, { end: 'arrow', width: 0.5 });
  }
  return s.done();
}

const num = (v: string | undefined, fallback: number) => {
  const n = Number((v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
};

/** Cabo: traço de (0, 0) a (dx, dy) no retângulo do símbolo, com uma marca perpendicular em cada ponta. */
function cable(ctx: SymbolContext): SymbolDef {
  const dx = num(ctx.params.dx, 40);
  const dy = num(ctx.params.dy, 0);
  const w = Math.max(Math.abs(dx), 1);
  const h = Math.max(Math.abs(dy), 1);
  const s = new Sym(w, h);
  const x1 = dx < 0 ? w : 0;
  const y1 = dy < 0 ? h : 0;
  const x2 = x1 + dx;
  const y2 = y1 + dy;
  const harness = ctx.params.harness === 'true';
  s.line(x1, y1, x2, y2, harness ? { dash: 'dash' } : {});
  const len = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [(-dy / len) * 0.6 * M, (dx / len) * 0.6 * M];
  for (const [x, y] of [
    [x1, y1],
    [x2, y2],
  ] as const)
    s.line(x - nx, y - ny, x + nx, y + ny);
  return s.done();
}

export function registerCad(r: SymbolRegistry): void {
  r.register('Cad.Interruption', interruption);
  r.register('Cad.Terminal', terminal);
  r.register('Cad.Cable', cable);
}
