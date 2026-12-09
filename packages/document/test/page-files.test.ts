import { describe, expect, it } from 'vitest';
import { isGzip } from '../src/format/bytes.ts';
import { loadDocument, loadPage, pageToXml, savePage } from '../src/format/files.ts';
import { environmentProperties, fluidProperties, simulationProperties } from '../src/model/properties.ts';
import type { CircuitPage } from '../src/model/types.ts';
import { component, samplePage } from './fixtures.ts';

function withoutWriterInfo(p: CircuitPage): CircuitPage {
  const { creator: _c, version: _v, ...rest } = p;
  return rest;
}

describe('página de circuito (19.2, 19.3)', () => {
  it('21.15.1: gravar e reler devolve o mesmo modelo, inclusive dados desconhecidos', () => {
    const original = samplePage();
    const { page, warnings } = loadPage(savePage(original));
    expect(warnings).toEqual([]);
    expect(withoutWriterInfo(page)).toStrictEqual(original);
    expect(page.creator).toBe('simulador-fluidos');
    // Segunda volta: bytes idênticos (gravação determinística).
    expect(savePage(page)).toEqual(savePage(loadPage(savePage(page)).page));
  });

  it('compactação GZIP é detectada pela assinatura (19.7 regra 6)', () => {
    const page = samplePage();
    const packed = savePage(page);
    const plain = savePage(page, { compress: false });
    expect(isGzip(packed)).toBe(true);
    expect(isGzip(plain)).toBe(false);
    expect(loadPage(plain).page).toStrictEqual(loadPage(packed).page);
    expect(new TextDecoder().decode(plain)).toMatch(/^<\?xml version="1.0" encoding="utf-8"\?>\n<!-- Coordenadas/);
  });

  it('21.15.2: classe desconhecida gera aviso e os dados são preservados', () => {
    const xml = pageToXml(samplePage()).replace('object-ref="Pneu.Supply.AirSupply"', 'object-ref="Pneu.Futuro.Desconhecido"');
    const { page, warnings } = loadPage(xml);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({ kind: 'unknown-class', objectIdent: 'O20' });
    const c = component(page, 'O20');
    expect(c.objectRef).toBe('Pneu.Futuro.Desconhecido');
    expect(c.consts.length).toBeGreaterThan(0);
    const again = loadPage(savePage(page)).page;
    expect(component(again, 'O20')).toStrictEqual(c);
  });

  it('unidade desconhecida gera aviso e preserva o texto (19.2)', () => {
    const xml = pageToXml(samplePage()).replace('unit="l/(min.bar)"', 'unit="furlong/fortnight"');
    const { page, warnings } = loadPage(xml);
    expect(warnings.map((w) => w.kind)).toEqual(['unknown-unit']);
    expect(page.failureConfigurations[0]?.components[0]?.consts[0]?.unit).toBe('furlong/fortnight');
  });

  it('propriedades padrão de 19.2 em SI', () => {
    const p = samplePage().properties;
    expect(simulationProperties(p)).toMatchObject({ autoStep: true, outputInterval: 0.001, slowMotionFactor: 1, idealLines: false });
    expect(environmentProperties(p).temperature).toBeCloseTo(293.15, 10);
    expect(environmentProperties(p).atmosphericPressure).toBeCloseTo(1e5, 6);
    const f = fluidProperties(p);
    expect(f.bulkModulus).toBeCloseTo(1.8e9, 0);
    expect(f.density40).toBe(865);
    expect(f.kinematicViscosity40).toBeCloseTo(22e-6, 15);
    expect(f.specificHeat).toBeCloseTo(2100, 9);
  });

  it('lê raiz da referência e corrige o calor específico (19.2)', () => {
    const xml = pageToXml(samplePage())
      .replace(/<sfd-circuit creator="[^"]*" version="[^"]*"/, '<abc8 creator="Outro" version="9.0.0.1"')
      .replace(' format="1"', ' format="x"')
      .replace('</sfd-circuit>', '</abc8>')
      .replace('ident="spec_heat" value="2.1"', 'ident="spec_heat" value="2100000"');
    const d = loadDocument(xml);
    expect(d.kind).toBe('page');
    if (d.kind !== 'page') return;
    expect(d.page.origin).toBe('reference');
    expect(d.page.creator).toBe('Outro');
    expect(d.page.rootExtra).toContainEqual(['format', 'x']);
    expect(fluidProperties(d.page.properties).specificHeat).toBeCloseTo(2100, 9);
  });
});
