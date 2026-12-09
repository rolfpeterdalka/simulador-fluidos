import { describe, expect, it } from 'vitest';
import { SampleLog, valueAt } from '../src/index.ts';

const rows = (...r: number[][]) => ({ data: Float64Array.from(r.flat()), count: r.length, width: (r[0] ?? []).length });

describe('registro das grandezas observadas (9.3)', () => {
  it('guarda só as mudanças; o patamar entra antes da linha que muda; o último repetido fica pendente', () => {
    const log = new SampleLog(['O1.x', 'O1.v']);
    const a = rows([0, 0, 1], [0.001, 0, 1], [0.002, 0, 1], [0.003, 1, 1]);
    log.append(a.data, a.count, a.width);
    const x = log.series('O1.x');
    expect(x && [...x.t]).toEqual([0, 0.002, 0.003]);
    expect(x && [...x.v]).toEqual([0, 0, 1]);
    expect(x?.tail).toBeUndefined();
    const b = rows([0.004, 1, 1], [0.005, 1, 1]);
    log.append(b.data, b.count, b.width);
    expect(log.length).toBe(3);
    expect(log.time).toBe(0.005);
    expect(log.series('O1.v')?.tail).toEqual({ t: 0.005, v: 1 });
    expect(log.valueAt('O1.x', 0.0025)).toBeCloseTo(0.5, 12);
    expect(log.valueAt('O1.x', 0.0045)).toBe(1);
    expect(log.valueAt('O1.x', -1)).toBe(0);
    expect(log.has('O1.v')).toBe(true);
    expect(log.series('O2.x')).toBeUndefined();
  });

  it('mudança pequena perto da escala da coluna conta; ruído numérico não', () => {
    const log = new SampleLog(['p']);
    const a = rows([0, 1e5], [0.001, 1e5 + 1e-6], [0.002, 1e5 + 2e-6], [0.003, 1e5 + 1]);
    log.append(a.data, a.count, a.width);
    expect([...(log.series('p')?.t ?? [])]).toEqual([0, 0.002, 0.003]);
  });

  it('cresce além do tamanho inicial; limpar recomeça em vetores novos; largura errada é erro', () => {
    const log = new SampleLog(['s']);
    const n = 3000;
    const data = new Float64Array(2 * n);
    for (let i = 0; i < n; i++) {
      data[2 * i] = i * 1e-3;
      data[2 * i + 1] = i;
    }
    log.append(data, n, 2);
    expect(log.length).toBe(n);
    const before = log.series('s')?.v.buffer;
    expect(valueAt(log.series('s') ?? { t: new Float64Array(), v: new Float64Array(), n: 0 }, 1.5)).toBeCloseTo(1500, 9);
    log.clear();
    expect(log.length).toBe(0);
    expect(log.time).toBe(0);
    expect(log.series('s')?.v.buffer).not.toBe(before);
    expect(() => log.append(new Float64Array(3), 1, 3)).toThrow();
  });
});
