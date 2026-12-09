import { describe, expect, it } from 'vitest';
import type { SymbolDef } from '@sf/symbols';
import type { SoundCategory } from '../src/settings/settings.ts';
import { type SoundSource, soundState, SoundWatch } from '../src/sim/sound-watch.ts';
import { categoryOfFile, synthesize } from '../src/sim/sounds.ts';

const symbol = (layers: SymbolDef['layers'] = [], rest: Record<string, number> = {}): SymbolDef => ({ width: 10, height: 10, layers, connectors: [], displays: [], rest });

describe('sons da simulação (8.7)', () => {
  it('cada categoria sintetizada: curta, audível e sem saturar; a campainha fecha o laço sem emenda', () => {
    for (const c of ['switch', 'relay', 'valve', 'cylinder', 'horn'] as SoundCategory[]) {
      const a = synthesize(c, 48000);
      const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      expect(a.length, c).toBeGreaterThan(1000);
      expect(a.length, c).toBeLessThan(48000 * 0.25);
      expect(peak, c).toBeGreaterThan(0.3);
      expect(peak, c).toBeLessThanOrEqual(0.8 + 1e-6);
      expect(a.every(Number.isFinite), c).toBe(true);
    }
    const horn = synthesize('horn', 44100);
    // Continua do fim para o começo como continua de uma amostra para a seguinte.
    const step = Math.abs((horn[1] as number) - (horn[0] as number));
    expect(Math.abs((horn[0] as number) - (horn[horn.length - 1] as number))).toBeLessThan(step * 3 + 1e-3);
    // O mesmo som sempre (ruído reproduzível).
    expect(synthesize('valve', 22050)).toEqual(synthesize('valve', 22050));
  });

  it('categoria pelo nome do arquivo do Anexo A', () => {
    expect(categoryOfFile('relay.wav')).toBe('relay');
    expect(categoryOfFile('Switch.WAV')).toBe('switch');
    expect(categoryOfFile('cylinder.wav')).toBe('cylinder');
    expect(categoryOfFile('outro.wav')).toBeUndefined();
  });

  it('estado discreto: variável comum arredondada; a de animação muda só ao assentar num inteiro', () => {
    const relay: SoundSource = { page: 0, ident: 'K1', category: 'relay', vars: ['mode'], symbol: symbol() };
    expect(soundState(relay, (n) => (n === 'mode' ? 0.9 : undefined))).toEqual([1]);
    expect(soundState(relay, undefined)).toBeUndefined();
    const valve: SoundSource = { page: 0, ident: 'V1', category: 'valve', vars: ['PIC_x'], symbol: symbol([], { PIC_x: 0 }) };
    expect(soundState(valve, () => undefined)).toEqual([0]);
    expect(soundState(valve, () => 0.5, [0])).toEqual([0]);
    expect(soundState(valve, () => 0.99, [0])).toEqual([1]);
    // Camadas condicionais ("animation").
    const sw: SoundSource = { page: 0, ident: 'S1', category: 'switch', vars: [], symbol: symbol([{ id: 'on', shapes: [], when: { v: 'actuated', op: '=', value: 1 } }, { id: 'base', shapes: [] }]) };
    expect(soundState(sw, () => 0)).toEqual([0]);
    expect(soundState(sw, () => 1)).toEqual([1]);
  });

  it('vigia: toca na mudança (não no primeiro quadro) e liga a campainha em laço enquanto ativa', () => {
    const played: string[] = [];
    const loops: string[] = [];
    const out = { play: (c: SoundCategory) => played.push(c), loop: (k: string, c: SoundCategory, on: boolean) => loops.push(`${k}:${c}:${on}`) };
    const watch = new SoundWatch(
      [
        { page: 0, ident: 'K1', category: 'relay', vars: ['mode'], symbol: symbol() },
        { page: 1, ident: 'B1', category: 'horn', vars: ['mode'], symbol: symbol() },
        { page: 0, ident: 'Z1', category: 'valve', vars: ['PIC_x'], symbol: symbol() },
      ],
      out,
      's1:',
    );
    const frame = (k1: number, b1: number, z1?: number) =>
      watch.frame((page, ident) => {
        if (ident === 'Z1') return z1 === undefined ? undefined : () => z1;
        const v = page === 0 ? k1 : b1;
        return (n) => (n === 'mode' ? v : undefined);
      });
    frame(0, 0);
    expect(played).toEqual([]);
    frame(1, 0);
    expect(played).toEqual(['relay']);
    frame(1, 1, 0.4);
    expect(loops.at(-1)).toBe('s1:1/B1:horn:true');
    frame(0, 0, 1);
    expect(played).toEqual(['relay', 'relay', 'valve']);
    expect(loops.at(-1)).toBe('s1:1/B1:horn:false');
    expect(watch.size).toBe(3);
  });
});
