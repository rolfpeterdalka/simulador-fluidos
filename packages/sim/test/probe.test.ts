import { describe, expect, it } from 'vitest';
import { ProbeRing } from '../src/index.ts';

/** Senoide de 1 kHz e 5 V de pico amostrada a cada 10 µs, de t0 a t1. */
function sine(t0: number, t1: number, dt = 1e-5): { data: Float64Array; count: number } {
  const n = Math.round((t1 - t0) / dt) + 1;
  const data = new Float64Array(2 * n);
  for (let i = 0; i < n; i++) {
    const t = t0 + i * dt;
    data[2 * i] = t;
    data[2 * i + 1] = 5 * Math.sin(2 * Math.PI * 1000 * t);
  }
  return { data, count: n };
}

describe('sonda rápida do osciloscópio (9.4)', () => {
  it('disparo na subida e na descida: o cruzamento mais recente com a janela inteira depois dele', () => {
    const p = new ProbeRing(['P1.v']);
    const s = sine(0, 0.0105);
    p.append(s.data, s.count, 2);
    expect(p.newest).toBeCloseTo(0.0105, 12);
    // Subida em 0 V a cada 1 ms; com 2 ms de tela, o último com tela cheia é 8 ms.
    expect(p.trigger(0, 0, true, 0.002)).toBeCloseTo(0.008, 9);
    // Descida em 0 V: meio período depois das subidas.
    expect(p.trigger(0, 0, false, 0.002)).toBeCloseTo(0.0085, 9);
    // Nível de 2,5 V na subida: sen = 0,5 em 1/12 do período.
    expect(p.trigger(0, 2.5, true, 0.001)).toBeCloseTo(0.009 + 1 / 12000, 6);
    // Nível fora da amplitude: sem disparo.
    expect(p.trigger(0, 6, true, 0.001)).toBeUndefined();
    expect(p.mean(0, 0.001, 0.003)).toBeCloseTo(0, 2);
  });

  it('buffer circular: as linhas mais antigas saem; limpar esvazia; largura errada é erro', () => {
    const p = new ProbeRing(['P1.v'], 100);
    const s = sine(0, 0.0015);
    p.append(s.data, s.count, 2);
    expect(p.length).toBe(100);
    expect(p.time(0)).toBeCloseTo(0.00051, 12);
    expect(p.time(99)).toBeCloseTo(0.0015, 12);
    expect(p.lowerBound(0.001)).toBe(49);
    expect(p.column('P1.v')).toBe(0);
    expect(p.column('P2.v')).toBeUndefined();
    p.clear();
    expect(p.length).toBe(0);
    expect(p.newest).toBeUndefined();
    expect(() => p.append(new Float64Array(3), 1, 3)).toThrow();
  });
});
