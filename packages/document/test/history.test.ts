import { describe, expect, it } from 'vitest';
import * as cmd from '../src/edit/commands.ts';
import { EditHistory } from '../src/edit/history.ts';
import { createComponent } from '../src/model/component.ts';
import { findObject } from '../src/model/objects.ts';
import type { CircuitPage } from '../src/model/types.ts';
import { samplePage } from './fixtures.ts';

describe('desfazer e refazer (5.15)', () => {
  it('21.15.5: 50 operações seguidas são desfeitas e refeitas exatamente', () => {
    const h = new EditHistory<CircuitPage>(samplePage());
    const initial = h.current;
    const snapshots: CircuitPage[] = [initial];
    for (let i = 0; i < 50; i++) {
      switch (i % 6) {
        case 0:
          h.apply('Inserir', (p) => cmd.addObject(p, createComponent('Pneu.Supply.AirSupply', { ident: `O${100 + i}`, x1: i, y1: i })));
          break;
        case 1:
          h.apply('Mover', (p) => cmd.moveObjects(p, ['O20', 'O30'], 6, -6));
          break;
        case 2:
          h.apply('Parâmetro', (p) => cmd.setConst(p, 'O20', 'pNom', String(i / 10), 'bar'));
          break;
        case 3:
          h.apply('Girar', (p) => cmd.rotateObjects(p, ['O20'], 90));
          break;
        case 4:
          h.apply('Ligar', (p) => cmd.addConnect(p, `O${100 + i - 4}.1`, 'O20.1'));
          break;
        case 5:
          h.apply('Apagar', (p) => cmd.removeObjects(p, [`O${100 + i - 5}`]));
          break;
      }
      snapshots.push(h.current);
    }
    expect(h.depth.undo).toBe(50);
    for (let i = 49; i >= 0; i--) {
      expect(h.undo()).toBe(true);
      expect(h.current).toStrictEqual(snapshots[i]);
    }
    expect(h.current).toStrictEqual(initial);
    for (let i = 1; i <= 50; i++) {
      expect(h.redo()).toBe(true);
      expect(h.current).toStrictEqual(snapshots[i]);
    }
    expect(h.canRedo).toBe(false);
  });

  it('apagar componente remove as ligações, a linha com modelo e a falha', () => {
    const h = new EditHistory<CircuitPage>(samplePage());
    h.apply('Apagar', (p) => cmd.removeObjects(p, ['O20']));
    const p = h.current;
    expect(findObject(p.objects, 'O20')).toBeUndefined();
    expect(p.objects.some((o) => o.kind === 'connect' && o.con1 === 'O20.1')).toBe(false);
    expect(findObject(p.objects, 'O21')).toBeUndefined();
    expect(p.failureConfigurations[0]?.components).toEqual([]);
    expect(h.undo()).toBe(true);
    expect(findObject(h.current.objects, 'O21')).toBeDefined();
  });

  it('edição sem efeito não entra na pilha; amend não é desfazível; estado alterado', () => {
    const h = new EditHistory<CircuitPage>(samplePage(), { limit: 100 });
    expect(h.isModified).toBe(false);
    h.apply('Nada', () => {});
    expect(h.canUndo).toBe(false);
    h.amend((p) => cmd.setConst(p, 'O20', 'pNom', '4', 'bar'));
    expect(h.canUndo).toBe(false);
    expect(h.isModified).toBe(true);
    h.markSaved();
    expect(h.isModified).toBe(false);
  });

  it('limite de níveis descarta os mais antigos', () => {
    const h = new EditHistory<CircuitPage>(samplePage(), { limit: 100 });
    for (let i = 0; i < 120; i++) h.apply('Mover', (p) => cmd.moveObjects(p, ['O20'], 1, 0));
    expect(h.depth.undo).toBe(100);
  });
});

describe('grupos de edições (5.12)', () => {
  it('juntam as edições numa entrada; cada uma vê a anterior; o limite vale ao fechar', () => {
    const h = new EditHistory({ a: 0, b: 0 }, { limit: 2 });
    h.apply('um', (d) => {
      d.a = 1;
    });
    h.group('Propriedades', () => {
      h.apply('x', (d) => {
        d.a = 2;
      });
      h.apply('y', (d) => {
        d.b = d.a * 10;
      });
      h.group('interno', () => h.apply('z', (d) => void (d.b += 1)));
    });
    expect(h.current).toEqual({ a: 2, b: 21 });
    expect(h.undoLabel).toBe('Propriedades');
    expect(h.depth.undo).toBe(2);
    h.undo();
    expect(h.current).toEqual({ a: 1, b: 0 });
    h.redo();
    expect(h.current).toEqual({ a: 2, b: 21 });
    h.group('vazio', () => {});
    expect(h.undoLabel).toBe('Propriedades');
  });
});
