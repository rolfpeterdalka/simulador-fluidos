import { describe, expect, it } from 'vitest';
import { darkCss, resolveTheme, themedContext } from '../src/app/theme.ts';
import { defaultAppearance, themeChoice } from '../src/settings/appearance.ts';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex: string) => rgb(hex).reduce((a, b) => a + b, 0) / 3;

/** Contexto de mentira: normaliza "#RGB"/"#RRGGBB" como o canvas e ignora o resto. */
class FakeContext {
  #fill = '#000000';
  calls: string[] = [];
  get fillStyle(): string {
    return this.#fill;
  }
  set fillStyle(v: string) {
    const m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v);
    if (m) this.#fill = `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}`.toLowerCase();
    else if (/^#[0-9a-f]{6}$/i.test(v)) this.#fill = v.toLowerCase();
  }
  fillRect(): void {
    this.calls.push(this.#fill);
  }
}

describe('tema (D165)', () => {
  it('segue a escolha e, em "O do sistema", o sistema', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(defaultAppearance().theme).toBe('system');
    expect(themeChoice({ ...defaultAppearance(), theme: 'roxo' as never })).toBe('system');
  });

  it('inverte a claridade e mantém o tom', () => {
    const paper = darkCss('#ffffff');
    const ink = darkCss('#000000');
    expect(lum(paper)).toBeLessThan(45);
    expect(lum(ink)).toBeGreaterThan(220);
    // Vermelho continua vermelho; azul escuro da pressão fica azul claro.
    const [r, g, b] = rgb(darkCss('#d32f2f'));
    expect(r).toBeGreaterThan(g + 60);
    expect(r).toBeGreaterThan(b + 60);
    const blue = rgb(darkCss('#0d3b8c'));
    expect(blue[2]).toBeGreaterThan(blue[0] as number);
    expect(lum(darkCss('#0d3b8c'))).toBeGreaterThan(lum('#0d3b8c'));
    // Transparência fica; formas desconhecidas voltam iguais.
    expect(darkCss('rgba(0, 99, 177, 0.08)')).toMatch(/^rgba\(\d+, \d+, \d+, 0\.08\)$/);
    expect(darkCss('transparent')).toBe('transparent');
  });

  it('troca as cores ao pintar e devolve a cor pedida ao ler', () => {
    const fake = new FakeContext();
    const plain = fake as unknown as CanvasRenderingContext2D;
    expect(themedContext(plain, 'light')).toBe(plain);
    const g = themedContext(plain, 'dark');
    expect(themedContext(plain, 'dark')).toBe(g);
    g.fillStyle = '#FFF';
    expect(g.fillStyle).toBe('#ffffff');
    g.fillRect(0, 0, 1, 1);
    expect(fake.calls[0]).toBe(darkCss('#ffffff'));
    // Guardar e repor não converte duas vezes.
    const kept = g.fillStyle;
    g.fillStyle = '#000000';
    g.fillStyle = kept;
    g.fillRect(0, 0, 1, 1);
    expect(fake.calls[1]).toBe(darkCss('#ffffff'));
    // Cor inválida: fica a anterior, sem nova troca.
    g.fillStyle = 'nada';
    g.fillRect(0, 0, 1, 1);
    expect(fake.calls[2]).toBe(darkCss('#ffffff'));
  });
});
