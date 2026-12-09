import { describe, expect, it } from 'vitest';
import { BELT_SPEED, beltSpeed, FLOW_REFERENCE, FlowBelt, flowing } from '../src/index.ts';

describe('animação de fluxo (8.7)', () => {
  it('sentido só acima de 0,1 % da vazão de referência do domínio', () => {
    const ref = FLOW_REFERENCE.hydraulic as number;
    expect(flowing(ref * 2e-3, 'hydraulic')).toBe(true);
    expect(flowing(-ref * 2e-3, 'hydraulic')).toBe(true);
    expect(flowing(ref * 5e-4, 'hydraulic')).toBe(false);
    expect(flowing(1, 'digital')).toBe(false);
    expect(flowing(undefined, 'electric')).toBe(false);
  });

  it('velocidade dos traços: log(1 + |q|/q_ref), com o sinal do fluxo, parada abaixo da margem', () => {
    const ref = FLOW_REFERENCE.electric as number;
    expect(beltSpeed(ref, 'electric')).toBeCloseTo(BELT_SPEED * Math.log(2), 9);
    expect(beltSpeed(-ref * 9, 'electric')).toBeCloseTo(-BELT_SPEED * Math.log(10), 9);
    expect(beltSpeed(ref * 1e-4, 'electric')).toBe(0);
    expect(beltSpeed(1, 'mechanical')).toBe(0);
  });

  it('esteira: a fase anda com o relógio só em execução, uma vez por instante', () => {
    const belt = new FlowBelt();
    const line = { ident: 'L1', type: 'electric' as const };
    const q = FLOW_REFERENCE.electric as number;
    belt.tick(1000, true);
    expect(belt.phase(line, q)).toBe(0);
    belt.tick(1100, true);
    const p = belt.phase(line, q);
    expect(p).toBeCloseTo(0.1 * BELT_SPEED * Math.log(2), 9);
    // Segunda janela da mesma página no mesmo instante: a mesma fase.
    belt.tick(1100, true);
    expect(belt.phase(line, q)).toBeCloseTo(p, 12);
    // Pausada: congela.
    belt.tick(5000, false);
    expect(belt.phase(line, q)).toBeCloseTo(p, 12);
    // Fluxo ao contrário: volta.
    belt.tick(6000, true);
    belt.tick(6050, true);
    expect(belt.phase(line, -q)).toBeLessThan(p);
    // Fase sempre dentro de um período do traço.
    for (let t = 7000; t < 9000; t += 100) {
      belt.tick(t, true);
      expect(Math.abs(belt.phase(line, q * 1000))).toBeLessThan(8);
    }
  });
});
