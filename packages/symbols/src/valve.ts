/**
 * Válvula direcional configurável (5.7, 14.7, 15.11): o símbolo sai da
 * configuração D47 (caixas como pares de conectores, acionamentos por lado).
 *
 * Desenho (Modelo proposto, D84):
 * - Caixas de 4 M (5 M nas de 7 e 8 vias), numeradas da esquerda (D53); os
 *   conectores C1..Cn ficam fixos sobre a caixa da posição normal, 1 M fora dela.
 * - O corpo (caixas e acionamentos, com os conectores de piloto) é a camada
 *   `Spool`, deslocada por `PIC_x` (posição contínua do carretel).
 * - Cada lado: comandos numa fileira (pré-estágio, solenoide, manual,
 *   mecânico, piloto direto, da caixa para fora) e molas noutra; com os dois,
 *   comandos em cima e molas embaixo.
 */
import { Sym } from './draw.ts';
import { blocked, pilotLine, spring, triangle } from './iso1219.ts';
import { M, type SymbolDef } from './types.ts';

export type ValveDomain = 'pneumatic' | 'hydraulic';

export interface ValveSide {
  solenoid?: boolean;
  manual?: 'push' | 'detent';
  mechanical?: 'both' | 'forward' | 'backward';
  pneumatic?: boolean;
  spring?: boolean;
  pilot?: 'internal' | 'external' | 'airSpringInternal' | 'airSpringExternal';
  /** Só desenho: forma do acionamento manual (5.7). */
  manualStyle?: 'button' | 'lever' | 'pedal' | 'general';
  /** Só desenho: forma do acionamento mecânico `both` (rolete ou apalpador). */
  mechanicalStyle?: 'roller' | 'plunger';
  /** Escape do pré-estágio piloto: símbolo de escape livre ou canalizado (conector PLX/PRX). */
  pilotExhaust?: 'symbol' | 'ducted';
}

export interface ValveConfigDesc {
  boxes: [string, string][][];
  left?: ValveSide;
  right?: ValveSide;
  posNoInit?: number;
  dominant?: 'left' | 'right';
}

/** Número de vias pela classe (`...DirectionalValve.FivePins` = 5). */
export function pinCount(classId: string): number {
  const words = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
  const m = /\.(\w+)Pins$/.exec(classId);
  const i = m ? words.indexOf(m[1]) : -1;
  return i < 0 ? 4 : i + 2;
}

/** Configuração inicial de cada número de vias: solenoide à esquerda, mola à direita. */
export function defaultValveConfig(n: number): ValveConfigDesc {
  const boxes: [string, string][][] =
    n === 2
      ? [[['C1', 'C2']], []]
      : n === 3
        ? [[['C1', 'C2']], [['C2', 'C3']]]
        : n === 4
          ? [
              [['C1', 'C4'], ['C2', 'C3']],
              [['C1', 'C2'], ['C4', 'C3']],
            ]
          : [
              [['C1', 'C4'], ['C2', 'C3']],
              [['C1', 'C2'], ['C4', 'C5']],
            ];
  return { boxes, left: { solenoid: true }, right: { spring: true } };
}

/** Lê a configuração gravada; inválida ou ausente, usa a inicial. */
export function valveConfig(n: number, config: unknown): ValveConfigDesc {
  const c = config as Partial<ValveConfigDesc> | undefined;
  if (!c || !Array.isArray(c.boxes) || c.boxes.length < 2 || c.boxes.length > 4) return defaultValveConfig(n);
  const ok = c.boxes.every((b) => Array.isArray(b) && b.every((p) => Array.isArray(p) && p.length === 2));
  return ok ? (c as ValveConfigDesc) : defaultValveConfig(n);
}

/** Posição normal (índice da caixa), pela mesma regra do núcleo (D53). */
export function normalBox(cfg: ValveConfigDesc): number {
  const n = cfg.boxes.length;
  const l = !!cfg.left?.spring;
  const r = !!cfg.right?.spring;
  if (l && r) return Math.floor(n / 2);
  if (l) return 0;
  if (r) return n - 1;
  const init = cfg.posNoInit;
  return init !== undefined && init >= 1 && init <= n ? init - 1 : Math.floor(n / 2);
}

/** Conectores do modelo para a configuração, na ordem do núcleo (D53, D64). */
export function valveConnectors(domain: ValveDomain, n: number, cfg: ValveConfigDesc): string[] {
  const l = cfg.left ?? {};
  const r = cfg.right ?? {};
  const out = Array.from({ length: n }, (_, i) => `C${i + 1}`);
  const pilot = domain === 'pneumatic' ? ['PL', 'PR'] : ['HL', 'HR'];
  const stage = domain === 'pneumatic' ? ['PLE', 'PRE'] : ['SEL', 'SER'];
  if (l.pneumatic) out.push(pilot[0]);
  if (r.pneumatic) out.push(pilot[1]);
  if (domain === 'pneumatic') {
    if (l.pilot === 'airSpringExternal') out.push('SEL');
    if (r.pilot === 'airSpringExternal') out.push('SER');
  }
  if (l.pilot === 'external') out.push(stage[0]);
  if (r.pilot === 'external') out.push(stage[1]);
  if (l.pilotExhaust === 'ducted' && stageOf(l)) out.push('PLX');
  if (r.pilotExhaust === 'ducted' && stageOf(r)) out.push('PRX');
  if (l.solenoid) out.push('EL');
  if (r.solenoid) out.push('ER');
  if (l.mechanical) out.push('ML');
  if (r.mechanical) out.push('MR');
  return out;
}

type Row = 'top' | 'bottom';

/** Posição de cada via sobre a caixa: [fileira, coluna em M a partir da borda esquerda]. */
function portSlots(domain: ValveDomain, n: number): [Row, number][] {
  const base: [Row, number][] = [
    ['bottom', 2],
    ['top', 3],
    ['bottom', 3],
    ['top', 1],
    ['bottom', 1],
    ['top', 2],
    ['bottom', 4],
    ['top', 4],
  ];
  const slots = base.slice(0, n);
  if (n === 2) {
    slots[0] = ['bottom', 2];
    slots[1] = ['top', 2];
  } else if (n === 3) {
    slots[0] = ['bottom', 1];
    slots[1] = ['top', 1];
  } else if (n === 4) {
    slots[0] = ['bottom', 1];
  }
  // Hidráulica: A (C2) à esquerda e B (C4) à direita.
  if (domain === 'hydraulic' && n >= 4) [slots[1], slots[3]] = [slots[3], slots[1]];
  return slots;
}

const HYD_NAMES = ['P', 'A', 'T', 'B', 'T1', 'C', 'T2', 'D'];

/** Designação impressa de cada via (20.4): números na pneumática, letras na hidráulica. */
export function portDesignation(domain: ValveDomain, index: number): string {
  return domain === 'pneumatic' ? String(index + 1) : (HYD_NAMES[index] ?? `C${index + 1}`);
}

const H = 4 * M;
const TOP = M; // borda superior do corpo
const TEXT = 5;

export function valveSymbol(classId: string, config: unknown): SymbolDef {
  const domain: ValveDomain = classId.startsWith('Hyd.') ? 'hydraulic' : 'pneumatic';
  const n = pinCount(classId);
  const cfg = valveConfig(n, config);
  const W = (n >= 7 ? 5 : 4) * M;
  const boxes = cfg.boxes;
  const nb = boxes.length;
  const pN = normalBox(cfg);
  const left = cfg.left ?? {};
  const right = cfg.right ?? {};
  const lw = sideWidth(left);
  const rw = sideWidth(right);
  const x0 = lw; // borda esquerda da primeira caixa
  const s = new Sym(lw + nb * W + rw, H + 2 * M);
  const slots = portSlots(domain, n);
  const index = (name: string) => (/^C(\d+)$/.test(name) ? Number(name.slice(1)) - 1 : -1);

  // Conectores fixos sobre a caixa da posição normal.
  const bx = x0 + pN * W;
  slots.forEach(([row, col], i) => {
    const x = bx + col * M;
    const [y1, y2] = row === 'top' ? [TOP, 0] : [TOP + H, TOP + H + M];
    s.line(x, y1, x, y2);
    const d = portDesignation(domain, i);
    // As vias ficam a 1M uma da outra: designações de dois caracteres usam letra menor.
    s.text(x + 1, (y1 + y2) / 2, d, d.length > 1 ? 3.4 : 4.5, { align: 'left' });
    s.pin(`C${i + 1}`, domain, x, y2, row === 'top' ? 'n' : 's', d);
  });

  // Corpo móvel.
  s.layer('Spool', { move: { x: { v: 'PIC_x', k: -W, base: pN } } });
  s.restValue('PIC_x', pN);
  boxes.forEach((pairs, k) => {
    const left0 = x0 + k * W;
    s.rect(left0, TOP, W, H);
    const edge = (i: number): [number, number, Row] => {
      const [row, col] = slots[i];
      return [left0 + col * M, row === 'top' ? TOP : TOP + H, row];
    };
    const used = new Set<number>();
    for (const [a, b] of pairs) {
      const ia = index(a);
      const ib = index(b);
      if (ia < 0 || ib < 0 || ia >= n || ib >= n) continue;
      used.add(ia).add(ib);
      const [xa, ya, ra] = edge(ia);
      const [xb, yb, rb] = edge(ib);
      if (ra !== rb) s.line(xa, ya, xb, yb, { end: 'arrow' });
      else {
        const depth = ra === 'top' ? 10 : -10;
        s.path([xa, ya, xa, ya + depth, xb, yb + depth, xb, yb], { end: 'arrow' });
      }
    }
    for (let i = 0; i < n; i++) {
      if (used.has(i)) continue;
      const [x, y, row] = edge(i);
      blocked(s, x, y, row === 'top' ? 's' : 'n');
    }
  });
  drawSide(s, domain, 'left', left, x0, boxes, n);
  drawSide(s, domain, 'right', right, x0 + nb * W, boxes, n);
  return s.done();
}

const OPS: (keyof ValveSide)[] = ['pilot', 'solenoid', 'manual', 'mechanical', 'pneumatic'];

function stageOf(side: ValveSide): boolean {
  return side.pilot === 'internal' || side.pilot === 'external';
}

function opsWidth(side: ValveSide): number {
  let w = 0;
  if (stageOf(side)) w += 2 * M;
  if (side.solenoid) w += M;
  if (side.manual) w += 2 * M;
  if (side.mechanical) w += 2 * M;
  if (side.pneumatic) w += 2 * M;
  return w;
}

function springsWidth(side: ValveSide): number {
  return (side.spring ? 2 * M : 0) + (side.pilot === 'airSpringInternal' || side.pilot === 'airSpringExternal' ? 2 * M : 0);
}

function sideWidth(side: ValveSide): number {
  return Math.max(opsWidth(side), springsWidth(side));
}

/** Designação do piloto pneumático (ISO 5599): "1" + a via ligada a 1 na caixa que ele comanda, ou "10". */
function pilotDesignation(boxes: [string, string][][], box: number, n: number): string {
  const supply = n === 8 ? 'C3' : 'C1';
  for (const [a, b] of boxes[box] ?? []) {
    if (a === supply) return `1${b.slice(1)}`;
    if (b === supply) return `1${a.slice(1)}`;
  }
  return '10';
}

function drawSide(s: Sym, domain: ValveDomain, which: 'left' | 'right', side: ValveSide, edge: number, boxes: [string, string][][], n: number): void {
  const sg = which === 'left' ? -1 : 1;
  const X = (u: number) => edge + sg * u;
  const hasOps = opsWidth(side) > 0;
  const hasSprings = springsWidth(side) > 0;
  const both = hasOps && hasSprings;
  const cyOps = TOP + (both ? M : 2 * M);
  const cySpr = TOP + (both ? 3 * M : 2 * M);
  const filled = domain === 'hydraulic';
  const tag = which === 'left' ? 'L' : 'R';
  const inward = which === 'left' ? 'e' : 'w';
  const outward = which === 'left' ? 'w' : 'e';

  let u = 0;
  for (const op of OPS) {
    if (op === 'pilot' && stageOf(side)) {
      s.rect(Math.min(X(0), X(2 * M)), cyOps - M, 2 * M, 2 * M);
      triangle(s, X(M), cyOps, 6, inward, filled);
      if (side.pilot === 'external') {
        pilotLine(s, [X(M), cyOps - M, X(M), 0]);
        s.pin(domain === 'pneumatic' ? `P${tag}E` : `SE${tag}`, domain, X(M), 0, 'n');
      }
      if (side.pilotExhaust) pilotExhaust(s, domain, side.pilotExhaust, which, hasSprings ? X(2 * M) : X(M), cyOps, !hasSprings, boxes, n);
      u += 2 * M;
    } else if (op === 'solenoid' && side.solenoid) {
      const xa = Math.min(X(u), X(u + M));
      s.rect(xa, cyOps - M, M, 2 * M);
      s.line(xa, cyOps + M, xa + M, cyOps - M);
      s.label(`E${tag}`, 'electric-label', X(u + M / 2), cyOps);
      u += M;
    } else if (op === 'manual' && side.manual) {
      manual(s, X, u, cyOps, side.manualStyle ?? 'button', which);
      if (side.manual === 'detent') {
        // Detenção: barra com entalhe sob o acionamento.
        s.path([X(u + 1), cyOps + 4, X(u + 4), cyOps + 4, X(u + 5), cyOps + 2.5, X(u + 6), cyOps + 4, X(u + 9), cyOps + 4], { width: 0.7 });
      }
      u += 2 * M;
    } else if (op === 'mechanical' && side.mechanical) {
      if (side.mechanical === 'both' && side.mechanicalStyle === 'plunger') {
        // Apalpador: haste com ponta reta.
        s.line(X(u), cyOps, X(u + 4), cyOps);
        s.rect(Math.min(X(u + 4), X(u + 10)), cyOps - 2, 6, 4);
        s.label(`M${tag}`, 'mechanical-label', X(u + 10), cyOps);
      } else if (side.mechanical === 'both') {
        s.line(X(u), cyOps, X(u + 6), cyOps);
        s.circle(X(u + 9), cyOps, 3);
        s.label(`M${tag}`, 'mechanical-label', X(u + 9), cyOps);
      } else {
        // Rolete escamoteável: alavanca articulada.
        s.line(X(u), cyOps, X(u + 5), cyOps);
        s.line(X(u + 5), cyOps, X(u + 8), cyOps - 3);
        s.circle(X(u + 5), cyOps, 0.8, { fill: 'stroke' });
        s.circle(X(u + 9.5), cyOps - 4.5, 2.5);
        s.label(`M${tag}`, 'mechanical-label', X(u + 9.5), cyOps - 4.5);
      }
      u += 2 * M;
    } else if (op === 'pneumatic' && side.pneumatic) {
      triangle(s, X(u + 3), cyOps, 6, inward, filled);
      pilotLine(s, [X(u + 6), cyOps, X(u + 2 * M), cyOps]);
      const name = domain === 'pneumatic' ? `P${tag}` : `H${tag}`;
      const d = domain === 'pneumatic' ? pilotDesignation(boxes, which === 'left' ? 0 : boxes.length - 1, n) : which === 'left' ? 'X' : 'Y';
      s.text(X(u + 2 * M), cyOps - 4.5, d, TEXT, { align: which === 'left' ? 'left' : 'right' });
      s.pin(name, domain, X(u + 2 * M), cyOps, outward, d);
      u += 2 * M;
    }
  }

  let v = 0;
  if (side.spring) {
    spring(s, Math.min(X(0), X(2 * M)), cySpr - 4, 2 * M, 8);
    v += 2 * M;
  }
  if (side.pilot === 'airSpringInternal' || side.pilot === 'airSpringExternal') {
    triangle(s, X(v + 2.6), cySpr, 5, inward, false);
    spring(s, Math.min(X(v + 6), X(v + 2 * M)), cySpr - 3, M, 6);
    if (side.pilot === 'airSpringExternal') {
      pilotLine(s, [X(v + M), cySpr + 3, X(v + M), TOP + H + M]);
      s.pin(`SE${tag}`, 'pneumatic', X(v + M), TOP + H + M, 's');
    }
  }
}

/**
 * Escape do pré-estágio: para baixo do quadro do piloto, ou para cima quando
 * há molas embaixo. Livre: traço e triângulo aberto; canalizado: linha até a
 * borda com o conector (designação 8x na pneumática, Y na hidráulica).
 */
function pilotExhaust(s: Sym, domain: ValveDomain, kind: 'symbol' | 'ducted', which: 'left' | 'right', x: number, cyOps: number, down: boolean, boxes: [string, string][][], n: number): void {
  const sg = down ? 1 : -1;
  const y0 = cyOps + sg * M;
  if (kind === 'symbol') {
    pilotLine(s, [x, y0, x, y0 + sg * 3]);
    triangle(s, x, y0 + sg * 5, 4, down ? 's' : 'n', false);
    return;
  }
  const y1 = down ? TOP + H + M : 0;
  pilotLine(s, [x, y0, x, y1]);
  const d = domain === 'pneumatic' ? `8${pilotDesignation(boxes, which === 'left' ? 0 : boxes.length - 1, n).slice(1)}` : 'Y';
  s.text(x + 1.5, (y0 + y1) / 2, d, TEXT, { align: 'left' });
  s.pin(which === 'left' ? 'PLX' : 'PRX', domain, x, y1, down ? 's' : 'n', d);
}

function manual(s: Sym, X: (u: number) => number, u: number, cy: number, style: NonNullable<ValveSide['manualStyle']>, which: 'left' | 'right'): void {
  if (style === 'button') {
    s.line(X(u), cy, X(u + 8), cy);
    s.line(X(u + 8), cy - 4, X(u + 8), cy + 4);
    if (which === 'left') s.arc(X(u + 8), cy, 4, 90, 270);
    else s.arc(X(u + 8), cy, 4, -90, 90);
  } else if (style === 'lever') {
    s.line(X(u), cy, X(u + 6), cy);
    s.line(X(u + 6), cy, X(u + 10), cy - 5);
    s.circle(X(u + 6), cy, 0.8, { fill: 'stroke' });
  } else if (style === 'pedal') {
    s.line(X(u), cy, X(u + 6), cy);
    s.line(X(u + 5), cy + 4, X(u + 11), cy - 4);
  } else {
    s.line(X(u), cy, X(u + 9), cy);
    s.line(X(u + 9), cy - 4, X(u + 9), cy + 4);
  }
}
