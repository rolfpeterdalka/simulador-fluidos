/**
 * Régua de distância (10.3): do comprimento da camisa do cilindro, para
 * ficar sobre ele. O conector M (posição do êmbolo) fica no canto de baixo
 * à esquerda: no mesmo ponto que o M do cilindro, a régua assenta logo
 * acima da camisa, com a escala alinhada ao curso do êmbolo. S1..S6 são as
 * marcas, ligadas por rótulo; os traços e os nomes delas o editor desenha
 * nas posições dadas.
 */
import { CYLINDER_GAP, CYLINDER_LENGTH, CYLINDER_TRAVEL } from './cylinder.ts';
import { Sym } from './draw.ts';
import { M, type SymbolDef } from './types.ts';

/** Altura da régua e topo da barra (unidades). */
export const RULER_HEIGHT = 2 * M;
export const RULER_BAR = 8;

/** Posição x na régua (unidades, a partir do conector M) de uma fração do curso. */
export const rulerX = (fraction: number): number => CYLINDER_GAP + CYLINDER_TRAVEL * fraction;

export function rulerSymbol(): SymbolDef {
  const s = new Sym(CYLINDER_LENGTH, RULER_HEIGHT);
  s.rect(0, RULER_BAR, CYLINDER_LENGTH, 3);
  for (let i = 0; i <= 10; i++) {
    const x = rulerX(i / 10);
    s.line(x, RULER_BAR, x, RULER_BAR - (i % 5 === 0 ? 3 : 1.5), { width: 0.6 });
  }
  s.pin('M', 'mechanical', 0, RULER_HEIGHT, 's');
  for (let i = 1; i <= 6; i++) s.label(`S${i}`, 'mechanical-label', rulerX((i - 1) / 5), RULER_BAR);
  return s.done();
}
