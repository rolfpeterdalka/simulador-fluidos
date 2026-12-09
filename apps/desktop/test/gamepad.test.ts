import { describe, expect, it } from 'vitest';
import { applyDeadZone, axisToValue, inputLabel, inputPosition, movedInput, newBinding, readBindings, repeatedAliases } from '../src/gamepad/gamepad.ts';

const pad = (axes: number[], pressed: number[] = []) => ({ axes, buttons: Array.from({ length: 4 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })) });

describe('controle de jogo (8.5)', () => {
  it('zona morta: zero dentro, reescalado fora', () => {
    expect(applyDeadZone(0.05, 0.1)).toBe(0);
    expect(applyDeadZone(-0.1, 0.1)).toBe(0);
    expect(applyDeadZone(1, 0.1)).toBeCloseTo(1, 12);
    expect(applyDeadZone(-0.55, 0.1)).toBeCloseTo(-0.5, 12);
    expect(applyDeadZone(1.2, 0)).toBe(1);
  });

  it('reta da faixa: valor pela posição do eixo, entre os dois valores', () => {
    const b = { deadZone: 0, line: { x1: -1, y1: 0, x2: 1, y2: 10 } };
    expect(axisToValue(-1, b)).toBeCloseTo(0, 12);
    expect(axisToValue(0, b)).toBeCloseTo(5, 12);
    expect(axisToValue(1, b)).toBeCloseTo(10, 12);
    // Alavanca que volta ao zero: só a metade positiva vale, e o zero é o mínimo.
    const half = { deadZone: 0.1, line: { x1: 0, y1: 2, x2: 1, y2: 6 } };
    expect(axisToValue(0, half)).toBeCloseTo(2, 12);
    expect(axisToValue(-0.8, half)).toBeCloseTo(2, 12);
    expect(axisToValue(1, half)).toBeCloseTo(6, 12);
    // Reta decrescente.
    expect(axisToValue(1, { deadZone: 0, line: { x1: -1, y1: 8, x2: 1, y2: 4 } })).toBeCloseTo(4, 12);
    expect(axisToValue(0.3, { deadZone: 0, line: { x1: 0.5, y1: 1, x2: 0.5, y2: 3 } })).toBe(1);
  });

  it('atribuição nova pela faixa da variável, com apelido único', () => {
    const b = newBinding({ variable: 'V1.opening', kind: 'value', min: 0, max: 1 }, ['V1.opening']);
    expect(b.alias).toBe('V1.opening (2)');
    expect(b.line).toEqual({ x1: -1, y1: 0, x2: 1, y2: 1 });
    expect(newBinding({ variable: 'S1.actuated', kind: 'momentary' }).line).toEqual({ x1: -1, y1: 0, x2: 1, y2: 1 });
    expect([...repeatedAliases([{ ...b, alias: 'A' }, { ...b, alias: ' a ' }, { ...b, alias: 'B' }])]).toEqual(['a']);
  });

  it('opções gravadas: as atribuições estragadas ficam de fora', () => {
    const ok = { variable: 'V1.opening', alias: 'Válvula', deadZone: 0.2, line: { x1: -1, y1: 0, x2: 1, y2: 1 }, input: { kind: 'axis', index: 1 } };
    const list = readBindings([ok, { ...ok, variable: 'semponto' }, { ...ok, line: { x1: 0 } }, { ...ok, input: { kind: 'tecla', index: 0 } }, { ...ok, deadZone: 5 }, 3, null]);
    expect(list).toHaveLength(3);
    expect(list[0]).toEqual(ok);
    expect(list[1]?.input).toBeUndefined();
    expect(list[2]?.deadZone).toBe(0.9);
    expect(readBindings('x')).toEqual([]);
  });

  it('captura da entrada e posição: eixo com mais de meio curso ou botão apertado', () => {
    const base = pad([0, 0.1, 0]);
    expect(movedInput(base, pad([0.2, 0.1, 0]))).toBeUndefined();
    expect(movedInput(base, pad([0.2, -0.9, 0.7]))).toEqual({ kind: 'axis', index: 1 });
    expect(movedInput(base, pad([0.9, 0.1, 0], [2]))).toEqual({ kind: 'button', index: 2 });
    expect(inputPosition(pad([0.3]), { kind: 'axis', index: 0 })).toBe(0.3);
    expect(inputPosition(pad([], [1]), { kind: 'button', index: 1 })).toBe(1);
    expect(inputPosition(pad([]), { kind: 'button', index: 9 })).toBeUndefined();
    expect(inputLabel({ kind: 'axis', index: 0 })).toBe('Eixo 1');
    expect(inputLabel(undefined)).toBe('—');
  });
});
