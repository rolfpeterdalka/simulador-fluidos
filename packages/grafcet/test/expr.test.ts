import { describe, expect, it } from 'vitest';
import { ExpressionError, formatExpression, parseExpression, timeValue, tokenize } from '../src/index.ts';

const fmt = (s: string) => formatExpression(parseExpression(s));
const error = (s: string) => {
  try {
    parseExpression(s);
  } catch (e) {
    if (e instanceof ExpressionError) return e.message;
    throw e;
  }
  return '';
};

describe('expressões do GRAFCET (12.4)', () => {
  it('tempos combináveis em d, h, m, s e ms', () => {
    expect(timeValue('2s500ms')).toBe(2.5);
    expect(timeValue('1h2m')).toBe(3720);
    expect(timeValue('1d')).toBe(86400);
    expect(timeValue('20')).toBeUndefined();
    expect(tokenize('3 s').map((t) => t.kind)).toEqual(['time', 'end']);
  });

  it('identificações com "-" em posição de operando, nomes com pontos e unidades', () => {
    expect(fmt('RE -S1')).toBe('RE -S1');
    expect(fmt('-1A1.v [m/s] > 0.001')).toBe('[-1A1.v [m/s] > 0.001]');
    expect(fmt('1.3.v [m/s] >= 0.5')).toBe('[1.3.v [m/s] >= 0.5]');
    expect(fmt('X1 - 2')).toBe('X1 - 2');
    expect(fmt('C -2')).toBe('C - 2');
    expect(fmt('G1.X2 * XG3')).toBe('G1.X2 * XG3');
  });

  it('lógica, bordas, comparações entre colchetes e aritmética com precedência', () => {
    expect(fmt('NOT (a + b)')).toBe('NOT (a + b)');
    expect(parseExpression('NOT a * b')).toMatchObject({ k: 'bin', op: '*', a: { k: 'not' } });
    expect(parseExpression('RE (X1 * X2) + c')).toMatchObject({ k: 'bin', op: '+', a: { k: 're', a: { k: 'bin', op: '*' } } });
    expect(fmt('[C > 6] * X1')).toBe('[C > 6] * X1');
    expect(fmt('a + b * c ^ 2')).toBe('a + (b * (c ^ 2))');
    expect(fmt('max(abs(-2), sqrt(9)) = 3')).toBe('[max(abs(-2), sqrt(9)) = 3]');
    expect(fmt('(-1A1.x [mm] >= 10) * (-1A1.x [mm] <= 100)')).toBe('[-1A1.x [mm] >= 10] * [-1A1.x [mm] <= 100]');
  });

  it('retardos: forma curta, com queda e limite de tempo', () => {
    expect(parseExpression('2s/X2')).toMatchObject({ k: 'delay', t1: 2, t2: 0, a: { k: 'name', name: 'X2' } });
    expect(parseExpression('3 s / X1 / 1 s')).toMatchObject({ k: 'delay', t1: 3, t2: 1 });
    expect(parseExpression('NOT (5s/X4)')).toMatchObject({ k: 'not', a: { k: 'delay', t1: 5 } });
    expect(parseExpression('2s500ms/X1 * a')).toMatchObject({ k: 'bin', op: '*', a: { k: 'delay', t1: 2.5 } });
  });

  it('erros com mensagem e trecho', () => {
    expect(error('a +')).toBe('expressão incompleta');
    expect(error('NOT')).toBe('expressão incompleta');
    expect(error('max(1)')).toBe('max espera 2 argumentos');
    expect(error('a b')).toBe('sobra no fim: b');
    expect(error('[a > 1')).toBe('falta "]"');
    expect(error('a > b > c')).toBe('comparações encadeadas: use colchetes');
    expect(error('')).toBe('expressão vazia');
    expect(error('a # b')).toBe('caractere inesperado: #');
    try {
      parseExpression('a + )');
    } catch (e) {
      expect(e).toMatchObject({ at: 4, end: 5 });
    }
  });
});
