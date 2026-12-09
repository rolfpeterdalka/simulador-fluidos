/** Alimentação e tratamento: fontes, compressores, bombas, reservatórios, filtros, distribuidores (ISO 1219-1). */
import { Sym } from '../draw.ts';
import { adjustable, blocked, drain, filter, pilotLine, rotation, silencer, spring, tank, triangle } from '../iso1219.ts';
import type { SymbolRegistry } from '../registry.ts';
import { M, type SymbolDef } from '../types.ts';
import { domainOf, port, solid, type FluidDomain } from './fluid-kit.ts';

/** Losango de tratamento com entrada à esquerda e saída à direita. */
function conditioner(d: FluidDomain, extra: (s: Sym, cx: number, cy: number) => void, opts: { h?: number; inlet?: string; outlet?: string } = {}): SymbolDef {
  const s = new Sym(6 * M, opts.h ?? 4 * M);
  const cx = 3 * M;
  const cy = 2 * M;
  s.poly([cx, cy - 2 * M, cx + 2 * M, cy, cx, cy + 2 * M, cx - 2 * M, cy]);
  port(s, d, opts.inlet ?? 'A', cx - 2 * M, cy, 'w');
  port(s, d, opts.outlet ?? 'B', cx + 2 * M, cy, 'e');
  extra(s, cx, cy);
  return s.done();
}

/**
 * Unidade de tratamento detalhada (ISO 1219-1, D124): filtro com dreno
 * manual, regulador com alívio e manômetro, com lubrificador (03) ou com a
 * válvula 3/2 de abertura (válvula de partida, desenhada girada: as caixas
 * empilhadas, a de repouso na linha; `PIC_DV_x` = 1 desce a caixa aberta).
 */
function serviceUnit(o: { lubricator?: boolean; startup?: boolean } = {}): SymbolDef {
  const P = 'pneumatic';
  const y = o.startup ? 7 * M : 5 * M;
  const w = o.startup ? 18 * M : 16 * M;
  const s = new Sym(w, y + 4 * M);
  s.rect(M, y - 3.5 * M, w - 2.5 * M, 6.5 * M, { dash: 'dashdot', width: 0.6 });
  port(s, P, 'C1', M, y, 'w', '1');
  filter(s, 3.5 * M, y, M);
  drain(s, 3.5 * M, y + M, true);
  s.line(M, y, 2.5 * M, y).line(4.5 * M, y, 6 * M, y);
  // Regulador com alívio: corpo, seta de passagem, mola regulável, escape e pilotagem pela saída.
  s.rect(6 * M, y - 1.5 * M, 3 * M, 3 * M);
  s.line(6 * M + 3, y, 9 * M - 3, y, { end: 'arrow' });
  spring(s, 7.5 * M - 3, y - 3.5 * M, 6, 2 * M, true);
  adjustable(s, 7.5 * M, y - 2.5 * M, 2 * M);
  triangle(s, 8.5 * M, y - 1.5 * M - 3, 3, 'n', false);
  pilotLine(s, [9.5 * M, y, 9.5 * M, y + 2 * M, 7.5 * M, y + 2 * M, 7.5 * M, y + 1.5 * M]);
  // Manômetro na saída do regulador.
  s.line(9 * M, y, 11 * M, y).line(10.5 * M, y, 10.5 * M, y - 1.2 * M);
  s.circle(10.5 * M, y - 2 * M, 0.8 * M);
  s.line(10.5 * M - 3, y - 2 * M + 3, 10.5 * M + 3, y - 2 * M - 3, { end: 'arrow', width: 0.6 });
  s.display({ v: 'p_manometer', x: 10.5 * M, y: y - 3.9 * M, size: 4, scale: 1e-5, decimals: 1, suffix: ' bar' });
  if (o.startup) {
    const bx = 13 * M;
    const by = y - 2 * M;
    s.line(11 * M, y, bx, y);
    port(s, P, 'C2', bx + 4 * M, y - M, 'e', '2');
    s.layer('Spool', { move: { y: { v: 'PIC_DV_x', k: 4 * M } } });
    // Repouso (posição 1): 1 bloqueado, 2 para o escape 3.
    s.rect(bx, by, 4 * M, 4 * M);
    blocked(s, bx, y, 'e');
    s.path([bx + 4 * M, by + M, bx + 2 * M, by + M, bx + 2 * M, by + 3 * M, bx + 4 * M, by + 3 * M], { end: 'arrow' });
    triangle(s, bx + 4 * M + 4, by + 3 * M, 4, 'e', false);
    // Aberta (posição 2): 1 para 2, escape bloqueado.
    s.rect(bx, by - 4 * M, 4 * M, 4 * M);
    s.line(bx, by - 2 * M, bx + 4 * M, by - 3 * M, { end: 'arrow' });
    blocked(s, bx + 4 * M, by - M, 'w');
    // Alavanca com detente.
    s.line(bx + 2 * M, by - 4 * M, bx + 2 * M, by - 5 * M).line(bx + M, by - 5 * M, bx + 3 * M, by - 5 * M);
    s.on('StaticLayer');
  } else if (o.lubricator) {
    s.line(11 * M, y, 12 * M, y).line(14 * M, y, 15 * M, y);
    s.poly([13 * M, y - M, 14 * M, y, 13 * M, y + M, 12 * M, y]);
    s.line(13 * M, y - M, 13 * M, y - 3);
    triangle(s, 13 * M, y, 4, 's', true);
    port(s, P, 'C2', 15 * M, y, 'e', '2');
  } else {
    s.line(11 * M, y, 15 * M, y);
    port(s, P, 'C2', 15 * M, y, 'e', '2');
  }
  return s.done();
}

function heatLine(s: Sym, cx: number, cy: number, outward: boolean): void {
  s.line(cx, cy - 2 * M - 4, cx, cy + 2 * M + 4);
  if (outward) {
    triangle(s, cx, cy - 2 * M - 4, 4, 'n', true);
    triangle(s, cx, cy + 2 * M + 4, 4, 's', true);
  } else {
    triangle(s, cx, cy - 2 * M - 2, 4, 's', true);
    triangle(s, cx, cy + 2 * M + 2, 4, 'n', true);
  }
}

/** Fonte de energia: círculo com triângulo para a saída (bomba, compressor). */
export function generator(classId: string, opts: { suction?: string; variable?: boolean; dot?: boolean; outlet?: string } = {}): SymbolDef {
  const d = domainOf(classId);
  const r = 2 * M;
  const s = new Sym(5 * M, opts.suction ? 7 * M : 6 * M);
  const cx0 = 3 * M;
  const cy = 3 * M;
  s.circle(cx0, cy, r);
  port(s, d, opts.outlet ?? 'A', cx0, cy - r, 'n');
  if (opts.suction) port(s, d, opts.suction, cx0, cy + r, 's');
  if (opts.dot) s.circle(cx0, cy, 2, { fill: 'stroke' });
  else triangle(s, cx0, cy - r + 4, 7, 'n', solid(d));
  if (opts.variable) adjustable(s, cx0, cy, 5 * M);
  return s.done();
}

function receiver(d: FluidDomain, ports: string[]): SymbolDef {
  const s = new Sym(8 * M, 5 * M);
  // Cápsula horizontal.
  s.arc(2.5 * M, 2.5 * M, 1.5 * M, 90, 270);
  s.arc(5.5 * M, 2.5 * M, 1.5 * M, -90, 90);
  s.line(2.5 * M, M, 5.5 * M, M).line(2.5 * M, 4 * M, 5.5 * M, 4 * M);
  if (ports.length === 1) port(s, d, ports[0], 4 * M, 4 * M, 's');
  else {
    port(s, d, ports[0], 3 * M, 4 * M, 's');
    port(s, d, ports[1], 5 * M, 4 * M, 's');
  }
  return s.done();
}

function hydAccumulator(): SymbolDef {
  const s = new Sym(4 * M, 7 * M);
  s.rect(M, M, 2 * M, 5 * M);
  s.line(M, 3 * M, 3 * M, 3 * M);
  triangle(s, 2 * M, 2 * M, 5, 'n', true);
  port(s, 'hydraulic', 'A', 2 * M, 6 * M, 's');
  s.display({ v: 'p', x: 2 * M, y: 4.5 * M, size: 4, scale: 1e-5, decimals: 1 });
  return s.done();
}

function plug(d: FluidDomain): SymbolDef {
  const s = new Sym(2 * M, 3 * M);
  s.line(M, M, M, 3 * M);
  s.line(M - 4, M, M + 4, M, { width: 1.5 });
  s.pin('A', d, M, 3 * M, 's');
  return s.done();
}

function manifold(d: FluidDomain, outlets: string[], gauge: boolean): SymbolDef {
  const n = outlets.length;
  const w = (n + 1) * M;
  const s = new Sym(w + 2 * M + (gauge ? 3 * M : 0), 3 * M);
  s.rect(M, 1.5 * M, w, M);
  port(s, d, 'A', M, 2 * M, 'w');
  outlets.forEach((c, i) => port(s, d, c, 2 * M + i * M, 1.5 * M, 'n', undefined, 1.5 * M));
  if (gauge) {
    const gx = w + 3.5 * M;
    s.line(M + w, 2 * M, gx - M, 2 * M);
    s.circle(gx, 2 * M, M);
    s.display({ v: 'p', x: gx, y: 2 * M, size: 3.5, scale: 1e-5, decimals: 0 });
  }
  return s.done();
}

export function registerFluidSupply(r: SymbolRegistry): void {
  r.register('Pneu.Supply.AirSupply', (c) => generator(c.classId, { dot: true }));
  r.register('Pneu.Supply.Compressor01', (c) => generator(c.classId, { suction: 'B' }));
  r.register('Pneu.Supply.Compressor02', (c) => generator(c.classId, { suction: 'B', variable: true }));
  r.register('Hyd.Supply.Pump01', (c) => generator(c.classId, { suction: 'B' }));
  r.register('Hyd.Supply.SimpleFlowSource', (c) => generator(c.classId, {}));
  r.register('Hyd.Supply.PumpBlock01', () => {
    const s = new Sym(9 * M, 9 * M);
    s.rect(M, M, 7 * M, 7 * M, { dash: 'dash' });
    // Bomba com motor e tanque, alívio interno.
    s.circle(3 * M, 5 * M, 1.5 * M);
    triangle(s, 3 * M, 3.5 * M + 3.5, 5, 'n', true);
    s.line(3 * M, 3.5 * M, 3 * M, M);
    tank(s, 2 * M, 7 * M - 3, 2 * M, M);
    s.line(3 * M, 6.5 * M, 3 * M, 7 * M + 2);
    rotation(s, 3 * M, 5 * M, 2 * M, 200, 300);
    s.line(6 * M, M, 6 * M, 7 * M + 2);
    tank(s, 5 * M, 7 * M - 3, 2 * M, M);
    s.pin('P', 'hydraulic', 3 * M, 0, 'n', 'P');
    s.line(3 * M, 0, 3 * M, M);
    s.text(3 * M + 1.5, M / 2, 'P', 5, { align: 'left' });
    s.pin('T', 'hydraulic', 6 * M, 0, 'n', 'T');
    s.line(6 * M, 0, 6 * M, M);
    s.text(6 * M + 1.5, M / 2, 'T', 5, { align: 'left' });
    s.display({ v: 'p', x: 6 * M, y: 4 * M, size: 4, scale: 1e-5, decimals: 1, suffix: ' bar' });
    return s.done();
  });
  r.register('Pneu.Supply.Accumulator1', () => receiver('pneumatic', ['A']));
  r.register('Pneu.Supply.Accumulator2', () => receiver('pneumatic', ['A', 'B']));
  r.register(['Hyd.Supply.Accumulator01', 'Hyd.Supply.Accumulator02'], () => hydAccumulator());
  r.register('Hyd.Supply.Tank', () => {
    const s = new Sym(4 * M, 4 * M);
    tank(s, M, 2 * M, 2 * M, 1.5 * M);
    s.line(2 * M, M, 2 * M, 3 * M);
    s.pin('A', 'hydraulic', 2 * M, 0, 'n');
    s.line(2 * M, 0, 2 * M, M);
    return s.done();
  });
  r.register(['Pneu.Supply.AirFilter', 'Hyd.Supply.Filter'], (c) =>
    conditioner(domainOf(c.classId), (s, cx, cy) => s.line(cx, cy - 2 * M, cx, cy + 2 * M, { dash: 'dash' })),
  );
  r.register(['Pneu.Supply.AirFilterAutomaticDrain', 'Pneu.Supply.AirFilterManualDrain'], (c) =>
    conditioner(
      'pneumatic',
      (s, cx, cy) => {
        s.line(cx, cy - 2 * M, cx, cy + 2 * M, { dash: 'dash' });
        s.line(cx - 1.2 * M, cy + 0.8 * M, cx + 1.2 * M, cy + 0.8 * M);
        drain(s, cx, cy + 2 * M, c.classId.endsWith('ManualDrain'));
      },
      { h: 6 * M },
    ),
  );
  r.register(['Pneu.Supply.DrainAutomatic', 'Pneu.Supply.DrainManual'], (c) =>
    conditioner(
      'pneumatic',
      (s, cx, cy) => {
        s.line(cx - 1.2 * M, cy + 0.8 * M, cx + 1.2 * M, cy + 0.8 * M);
        drain(s, cx, cy + 2 * M, c.classId.endsWith('Manual'));
      },
      { h: 6 * M },
    ),
  );
  r.register('Pneu.Supply.AirDryer', () =>
    conditioner('pneumatic', (s, cx, cy) => {
      s.line(cx - 2 * M, cy, cx + 2 * M, cy);
      triangle(s, cx, cy + 5, 5, 's', true);
    }),
  );
  r.register(['Pneu.Supply.Cooler', 'Hyd.Supply.Cooler'], (c) => conditioner(domainOf(c.classId), (s, cx, cy) => heatLine(s, cx, cy, true), { h: 4 * M }));
  r.register('Hyd.Supply.Heater', () => conditioner('hydraulic', (s, cx, cy) => heatLine(s, cx, cy, false)));
  r.register('Pneu.Supply.Lubricator', () =>
    conditioner('pneumatic', (s, cx, cy) => {
      s.line(cx, cy - 2 * M, cx, cy - 3);
      triangle(s, cx, cy, 4, 's', true);
    }),
  );
  r.register('Pneu.Supply.AirServiceUnit01', () => {
    const s = new Sym(8 * M, 5 * M);
    s.rect(M, 1.5 * M, 6 * M, 3 * M);
    filter(s, 2.5 * M, 3 * M, 6);
    adjustable(s, 4 * M, 3 * M, 12);
    s.line(5.5 * M, 3 * M - 6, 5.5 * M, 3 * M);
    triangle(s, 5.5 * M, 3 * M + 2, 3, 's', true);
    port(s, 'pneumatic', 'C1', M, 3 * M, 'w', '1');
    port(s, 'pneumatic', 'C2', 7 * M, 3 * M, 'e', '2');
    s.display({ v: 'p_manometer', x: 4 * M, y: 0.7 * M, size: 4, scale: 1e-5, decimals: 1, suffix: ' bar' });
    return s.done();
  });
  r.register('Pneu.Supply.AirServiceUnit02', () => serviceUnit());
  r.register('Pneu.Supply.AirServiceUnit03', () => serviceUnit({ lubricator: true }));
  r.register('Pneu.Supply.StartupValve', () => serviceUnit({ startup: true }));
  r.register(['Pneu.Supply.BlindPlug', 'Hyd.Supply.BlindPlug'], (c) => plug(domainOf(c.classId)));
  r.register('Pneu.Supply.Silencer', () => {
    const s = new Sym(2 * M, 3 * M);
    s.pin('A', 'pneumatic', M, 0, 'n');
    s.line(M, 0, M, M);
    silencer(s, M, M);
    return s.done();
  });
  r.register('Pneu.Supply.ManifoldC8', () => manifold('pneumatic', ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'], false));
  r.register('Hyd.Supply.Distributor2x', () => {
    const s = new Sym(4 * M, 3 * M);
    s.line(M, 2 * M, 3 * M, 2 * M);
    s.line(2 * M, M, 2 * M, 2 * M);
    s.circle(2 * M, 2 * M, 1.5, { fill: 'stroke' });
    port(s, 'hydraulic', 'A', M, 2 * M, 'w');
    port(s, 'hydraulic', 'B', 3 * M, 2 * M, 'e');
    port(s, 'hydraulic', 'C', 2 * M, M, 'n');
    return s.done();
  });
  r.register('Hyd.Supply.Distributor4x', () => manifold('hydraulic', ['B', 'C', 'D', 'E'], false));
  r.register('Hyd.Supply.Distributor4xWithGauge', () => manifold('hydraulic', ['B', 'C', 'D', 'E'], true));
  r.register('Hyd.Supply.HoseLine', () => {
    const s = new Sym(8 * M, 3 * M);
    port(s, 'hydraulic', 'A', M, M, 'w');
    port(s, 'hydraulic', 'B', 7 * M, M, 'e');
    s.arc(4 * M, -7.5, 22.5, 216.87, 323.13);
    for (const x of [M, 7 * M]) s.line(x, M - 3, x, M + 3, { width: 1.5 });
    return s.done();
  });
}
