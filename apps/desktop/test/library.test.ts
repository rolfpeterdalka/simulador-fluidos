import { describe, expect, it } from 'vitest';
import { editDistance, matches } from '../src/library/search.ts';
import { buildTree, folderOf } from '../src/library/tree.ts';

describe('busca da biblioteca (4.3)', () => {
  it('termos em qualquer ordem, separados por vírgula ou espaço, sem maiúsculas nem acentos', () => {
    expect(matches('valvula, direcional', 'Válvula Direcional 4/2')).toBe(true);
    expect(matches('DIRECIONAL valv', 'Válvula Direcional 4/2')).toBe(true);
    expect(matches('direcional retenção', 'Válvula Direcional 4/2')).toBe(false);
  });

  it('busca aproximada tolera erros de digitação', () => {
    expect(matches('valvla', 'Válvula de retenção')).toBe(false);
    expect(matches('valvla', 'Válvula de retenção', true)).toBe(true);
    expect(matches('retensao', 'Válvula de retenção', true)).toBe(true);
    expect(matches('cilindro', 'Válvula de retenção', true)).toBe(false);
  });

  it('distância de edição com limite', () => {
    expect(editDistance('kitten', 'sitting', 5)).toBe(3);
    expect(editDistance('kitten', 'sitting', 1)).toBe(2);
  });
});

describe('árvore da biblioteca', () => {
  it('pastas por tecnologia e família, regras mais específicas primeiro', () => {
    expect(folderOf('Pneu.DirectionalValve.FourPins')).toEqual(['Pneumática', 'Válvulas', 'Direcionais configuráveis']);
    expect(folderOf('Hyd.DirectionalValve2.X')).toEqual(['Hidráulica', 'Válvulas', 'Direcionais configuráveis']);
    expect(folderOf('Digital.MultiPin')).toEqual(['Digital', 'Outros']);
  });

  it('monta a árvore com pastas e itens ordenados', () => {
    const t = buildTree([
      { classId: 'Pneu.Supply.B', title: 'Bloco' },
      { classId: 'Hyd.Supply.A', title: 'Tanque' },
      { classId: 'Pneu.Supply.A', title: 'Alimentação' },
    ]);
    expect(t.folders.map((f) => f.name)).toEqual(['Pneumática', 'Hidráulica']);
    expect(t.folders[0].folders[0].items.map((i) => i.title)).toEqual(['Alimentação', 'Bloco']);
  });
});
