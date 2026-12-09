import { allEntries, getClass } from '@sf/catalog';
import { describe, expect, it } from 'vitest';
import { createComponent } from '../src/model/component.ts';
import { nextIdent } from '../src/model/ids.ts';
import { createPage } from '../src/model/page.ts';
import { samplePage } from './fixtures.ts';

describe('criação de componentes pelo catálogo', () => {
  it('reais com unidade vão como const na unidade do modelo (4.9)', () => {
    const c = createComponent('Pneu.Supply.AirSupply', { ident: 'O1' });
    expect(c.consts.find((x) => x.ident === 'pNom')).toEqual({ ident: 'pNom', value: '6', unit: 'bar' });
    expect(c.connectors[0]?.conRef).toMatch(/^StaticLayer\.\d+$/);
    const cls = getClass('Pneu.Supply.AirSupply');
    expect(c.parameters.length + c.consts.length).toBe(cls?.parameters.length);
  });

  it('classe de id mascarado grava o nome próprio', () => {
    const masked = allEntries().find((e) => e.maskedId && e.variant === 0);
    const c = createComponent(masked!.id, { ident: 'O1' });
    expect(c.objectRef).not.toContain('…');
    expect(getClass(c.objectRef!)).toBe(masked);
  });

  it('todas as classes do catálogo geram componente', () => {
    for (const e of allEntries()) {
      const c = createComponent(e.id, { ident: 'O1', variant: e.variant });
      expect(c.parameters.length + c.consts.length, e.id).toBe(e.parameters.length);
    }
  });

  it('idents e file-id', () => {
    expect(nextIdent(samplePage().objects, 'O')).toBe('O41');
    expect(nextIdent(samplePage().objects, 'J')).toBe('J2');
    expect(createPage().fileId).toMatch(/^[0-9a-f]{24}$/);
  });
});
