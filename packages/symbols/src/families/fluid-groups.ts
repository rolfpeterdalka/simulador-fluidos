/**
 * Grupos de válvulas pneumáticas, terminal de válvulas e bloco de segurança
 * (ISO 1219-1, D123): alternadora e simultaneidade triplas, reguladora
 * unidirecional dupla, válvula 3/2 desviadora, amplificador de baixa
 * pressão, bloco bimanual, discos e placas do terminal e bloco de comando
 * com função de segurança.
 */
import { above, Sym } from '../draw.ts';
import { adjustable, blocked, checkLine, dot, pilotLine, spring, throttle, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { port } from './fluid-kit.ts';

const P = 'pneumatic';
/** Caixa de válvula: 4 M. */
const W = 4 * M;

/** Corpo de esfera (OU ou E) entre as entradas `a` (esquerda) e `b` (direita), saída `out` em cima. */
function ballBody(s: Sym, oy: number, and: boolean, a: string, out: string, b: string): void {
  const cy = oy + 3 * M;
  s.rect(2 * M, cy - M, 4 * M, 2 * M);
  port(s, P, a, 2 * M, cy, 'w', '1', M);
  port(s, P, out, 4 * M, cy - M, 'n', '2', M);
  port(s, P, b, 6 * M, cy, 'e', '1', M);
  if (and) {
    s.rect(3 * M + 2, cy - 4, 2 * M - 4, 8);
    s.line(2 * M, cy, 3 * M + 2, cy).line(5 * M - 2, cy, 6 * M, cy);
  } else {
    s.path([2 * M + 3, cy - 5, 2 * M + 7, cy, 2 * M + 3, cy + 5]);
    s.path([6 * M - 3, cy - 5, 6 * M - 7, cy, 6 * M - 3, cy + 5]);
    s.circle(4 * M, cy, 3.5);
  }
}

/** Três válvulas de esfera, uma sobre a outra, em moldura tracejada. */
function tripleBall(and: boolean): SymbolDef {
  const s = new Sym(8 * M, 13 * M);
  s.rect(M, M / 2, 6 * M, 12 * M, { dash: 'dash', width: 0.6 });
  for (let k = 0; k < 3; k++) ballBody(s, k * 4 * M, and, `C${k + 1}1`, `C${k + 1}2`, `C${k + 1}3`);
  return s.done();
}

/** Reguladora unidirecional desenhada na vertical entre `yTop` e `yBottom`; retenção livre no sentido `free`. */
function throttleCheckAt(s: Sym, cx: number, yTop: number, yBottom: number, free: 'n' | 's'): void {
  const kx = cx + 2 * M;
  const cy = (yTop + yBottom) / 2;
  s.rect(cx - 1.5 * M, yTop + M / 2, 4.5 * M, yBottom - yTop - M, { dash: 'dash', width: 0.6 });
  s.line(cx, yTop, cx, yBottom);
  throttle(s, cx, cy);
  adjustable(s, cx, cy, 2.5 * M);
  s.path([cx, cy - M, kx, cy - M]).path([cx, cy + M, kx, cy + M]);
  checkLine(s, kx, cy - M, cy + M, free, 2.5);
}

/** Reguladora dupla: C1 embaixo, C2 em cima; a de baixo estrangula subindo, a de cima descendo. */
function twinThrottleCheck(): SymbolDef {
  const s = new Sym(5 * M, 12 * M);
  const cx = 2 * M;
  port(s, P, 'C1', cx, 11 * M, 's', '1');
  port(s, P, 'C2', cx, M, 'n', '2');
  throttleCheckAt(s, cx, 6 * M, 11 * M, 's');
  throttleCheckAt(s, cx, M, 6 * M, 'n');
  return s.done();
}

/** Seta de caminho aberto e bloqueio, dentro de uma caixa com o canto em (x, top). */
function arrow(s: Sym, x1: number, y1: number, x2: number, y2: number): void {
  s.line(x1, y1, x2, y2, { end: 'arrow' });
}

/**
 * Válvula 3/2 desviadora: C1 embaixo, C2 e C3 em cima (as duas saídas "2");
 * posição 1 (caixa da esquerda) liga 1→C2, posição 2 liga 1→C3. Alavanca à
 * esquerda; os conectores ficam sobre a caixa da posição inicial.
 */
function diverter(initial: 1 | 2): SymbolDef {
  const s = new Sym(12 * M, 7 * M);
  const top = 1.5 * M;
  const px = initial === 1 ? 3 * M : 3 * M + W;
  port(s, P, 'C1', px + 2 * M, top + W, 's', '1', 1.5 * M);
  port(s, P, 'C2', px + M, top, 'n', '2', 1.5 * M);
  port(s, P, 'C3', px + 3 * M, top, 'n', '2', 1.5 * M);
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: -W, base: initial - 1 } } });
  s.restValue('PIC_x', initial - 1);
  for (let k = 0; k < 2; k++) {
    const x = 3 * M + k * W;
    s.rect(x, top, W, W);
    const to = k === 0 ? x + M : x + 3 * M;
    const shut = k === 0 ? x + 3 * M : x + M;
    arrow(s, x + 2 * M, top + W, to, top);
    blocked(s, shut, top, 's');
  }
  // Alavanca com detente.
  s.line(3 * M, top + 2 * M, M, top + 2 * M).line(M, top + 2 * M, 0.5 * M, top + M);
  return s.done();
}

/** Válvula 3/2 normalmente fechada em duas caixas a partir de `bx`; conectores sobre a da direita. */
function threeTwo(s: Sym, bx: number, top: number, v: string, exhaustPort: boolean): void {
  const rx = bx + W;
  port(s, P, 'C2', rx + M, top, 'n', '2', M);
  port(s, P, 'C1', rx + M, top + W, 's', '1', M);
  if (exhaustPort) port(s, P, 'C3', rx + 3 * M, top + W, 's', '3', M);
  s.layer('Spool', { move: { x: { v, k: W } } });
  for (let k = 0; k < 2; k++) {
    const x = bx + k * W;
    s.rect(x, top, W, W);
    if (k === 0) {
      arrow(s, x + M, top + W, x + M, top);
      blocked(s, x + 3 * M, top + W, 'n');
    } else {
      arrow(s, x + M, top, x + 3 * M, top + W);
      blocked(s, x + M, top + W, 'n');
      if (!exhaustPort) triangle(s, x + 3 * M, top + W + 3, 4, 's', false);
    }
  }
  spring(s, bx + 2 * W, top + M, 2 * M, 2 * M);
  s.on('StaticLayer');
}

/** Amplificador de baixa pressão: 3/2 NF com piloto de grande área (PL) e alimentação do piloto (SEL). */
function lowPressureAmplifier(exhaustPort: boolean): SymbolDef {
  const s = new Sym(15 * M, 8 * M);
  const top = 2 * M;
  const bx = 5 * M;
  threeTwo(s, bx, top, 'PIC_x', exhaustPort);
  // Piloto de grande área: retângulo largo com dois compartimentos.
  s.rect(2 * M, top + M, 3 * M, 2 * M);
  s.line(3.5 * M, top + M, 3.5 * M, top + 3 * M);
  port(s, P, 'PL', 2 * M, top + 2 * M, 'w', '12', 2 * M);
  port(s, P, 'SEL', 3 * M, top + 3 * M, 's', '', 3 * M);
  pilotLine(s, [2 * M + 1, top + 2 * M, 2 * M + 4, top + 2 * M]);
  return s.done();
}

/** Bloco bimanual: duas entradas embaixo, saída em cima, com a simultaneidade e o tempo de 0,5 s. */
function twoHand(): SymbolDef {
  const s = new Sym(10 * M, 8 * M);
  s.rect(M, M, 8 * M, 6 * M);
  port(s, P, 'C2', 5 * M, M, 'n', '2', M);
  port(s, P, 'C11', 2 * M, 7 * M, 's', '11', M);
  port(s, P, 'C12', 8 * M, 7 * M, 's', '12', M);
  s.text(5 * M, 3.3 * M, '&', 7, { bold: true });
  s.text(5 * M, 5 * M, '≤ 0,5 s', 4);
  s.line(2 * M, 7 * M, 2 * M, 6 * M).line(8 * M, 7 * M, 8 * M, 6 * M);
  s.when('Liberado', { v: 'PIC_DV', op: '>', value: 0.5 });
  s.rect(M + 2, M + 2, 8 * M - 4, 6 * M - 4, { color: '#2a9d2a', width: 0.8 });
  s.on('StaticLayer');
  return s.done();
}

/** Solenoide (retângulo com diagonal) com o conector de rótulo `name`, à esquerda ou à direita de `x`. */
function solenoid(s: Sym, x: number, cy: number, name: string, left: boolean): void {
  const x0 = left ? x - M : x;
  s.rect(x0, cy - M, M, 2 * M);
  s.line(x0, cy + M, x0 + M, cy - M);
  s.label(name, 'electric-label', left ? x0 - M / 2 : x0 + M + M / 2, cy, left ? 'w' : 'e');
}

/**
 * Válvula 5/2 do terminal: duas caixas a partir de `bx`, a acionada à
 * esquerda; os conectores 2 e 4 em cima e 1, 3, 5 embaixo, sobre a caixa
 * da direita (repouso). `PIC_x` = 1 desloca o corpo para a caixa acionada.
 */
function fiveTwoBoxes(s: Sym, bx: number, top: number): void {
  for (let k = 0; k < 2; k++) {
    const x = bx + k * W;
    s.rect(x, top, W, W);
    if (k === 0) {
      arrow(s, x + 2 * M, top + W, x + M, top);
      arrow(s, x + 3 * M, top, x + 3 * M, top + W);
    } else {
      arrow(s, x + 2 * M, top + W, x + 3 * M, top);
      arrow(s, x + M, top, x + M, top + W);
    }
  }
}

/** Válvula solenoide avulsa para o terminal: 5/2, solenoide E e auxiliar S à esquerda, mola à direita; C14 no piloto. */
function terminalValve(): SymbolDef {
  const s = new Sym(15 * M, 8 * M);
  const top = 2 * M;
  const bx = 4 * M;
  const rx = bx + W;
  port(s, P, 'C4', rx + M, top, 'n', '4', M);
  port(s, P, 'C2', rx + 3 * M, top, 'n', '2', M);
  port(s, P, 'C5', rx + M, top + W, 's', '5', M);
  port(s, P, 'C1', rx + 2 * M, top + W, 's', '1', M);
  port(s, P, 'C3', rx + 3 * M, top + W, 's', '3', M);
  port(s, P, 'C14', 3 * M, top + W, 's', '14', 2 * M);
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: W } } });
  fiveTwoBoxes(s, bx, top);
  solenoid(s, bx, top + M, 'E', true);
  s.rect(bx - 2 * M, top + 2 * M, M, 2 * M);
  s.text(bx - 1.5 * M, top + 3 * M, 'S', 4);
  s.label('S', 'electric-label', bx - 2.5 * M, top + 3 * M, 'w');
  spring(s, bx + 2 * W, top + M, 2 * M, 2 * M);
  s.on('StaticLayer');
  pilotLine(s, [3 * M, top + W, 3 * M, top + 3 * M, bx - 2 * M, top + 3 * M]);
  return s.done();
}

/** Canais do terminal: C1, C35, C8 e C1214 atravessam o disco na horizontal, embaixo. */
const CHANNELS: [string, string, number][] = [
  ['C35', '3/5', 9 * M],
  ['C1', '1', 10 * M],
  ['C1214', '12/14', 11 * M],
  ['C8', '82/84', 12 * M],
];

/** Disco do terminal: válvula 5/2 sobre os canais; J biestável (EL, ER), M monoestável (E e mola). */
function disk(bistable: boolean): SymbolDef {
  const s = new Sym(14 * M, 13 * M);
  const top = 2 * M;
  const bx = 3 * M;
  const rx = bx + W;
  s.rect(M, M / 2, 12 * M, 12 * M, { dash: 'dash', width: 0.6 });
  port(s, P, 'C4', rx + M, top, 'n', '4', 2 * M);
  port(s, P, 'C2', rx + 3 * M, top, 'n', '2', 2 * M);
  for (const [name, text, y] of CHANNELS) {
    port(s, P, `${name}L`, M, y, 'w', undefined, M);
    port(s, P, `${name}R`, 13 * M, y, 'e', undefined, M);
    s.line(M, y, 13 * M, y, { dash: name === 'C1' || name === 'C35' ? undefined : 'dash', width: 0.6 });
    s.text(7 * M, y - 2.5, text, 3.5);
  }
  // Vias 1, 3 e 5 da válvula até os canais.
  s.line(rx + 2 * M, top + W, rx + 2 * M, 10 * M);
  s.line(rx + M, top + W, rx + M, 9 * M).line(rx + 3 * M, top + W, rx + 3 * M, 9 * M);
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: W } } });
  fiveTwoBoxes(s, bx, top);
  if (bistable) {
    solenoid(s, bx, top + 2 * M, 'EL', true);
    solenoid(s, bx + 2 * W, top + 2 * M, 'ER', false);
  } else {
    solenoid(s, bx, top + 2 * M, 'E', true);
    spring(s, bx + 2 * W, top + M, 2 * M, 2 * M);
  }
  s.on('StaticLayer');
  return s.done();
}

/** Placa de fim: alimentação C1 e escape C35 de um lado, canais do outro (os de piloto terminam fechados). */
function endPlate(left: boolean): SymbolDef {
  const s = new Sym(6 * M, 13 * M);
  s.rect(M, M / 2, 4 * M, 12 * M, { dash: 'dash', width: 0.6 });
  const inner = left ? 'R' : 'L';
  const xi = left ? 5 * M : M;
  const dir = left ? 'e' : 'w';
  for (const [name, , y] of CHANNELS) {
    const open = name === 'C1' || name === 'C35';
    port(s, P, `${name}${inner}`, xi, y, dir, undefined, M);
    if (open) s.line(M, y, 5 * M, y);
    else blocked(s, 3 * M, y, left ? 'e' : 'w');
  }
  const outer = left ? 'L' : 'R';
  // Escape (C35 externo) e alimentação (C1) saem por cima.
  s.line(2 * M, 9 * M, 2 * M, 2 * M).line(4 * M, 10 * M, 4 * M, 2 * M);
  port(s, P, `C35${outer}`, 2 * M, 2 * M, 'n', '3/5', 2 * M);
  port(s, P, 'C1', 4 * M, 2 * M, 'n', '1', 2 * M);
  return s.done();
}

/** Bloco de segurança: dois canais em série, cada um com solenoide (E1, E2) e sensor de posição (S1, S2). */
function safetyBlock(fiveTwo: boolean): SymbolDef {
  const s = new Sym(18 * M, 16 * M);
  s.rect(M, M / 2, 16 * M, 15 * M, { dash: 'dash', width: 0.6 });
  if (fiveTwo) {
    port(s, P, 'C4', 7 * M, M, 'n', '4', M);
    port(s, P, 'C21', 11 * M, M, 'n', '2', M);
    port(s, P, 'C22', 13 * M, M, 'n', '2', M);
    port(s, P, 'C5', 7 * M, 15 * M, 's', '5', M);
    port(s, P, 'C1', 9 * M, 15 * M, 's', '1', M);
    port(s, P, 'C3', 13 * M, 15 * M, 's', '3', M);
    s.line(11 * M, M, 13 * M, M).line(11 * M, M, 11 * M, 3 * M);
  } else {
    port(s, P, 'C2', 9 * M, M, 'n', '2', M);
    port(s, P, 'C1', 9 * M, 15 * M, 's', '1', M);
    port(s, P, 'C3', 13 * M, 15 * M, 's', '3', M);
    s.path([9 * M, M, 9 * M, 2 * M, 11 * M, 2 * M, 11 * M, 3 * M]);
  }
  // Os dois canais em série: 1 e 3 sobem pelo canal 2 até o canal 1.
  s.line(11 * M, 7 * M, 11 * M, 9 * M).line(13 * M, 7 * M, 13 * M, 9 * M);
  s.path([9 * M, 15 * M, 9 * M, 14 * M, 11 * M, 14 * M, 11 * M, 13 * M]).line(13 * M, 13 * M, 13 * M, 15 * M);
  // Dois canais: válvulas 3/2 com solenoide à esquerda, mola à direita e sensor de posição.
  for (const [k, y] of [
    [1, 3 * M],
    [2, 9 * M],
  ] as const) {
    s.layer(`Canal${k}`, { move: { x: { v: `PIC${k}_x`, k: W } } });
    const bx = 6 * M;
    for (let j = 0; j < 2; j++) {
      const x = bx + j * W;
      s.rect(x, y, W, W);
      if (j === 0) arrow(s, x + 3 * M, y + W, x + 3 * M, y);
      else {
        arrow(s, x + M, y, x + 3 * M, y + W);
        blocked(s, x + M, y + W, 'n');
      }
    }
    solenoid(s, bx, y + 2 * M, `E${k}`, true);
    spring(s, bx + 2 * W, y + M, 2 * M, 2 * M);
    s.on('StaticLayer');
    s.circle(16 * M - 3, y + 2 * M, 3);
    s.label(`S${k}`, 'electric-label', 17 * M, y + 2 * M, 'e');
  }
  return s.done();
}

/** Texto pequeno dos nomes funcionais dentro dos módulos. */
const NAME = 3.5;

/** Bola de alternadora em corpo horizontal de 2 M × 1 M com centro em (cx, cy). */
function shuttle(s: Sym, cx: number, cy: number): void {
  s.rect(cx - M, cy - M / 2, 2 * M, M);
  s.circle(cx, cy, 2);
}

/**
 * Módulo passo a passo (D128, Modelo proposto), da esquerda para a direita
 * como na cadeia: à esquerda Zn (C2, o mesmo nó de A), Yn (C1), P (C3) e L
 * (C4); à direita, nas mesmas linhas, Zn+1 (C6), Yn+1 (C5), P (C7) e L
 * (C8); em cima A (C9) e X (C10). Dentro: a memória (válvula de impulso,
 * PIC_DV1_x), a válvula E pilotada pela memória que passa X para Yn+1
 * (PIC_DV2_x), a alternadora OU (repõe no tipo A, liga no tipo B) e a
 * lâmpada do passo ativo (indMode).
 */
function stepModule(first: boolean): SymbolDef {
  const s = new Sym(16 * M, 13 * M);
  s.rect(M, 2 * M, 14 * M, 10 * M);
  const left: [string, string, number][] = [['C2', 'Zn', 3], ['C1', 'Yn', 9], ['C3', 'P', 10], ['C4', 'L', 11]];
  const right: [string, string, number][] = [['C6', 'Zn+1', 3], ['C5', 'Yn+1', 9], ['C7', 'P', 10], ['C8', 'L', 11]];
  for (const [name, text, row] of left) {
    port(s, P, name, M, row * M, 'w');
    s.text(M + 1, row * M + (row === 3 ? -1.5 : 4.5), text, NAME, { align: 'left' });
  }
  for (const [name, text, row] of right) {
    port(s, P, name, 15 * M, row * M, 'e');
    // Nomes embaixo das linhas (Zn em cima), longe das pilotagens.
    s.text(15 * M - 1, row * M + (row === 3 ? -1.5 : 4.5), text, NAME, { align: 'right' });
  }
  port(s, P, 'C9', 5 * M, 2 * M, 'n');
  port(s, P, 'C10', 12 * M, 2 * M, 'n');
  s.text(5 * M + 2, 2 * M + 4, 'A', NAME, { align: 'left' });
  s.text(12 * M + 2, 2 * M + 4, 'X', NAME, { align: 'left' });
  s.text(13.5 * M, 5 * M, first ? 'B' : 'A', 6);

  // Linhas fixas: P e L atravessam; Zn é o nó de A; a saída da memória pilota a válvula E.
  s.line(M, 10 * M, 15 * M, 10 * M);
  pilotLine(s, [M, 11 * M, 15 * M, 11 * M]);
  s.line(M, 3 * M, 5 * M, 3 * M).line(5 * M, 2 * M, 5 * M, 6 * M).line(5 * M, 8 * M, 5 * M, 10 * M);
  dot(s, 5 * M, 3 * M);
  dot(s, 5 * M, 10 * M);
  dot(s, 5 * M, 4 * M);
  pilotLine(s, [5 * M, 4 * M, 8.5 * M, 4 * M, 8.5 * M, 7 * M, 9 * M - 3, 7 * M]);
  triangle(s, 9 * M - 1.5, 7 * M, 3, 'e', true);
  s.line(12 * M, 2 * M, 12 * M, 6 * M).path([12 * M, 8 * M, 12 * M, 9 * M, 15 * M, 9 * M]);
  spring(s, 13 * M, 6.5 * M, 1.5 * M, M);

  // Alternadora: OU de Zn+1 e L para repor (A) ou de Yn e L para ligar (B).
  const zn1 = [15 * M, 3 * M, 14.7 * M, 3 * M, 14.7 * M, 8.5 * M];
  if (first) {
    shuttle(s, 3 * M, 9 * M);
    s.line(M, 9 * M, 2 * M, 9 * M);
    pilotLine(s, [4 * M, 9 * M, 4.4 * M, 9 * M, 4.4 * M, 11 * M]);
    dot(s, 4.4 * M, 11 * M);
    pilotLine(s, [3 * M, 8.5 * M, 3 * M, 8.25 * M, 1.5 * M, 8.25 * M, 1.5 * M, 7 * M, 2 * M - 3, 7 * M]);
    pilotLine(s, [...zn1, 6.5 * M, 8.5 * M, 6.5 * M, 7 * M, 6 * M + 3, 7 * M]);
  } else {
    shuttle(s, 7 * M, 9 * M);
    pilotLine(s, [M, 9 * M, 1.5 * M, 9 * M, 1.5 * M, 7 * M, 2 * M - 3, 7 * M]);
    pilotLine(s, [6 * M, 9 * M, 5.6 * M, 9 * M, 5.6 * M, 11 * M]);
    dot(s, 5.6 * M, 11 * M);
    pilotLine(s, [...zn1, 8.5 * M, 8.5 * M, 8.5 * M, 9 * M, 8 * M, 9 * M]);
    pilotLine(s, [7 * M, 8.5 * M, 7 * M, 7 * M, 6 * M + 3, 7 * M]);
  }
  triangle(s, 2 * M - 1.5, 7 * M, 3, 'e', true);
  triangle(s, 6 * M + 1.5, 7 * M, 3, 'w', true);

  // Lâmpada do passo ativo.
  s.circle(3 * M, 4.7 * M, 3);
  s.when('Active', above('indMode', 0.5)).circle(3 * M, 4.7 * M, 2.4, { fill: '#00a000', color: '#00a000' });

  // Memória: caixa de repouso (A escapa, P bloqueado) sob os conectores; a de ligar à esquerda.
  s.layer('Memory', { move: { x: { v: 'PIC_DV1_x', k: 2 * M } } });
  s.restValue('PIC_DV1_x', 0);
  s.rect(2 * M, 6 * M, 2 * M, 2 * M).rect(4 * M, 6 * M, 2 * M, 2 * M);
  s.line(3 * M, 8 * M, 3 * M, 6 * M, { end: 'arrow' });
  blocked(s, 5 * M, 8 * M, 'n');
  s.line(5 * M, 6 * M, 4.4 * M, 8 * M, { end: 'arrow' });
  triangle(s, 4.4 * M, 8 * M + 3, 4, 's', false);

  // Válvula E: caixa de repouso (X bloqueado, saída escapa) sob os conectores; a de passar à esquerda.
  s.layer('And', { move: { x: { v: 'PIC_DV2_x', k: 2 * M } } });
  s.restValue('PIC_DV2_x', 0);
  s.rect(9 * M, 6 * M, 2 * M, 2 * M).rect(11 * M, 6 * M, 2 * M, 2 * M);
  s.line(10 * M, 6 * M, 10 * M, 8 * M, { end: 'arrow' });
  blocked(s, 12 * M, 6 * M, 's');
  s.line(12 * M, 8 * M, 12.7 * M, 6 * M, { end: 'arrow' });
  triangle(s, 12.7 * M, 6 * M - 3, 4, 'n', false);
  return s.done();
}

/**
 * Sequenciador compacto de 12 passos (D128): saídas A1..A12 em cima,
 * condições X1..X12 embaixo e, à esquerda, P, L, MAN e AUTO; cada passo é
 * uma caixa numerada encadeada à seguinte.
 */
function sequencer(): SymbolDef {
  const s = new Sym(29 * M, 9 * M);
  s.rect(M, M, 27 * M, 7 * M);
  for (const [name, row] of [['P', 2], ['L', 3], ['MAN', 6], ['AUTO', 7]] as const) {
    port(s, P, name, M, row * M, 'w');
    s.text(M + 2, row * M + 1.5, name, NAME, { align: 'left' });
  }
  for (let k = 1; k <= 12; k++) {
    const x = (3 + 2 * k) * M;
    port(s, P, `A${k}`, x, M, 'n');
    port(s, P, `X${k}`, x, 8 * M, 's');
    s.line(x, M, x, 3.5 * M).line(x, 5.5 * M, x, 8 * M);
    s.rect(x - 0.7 * M, 3.5 * M, 1.4 * M, 2 * M);
    s.text(x, 4.5 * M + 2, String(k), 4.5);
    if (k < 12) s.line(x + 0.7 * M, 4.5 * M, x + 1.3 * M, 4.5 * M, { end: 'arrow', width: 0.6 });
  }
  return s.done();
}

export function registerFluidGroups(r: SymbolRegistry): void {
  r.register(['Pneu.ValveGroup.…A_01', 'Pneu.ValveGroup.…A_FS4'], () => stepModule(false));
  r.register(['Pneu.ValveGroup.…B_01', 'Pneu.ValveGroup.…B_FS4'], () => stepModule(true));
  r.register('Pneu.ValveGroup.…stepper', () => sequencer());
  r.register('Pneu.ValveGroup.ShuttleValve3x', () => tripleBall(false));
  r.register('Pneu.ValveGroup.TwoPressureValve3x', () => tripleBall(true));
  r.register('Pneu.FlowValve.TwoThrottleCheckValves', () => twinThrottleCheck());
  r.register('Pneu.DirectionalValveNC.ThreeTwo01', () => diverter(1));
  r.register('Pneu.DirectionalValveNC.ThreeTwo02', () => diverter(2));
  r.register('Pneu.ValveGroup.LowPressureAmplifier', () => lowPressureAmplifier(true));
  r.register('Pneu.ValveGroup.LowPressureAmplifierFS2', () => lowPressureAmplifier(false));
  r.register('Pneu.ValveGroup.ControlBlockForTwoHandStart', () => twoHand());
  r.register('Pneu.DirectionalValveNC.SolenoidValve_…', () => terminalValve());
  r.register('Pneu.….…_J', () => disk(true));
  r.register('Pneu.….…_M', () => disk(false));
  r.register('Pneu.….…_EP_L', () => endPlate(true));
  r.register('Pneu.….…_EP_R', () => endPlate(false));
  // Variante 1 (bloco B): 3/2 (D123, D129).
  r.register('Pneu.ValveGroup.ControlBlock_…', (c) => safetyBlock(c.variant !== 1));
}
