import { describe, expect, it } from 'vitest';
import { drawingOnly, shortcutOf, textFieldOwns } from '../src/app/commands.ts';

const key = (k: string, m: { ctrl?: boolean; shift?: boolean; alt?: boolean } = {}) =>
  shortcutOf({ key: k, ctrlKey: !!m.ctrl, metaKey: false, shiftKey: !!m.shift, altKey: !!m.alt });

describe('atalhos (4.2)', () => {
  it('normaliza teclas e modificadores', () => {
    expect(key('s', { ctrl: true })).toBe('Ctrl+S');
    expect(key('A', { shift: true })).toBe('Shift+A');
    expect(key('F9')).toBe('F9');
    expect(key('Delete')).toBe('Del');
    expect(key('Shift', { shift: true })).toBeUndefined();
  });

  it('letras e teclas de navegação só na área de desenho', () => {
    expect(drawingOnly('R')).toBe(true);
    expect(drawingOnly('Shift+C')).toBe(true);
    expect(drawingOnly('Del')).toBe(true);
    expect(drawingOnly('F6')).toBe(false);
    expect(drawingOnly('Ctrl+S')).toBe(false);
  });

  it('campo de texto fica com copiar, colar e desfazer', () => {
    expect(textFieldOwns('Ctrl+C')).toBe(true);
    expect(textFieldOwns('Ctrl+S')).toBe(false);
    expect(textFieldOwns('F9')).toBe(false);
  });
});
