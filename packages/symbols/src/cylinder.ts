/**
 * Cilindro configurável (5.7, 14.10, 15.13): o símbolo sai dos parâmetros
 * booleanos da classe (D47). Camisa de 12 M × 4 M; êmbolo e haste na camada
 * `Piston`, deslocada por `PIC_x` (0 recuado, 1 avançado); molas que
 * encolhem e esticam com o êmbolo. A haste esquerda (só à esquerda ou
 * passante) vai da ponta fixa ao êmbolo e estica com ele, sem se soltar da
 * tampa; sem haste, um carro sobre a camisa acompanha o êmbolo. Modelo
 * proposto (D85, D95).
 */
import { flag, num, Sym } from './draw.ts';
import { spring } from './iso1219.ts';
import { M, type SymbolDef } from './types.ts';

const LEN = 12 * M;
const TOP = M;
const H = 4 * M;
const CY = TOP + H / 2;
const GAP = 4; // folga entre a parede e o êmbolo nos fins de curso
/** Comprimento da camisa e folga até o êmbolo recuado (régua de distância, 10.3). */
export const CYLINDER_LENGTH = LEN;
export const CYLINDER_GAP = GAP;
const PISTON = 3;
/** Curso do êmbolo no desenho, em unidades. */
export const CYLINDER_TRAVEL = LEN - 2 * GAP - PISTON;

/** Opções só de desenho do editor de cilindro (5.7), no `editor-config` (D91). */
export interface CylinderDrawing {
  /** Posição do êmbolo no desenho, de 0 (recuado) a 1 (avançado), em passos de 0,25. */
  drawn?: number;
  /** Êmbolo com ímã para sensores. */
  magnet?: boolean;
  /** Amortecimento ajustável. */
  adjustable?: boolean;
  /** Cilindro sem haste: carro ligado ao êmbolo por fenda (padrão) ou acoplamento magnético. */
  rodless?: 'carriage' | 'magnetic';
}

export function cylinderSymbol(classId: string, params: Readonly<Record<string, string>>, config?: unknown): SymbolDef {
  const look = (config ?? {}) as CylinderDrawing;
  const domain = classId.startsWith('Hyd.') ? 'hydraulic' : 'pneumatic';
  const portA = flag(params, 'connector_left', true);
  const portB = flag(params, 'connector_right', true);
  const rodL = flag(params, 'rod_left', false);
  const rodR = flag(params, 'rod_right', true);
  const springL = flag(params, 'spring_left', false);
  const springR = flag(params, 'spring_right', false);
  const dampL = flag(params, 'damping_left', false);
  const dampR = flag(params, 'damping_right', false);
  const xMax = num(params, 'xMax', 200);
  const start = xMax > 0 ? num(params, 'xStart', 0) / xMax : 0;
  const rest = Math.min(1, Math.max(0, typeof look.drawn === 'number' ? look.drawn : start));

  const x0 = rodL ? M : 0; // parede esquerda
  const x1 = x0 + LEN; // parede direita
  const s = new Sym(x1 + (rodR ? M : 0), H + 2 * M);
  s.rect(x0, TOP, LEN, H);
  s.label('M', 'mechanical', x0, TOP, 'n');
  const port = (name: string, x: number, d: string | undefined) => {
    s.line(x, TOP + H, x, TOP + H + M);
    if (d) s.text(x + 1.5, TOP + H + M / 2, d, 5, { align: 'left' });
    s.pin(name, domain, x, TOP + H + M, 's', d);
  };
  if (portA) port('A', x0 + M, domain === 'hydraulic' ? 'A' : undefined);
  if (portB) port('B', x1 - M, domain === 'hydraulic' ? 'B' : undefined);
  if (dampL) s.rect(x0, CY - 5, GAP - 1, 10);
  if (dampR) s.rect(x1 - GAP + 1, CY - 5, GAP - 1, 10);
  // Amortecimento ajustável: seta inclinada sobre o amortecedor.
  if (look.adjustable && dampL) s.line(x0 - 2, CY + 7, x0 + GAP + 1, CY - 7, { end: 'arrow', width: 0.7 });
  if (look.adjustable && dampR) s.line(x1 - GAP - 1, CY + 7, x1 + 2, CY - 7, { end: 'arrow', width: 0.7 });

  const pl = x0 + GAP; // face esquerda do êmbolo recuado
  const pr = pl + PISTON;
  // Haste esquerda: ponta fixa fora da tampa; o corpo estica até o êmbolo.
  if (rodL) {
    s.line(x0 - M, CY - 1.5, x0 - M, CY + 1.5);
    s.layer('RodL', { ref: { x: x0 - M, y: CY }, scale: { x: { v: 'PIC_x', k: CYLINDER_TRAVEL / (pl - (x0 - M)) } } });
    s.line(x0 - M, CY - 1.5, pl, CY - 1.5);
    s.line(x0 - M, CY + 1.5, pl, CY + 1.5);
  }
  if (springL) {
    s.layer('SpringL', { ref: { x: x0, y: CY }, scale: { x: { v: 'PIC_x', k: CYLINDER_TRAVEL / GAP } } });
    spring(s, x0, CY - 8, GAP, 16);
  }
  if (springR) {
    const len = x1 - pr;
    s.layer('SpringR', { ref: { x: x1, y: CY }, scale: { x: { v: 'PIC_x', k: -CYLINDER_TRAVEL / len } } });
    spring(s, pr, CY - 8, len, 16);
  }
  s.layer('Piston', { move: { x: { v: 'PIC_x', k: CYLINDER_TRAVEL } } });
  s.restValue('PIC_x', rest);
  s.rect(pl, TOP + 0.5, PISTON, H - 1, { fill: 'stroke' });
  // Ímã: retângulo em volta do êmbolo, na metade de cima.
  if (look.magnet) s.rect(pl - 1.5, TOP + 2, PISTON + 3, 6, { width: 0.7 });
  if (rodR) s.rect(pr, CY - 1.5, x1 + M - pr, 3);
  if (!rodL && !rodR) {
    const mid = pl + PISTON / 2;
    if (look.rodless === 'magnetic') {
      // Anel externo em volta da camisa, sem passar pela parede.
      s.rect(pl - 3, TOP - 4.5, PISTON + 6, 6.5, { width: 0.8 });
    } else {
      // Carro sobre a camisa, preso ao êmbolo pela fenda.
      s.rect(pl - 3, TOP - 4.5, PISTON + 6, 3);
      s.line(mid, TOP - 1.5, mid, TOP + 0.5);
    }
  }
  return s.done();
}
