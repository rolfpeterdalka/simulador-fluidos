import { describe, expect, it } from 'vitest';
import {
  allQuantities,
  convert,
  evalFactor,
  fromSI,
  gaugePressure,
  quantityOf,
  toSI,
  UnknownUnitError,
} from '../src/index.ts';

/** Tolerância padrão da seção 21: 0,5 %. */
const close = (actual: number, expected: number, rel = 0.005) =>
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(Math.abs(expected) * rel);

describe('21.1 Conversões e constantes', () => {
  it('1 g/s de ar equivale a 46,41 l/min (fator 46,405, 3.2)', () => {
    close(convert(1, 'g/s', 'l/min', 'pneumatic'), 46.41);
    close(convert(-1, 'g/s', 'l/min', 'pneumatic'), -46.41);
  });

  it('700 000 Pa absolutos com 1000 hPa de atmosfera aparecem como 6 bar', () => {
    const pAtm = toSI(1000, 'hPa');
    expect(fromSI(gaugePressure(700_000, pAtm), 'bar')).toBeCloseTo(6, 12);
  });

  it('1 bar.min2/l2 = 3,6e14 Pa.s2/m6', () => {
    close(toSI(1, 'bar.min2/l2'), 3.6e14);
  });

  it('vazamento hidráulico de 1 l/(min.bar) = 1,6667e-10 m3/(s.Pa)', () => {
    close(toSI(1, 'l/(min.bar)', 'hydraulic'), 1.6667e-10);
  });

  it('vazamento pneumático de 1 l/(min.bar) = 2,155e-10 kg/(s.Pa)', () => {
    close(toSI(1, 'l/(min.bar)', 'pneumatic'), 2.155e-10);
  });

  it('módulo de compressibilidade gravado 18000000 hPa = 1,8e9 Pa', () => {
    expect(toSI(18_000_000, 'hPa')).toBe(1.8e9);
  });
});

describe('unidades', () => {
  it('l/min depende do fluido', () => {
    expect(quantityOf('l/min', 'pneumatic')).toBe('massFlow');
    expect(quantityOf('l/min', 'hydraulic')).toBe('volumeFlow');
    expect(quantityOf('l/min')).toBe('volumeFlow');
    close(toSI(60, 'l/min', 'hydraulic'), 1e-3);
  });

  it('temperatura com deslocamento', () => {
    expect(toSI(20, '°C')).toBeCloseTo(293.15, 12);
    expect(convert(100, '°C', '°F')).toBeCloseTo(212, 9);
    expect(fromSI(273.15, '°C')).toBeCloseTo(0, 12);
  });

  it('rotação: 1/min para rad/s e para rotações por segundo', () => {
    close(toSI(60, '1/min'), 2 * Math.PI);
    expect(convert(120, '1/min', '1/s')).toBeCloseTo(2, 12);
    expect(quantityOf('1/s')).toBe('rate');
  });

  it('grafias com sobrescrito e ponto médio', () => {
    expect(toSI(1, 'm³/h', 'hydraulic')).toBeCloseTo(1 / 3600, 15);
    expect(toSI(2, 'kg·m²')).toBe(2);
    expect(toSI(1, 'µF')).toBe(1e-6);
  });

  it('conversão entre grandezas diferentes é recusada', () => {
    expect(() => convert(1, 'bar', 'mm')).toThrow(UnknownUnitError);
    expect(() => toSI(1, 'furlong')).toThrow(UnknownUnitError);
  });

  it('toda grandeza tem a unidade SI com fator 1 e todas as unidades de exibição existem', () => {
    for (const q of allQuantities()) {
      const si = q.units.get(q.si);
      expect(si, `${q.name}: unidade SI ${q.si}`).toBeDefined();
      expect(si?.factor).toBe(1);
      expect(si?.offset).toBe(0);
      for (const d of q.display) expect(q.units.has(d), `${q.name}: ${d}`).toBe(true);
    }
  });

  it('avaliador de fatores', () => {
    expect(evalFactor('2*pi/60')).toBeCloseTo(Math.PI / 30, 15);
    expect(evalFactor('-(1+2)*3')).toBe(-9);
    expect(evalFactor('1e-3/60')).toBeCloseTo(1.6666666666666667e-5, 20);
    expect(() => evalFactor('alert(1)')).toThrow();
  });
});
