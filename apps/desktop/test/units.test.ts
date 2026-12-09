import { createComponent } from '@sf/document';
import { DEFAULT_QUANTITIES, formatQuantity, parameterFields, QUANTITY_DEF, unitFor } from '@sf/editor';
import { describe, expect, it } from 'vitest';
import { defaultSettings, mergeSettings, type Settings } from '../src/settings/settings.ts';
import { cleanUnits, DEFAULT_UNITS, matchSystem, quantitiesWithUnits, systemUnits, unitsFromQuantities } from '../src/settings/units.ts';

const flow = QUANTITY_DEF.get('flow')!;
const pressure = QUANTITY_DEF.get('pressure')!;

describe('unidades de exibição (4.9)', () => {
  it('conjuntos prontos e a volta ao Anexo A', () => {
    const si = systemUnits('si');
    expect([si.pressure, si.massFlow, si.volumeFlow, si.temperature]).toEqual(['Pa', 'kg/s', 'm3/s', 'K']);
    expect(matchSystem(si)).toBe('si');
    expect(matchSystem(systemUnits('imperial'))).toBe('imperial');
    expect(matchSystem(DEFAULT_UNITS)).toBe('annex');
    expect(matchSystem({ ...DEFAULT_UNITS, pressure: 'psi' })).toBeUndefined();
  });

  it('só guarda unidades da grandeza certa', () => {
    expect(cleanUnits({ pressure: 'psi', force: 'bar', length: 'in', nada: 'x' })).toEqual({ ...DEFAULT_UNITS, pressure: 'psi', length: 'in' });
  });

  it('as gravadas sobrevivem à leitura das opções', () => {
    const saved = { internal: { units: { pressure: 'kPa', velocity: 'mm/s' } } };
    const s = mergeSettings(defaultSettings(), saved) as Settings;
    expect(s.internal.units).toEqual({ ...DEFAULT_UNITS, pressure: 'kPa', velocity: 'mm/s' });
  });

  it('os campos dos diálogos aparecem na unidade escolhida; vazia, na do Anexo A', () => {
    const c = createComponent('Hyd.Actuator.PressureIntensifier01', { ident: 'O1', x1: 0, y1: 0 });
    const annex = parameterFields([c]).find((f) => f.ident === 'p_max_lo');
    expect([annex?.unit, annex?.value]).toEqual(['bar', '125']);
    const psi = parameterFields([c], { pressure: 'psi' }).find((f) => f.ident === 'p_max_lo');
    expect(psi?.unit).toBe('psi');
    expect(Number(psi?.value?.replace(',', '.'))).toBeCloseTo(1812.97, 1);
    expect(psi?.modelUnit).toBe('bar');
  });

  it('valores e instrumentos: a pressão segue a escolha; a vazão, a de cada fluido', () => {
    const q = quantitiesWithUnits(DEFAULT_QUANTITIES, { ...DEFAULT_UNITS, pressure: 'psi', massFlow: 'scfm' });
    expect(q.pressure.unit).toBe('psi');
    expect(formatQuantity(1e5, pressure, q.pressure)).toBe('14,50 psi');
    expect(unitFor(q.flow, flow, 'pneumatic')).toBe('scfm');
    expect(unitFor(q.flow, flow, 'hydraulic')).toBe('l/min');
    // 100 l/min de ar na condição normal (3.2) = 3,53 scfm.
    expect(formatQuantity(100 / 46405, flow, q.flow, 'pneumatic')).toBe('3,5 scfm');
    expect(formatQuantity(1e-3 / 60, flow, q.flow, 'hydraulic')).toBe('1,0 l/min');
  });

  it('unidade que não vale no fluido dá lugar à primeira que vale', () => {
    const s = { ...DEFAULT_QUANTITIES.flow, unit: 'l/s' };
    expect(unitFor(s, flow, 'hydraulic')).toBe('l/s');
    expect(unitFor(s, flow, 'pneumatic')).toBe('l/min');
    expect(formatQuantity(1 / 46405, flow, s, 'pneumatic')).toBe('1,0 l/min');
  });

  it('trocar a unidade em 8.7 muda a escolha de 4.9; a vazão vale para os dois fluidos', () => {
    const units = { ...DEFAULT_UNITS, massFlow: 'scfm', volumeFlow: 'gpm' };
    const before = quantitiesWithUnits(DEFAULT_QUANTITIES, units);
    const after = { ...before, pressure: { ...before.pressure, unit: 'kPa' }, flow: { ...before.flow, unit: 'm3/h' } };
    const r = unitsFromQuantities(units, before, after);
    expect([r.units.pressure, r.units.massFlow, r.units.volumeFlow]).toEqual(['kPa', '', '']);
    expect(r.quantities.flow.byContext).toEqual({ pneumatic: '', hydraulic: '' });
    expect(unitFor(r.quantities.flow, flow, 'pneumatic')).toBe('m3/h');
  });
});
