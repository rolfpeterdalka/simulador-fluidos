/**
 * Posição de um componente na página (Modelo proposto, D87): `x1`, `y1`,
 * `width` e `height` são o retângulo envolvente do símbolo já girado e
 * escalado (19.3); a rotação (graus, sentido horário) e a escala (−1
 * espelha) são aplicadas em torno do centro do símbolo. Como os símbolos
 * medem múltiplos de M e têm os conectores na grade, um canto na grade
 * deixa os conectores na grade em qualquer múltiplo de 90°.
 *
 * Girar e espelhar um objeto já posicionado usa como eixo o ponto da grade
 * do símbolo junto ao centro: o canto continua na grade e girar de volta
 * devolve exatamente a posição anterior.
 */
import { M } from '@sf/symbols';
import { apply, type Matrix, multiply, type Point, rotate, scale, transformRect, translate } from './geometry.ts';

export interface Size {
  width: number;
  height: number;
}

export interface Pose {
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
}

export interface Anchor extends Pose {
  x1: number;
  y1: number;
}

/** Símbolo centrado na origem, girado e escalado. */
function orient(sym: Size, pose: Pose): Matrix {
  return multiply(rotate(pose.rotation ?? 0), multiply(scale(pose.scaleX ?? 1, pose.scaleY ?? 1), translate(-sym.width / 2, -sym.height / 2)));
}

/** Tamanho do retângulo envolvente na página. */
export function placedSize(sym: Size, pose: Pose): { w: number; h: number } {
  const r = transformRect(orient(sym, pose), { x: 0, y: 0, w: sym.width, h: sym.height });
  return { w: r.w, h: r.h };
}

/** Matriz das unidades do símbolo para as da página. */
export function placementMatrix(sym: Size, at: Anchor): Matrix {
  const { w, h } = placedSize(sym, at);
  return multiply(translate(at.x1 + w / 2, at.y1 + h / 2), orient(sym, at));
}

/** Eixo de giro e espelhamento: o ponto da grade do símbolo junto ao centro. */
function pivotOf(sym: Size, grid: number): Point {
  return { x: grid * Math.floor(sym.width / 2 / grid), y: grid * Math.floor(sym.height / 2 / grid) };
}

/** Eixo próprio de um objeto posicionado, na página: o ponto da grade junto ao centro (D87). */
export function pivotOnPage(sym: Size, at: Anchor, grid = M): Point {
  return apply(placementMatrix(sym, at), pivotOf(sym, grid));
}

/** Tira o ruído de ponto flutuante das contas de giro. */
const clean = (v: number) => Math.round(v * 1e6) / 1e6;

/**
 * Eixo comum para girar um grupo de 90° em 90° (5.8): o ponto mais próximo
 * do centro `c` entre os que levam a grade nela mesma ao girar — os nós da
 * grade e os centros das casas. Nos empates fica o nó da grade e, no meio de
 * uma aresta, a ponta de índice par (como num tabuleiro de xadrez): assim os
 * quatro giros seguidos usam o mesmo eixo e voltam exatamente ao início.
 */
export function turnAxis(c: Point, grid = M): Point {
  const h = grid / 2;
  const u = clean(c.x / h);
  const v = clean(c.y / h);
  // Em meios passos, os eixos possíveis são os pontos com u + v e u - v pares.
  const near = (x: number) => {
    const lo = 2 * Math.floor(x / 2);
    return x - lo < 1 ? [lo] : x - lo > 1 ? [lo + 2] : [lo, lo + 2];
  };
  let options: [number, number][] = [];
  for (const s of near(u + v)) for (const t of near(u - v)) options.push([(s + t) / 2, (s - t) / 2]);
  const even = (n: number) => n % 2 === 0;
  if (options.length > 1) options = options.filter(([a, b]) => even(a) && even(b));
  if (options.length > 1) options = options.filter(([a, b]) => even(a / 2 + b / 2));
  const [a, b] = options[0] ?? [u, v];
  return { x: a * h, y: b * h };
}

/** Eixo para espelhar um grupo: o meio passo da grade mais próximo, que leva a grade nela mesma. */
export function mirrorAxis(v: number, grid = M): number {
  return Math.round(clean(v / (grid / 2))) * (grid / 2);
}

/** Canto e tamanho para outra rotação ou escala, girando em torno do eixo do símbolo. */
export function reorient(sym: Size, at: Anchor, pose: Pose, grid = M): { x1: number; y1: number; width: number; height: number } {
  const local = pivotOf(sym, grid);
  const p = apply(placementMatrix(sym, at), local);
  const q = apply(orient(sym, pose), local);
  const { w, h } = placedSize(sym, pose);
  return { x1: clean(p.x - q.x - w / 2), y1: clean(p.y - q.y - h / 2), width: w, height: h };
}

/** Ângulo em [0, 360). */
export const normalAngle = (deg: number): number => clean(((deg % 360) + 360) % 360);

/** Pose completa (ausentes viram 0 e 1). */
export const poseOf = (p: Pose): Required<Pose> => ({ rotation: p.rotation ?? 0, scaleX: p.scaleX ?? 1, scaleY: p.scaleY ?? 1 });

/**
 * Pose espelhada na página (5.8): `h` troca esquerda e direita, `v` cima e
 * baixo. Refletir depois de girar θ é girar −θ depois de refletir; as duas
 * escalas negativas viram meia volta.
 */
export function mirrored(pose: Pose, axis: 'h' | 'v'): Required<Pose> {
  const p = poseOf(pose);
  let rotation = normalAngle(-p.rotation);
  let scaleX = axis === 'h' ? -p.scaleX : p.scaleX;
  let scaleY = axis === 'v' ? -p.scaleY : p.scaleY;
  if (scaleX < 0 && scaleY < 0) {
    scaleX = -scaleX;
    scaleY = -scaleY;
    rotation = normalAngle(rotation + 180);
  }
  return { rotation, scaleX, scaleY };
}
