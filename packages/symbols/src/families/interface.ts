/** Derivações em T como componente (classes MultiPin): quatro conectores A no mesmo nó. */
import { Sym } from '../draw.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type ConnectorType, type SymbolDef } from '../types.ts';

function junction(type: ConnectorType): SymbolDef {
  const s = new Sym(2 * M, 2 * M);
  s.circle(M, M, 1.5, { fill: 'stroke' });
  s.line(M, 0, M, 2 * M).line(0, M, 2 * M, M);
  s.pin('A', type, M, 0, 'n').pin('A', type, 2 * M, M, 'e').pin('A', type, M, 2 * M, 's').pin('A', type, 0, M, 'w');
  return s.done();
}

export function registerInterfaces(r: SymbolRegistry): void {
  r.register('Pneu.Interface.MultiPin', () => junction('pneumatic'));
  r.register('Hyd.Interface.MultiPin', () => junction('hydraulic'));
  r.register('ET.Interface.MultiPin', () => junction('electric'));
  r.register('Digital.MultiPin', () => junction('electric'));
}
