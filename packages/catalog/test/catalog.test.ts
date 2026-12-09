import { describe, expect, it } from 'vitest';
import {
  BASIC_TYPES,
  allEntries,
  catalogIdFor,
  catalogInfo,
  defaultParameters,
  fileIdOf,
  fluidContextOf,
  getClass,
  getEnumeration,
  getParameter,
  getVariants,
  modelClassOf,
} from '../src/index.ts';

describe('catálogo gerado do Anexo A', () => {
  it('tem as 768 entradas e os oito grupos de 20.1', () => {
    const info = catalogInfo();
    expect(info.entries).toBe(768);
    expect(info.sourceVersion).toBe('1.0');
    const groups = new Map<string, number>();
    for (const c of allEntries()) groups.set(c.group, (groups.get(c.group) ?? 0) + 1);
    expect(Object.fromEntries(groups)).toEqual({
      Animations: 3,
      Automotive: 29,
      Hyd: 171,
      Pneu: 152,
      Mech: 7,
      ET: 330,
      Digital: 70,
      Grafcet: 6,
    });
  });

  it('nenhuma entrada tem linha não reconhecida', () => {
    const withNotes = allEntries().filter((c) => c.notes.length > 0);
    expect(withNotes.map((c) => c.id)).toEqual([]);
  });

  it('fonte de ar: parâmetros, padrões e SI', () => {
    const c = getClass('Pneu.Supply.AirSupply');
    expect(c?.connectors).toEqual([{ ident: 'A', label: '1' }]);
    expect(c?.domains).toEqual(['pneumatic']);
    const p = getParameter('Pneu.Supply.AirSupply', 'pNom');
    expect(p).toMatchObject({ unit: 'MPa', modelUnit: 'bar', default: '0.6', min: '-0.1', max: '2' });
    expect(p?.slider && p.simParam && p.externalInput).toBe(true);
    expect(p?.varName).toBe('p0');
    expect(p?.si?.default).toBeCloseTo(600_000, 6);
    const q = getParameter('Pneu.Supply.AirSupply', 'qNom');
    expect(q?.si?.quantity).toBe('massFlow');
    expect(q?.si?.default).toBeCloseTo(1000 / 46405, 12);
  });

  it('saídas, modelos de falha, parâmetros de falha e sons', () => {
    const cyl = getVariants('Pneu.Actuator.CYL_CONF').find((c) => c.failureModes.length > 0) ??
      allEntries().find((c) => c.failureParameters.some((f) => f.ident === 'GLeak_err'));
    expect(cyl).toBeDefined();
    const withX = allEntries().find((c) => c.outputs.some((o) => o.ident === 'x' && o.diagram === 0 && o.unit === 'mm'));
    expect(withX).toBeDefined();
    const leak = allEntries()
      .flatMap((c) => c.failureParameters)
      .find((f) => f.ident === 'GLeak_err');
    expect(leak).toMatchObject({ unit: 'l/(min.bar)', default: '0.035', min: '0', max: '1000' });
    const sound = allEntries().flatMap((c) => c.sounds).find((s) => s.trigger === 'x');
    expect(sound?.files).toEqual(['cylinder.wav']);
  });

  it('tipos de parâmetro são básicos ou enumerações conhecidas', () => {
    for (const c of allEntries()) {
      for (const p of c.parameters) {
        if (!BASIC_TYPES.has(p.type)) expect(getEnumeration(p.type), `${c.id}.${p.ident}`).toBeDefined();
      }
    }
  });

  it('ids mascarados são reconhecidos pelas partes visíveis', () => {
    const maskedIds = allEntries().filter((c) => c.maskedId).map((c) => c.id);
    expect(maskedIds.length).toBeGreaterThan(0);
    const sample = maskedIds[0] ?? '';
    const full = sample.replace('…', 'XYZ');
    expect(catalogIdFor(full)).toBe(sample);
    expect(getClass(full)?.id).toBe(sample);
    expect(getClass('Nao.Existe')).toBeUndefined();
  });

  it('toda entrada mascarada tem nome próprio único, sem "…", que volta à mesma entrada', () => {
    const entries = allEntries().filter((c) => c.id.includes('…'));
    expect(entries.every((c) => c.maskedId)).toBe(true);
    const names = entries.map(fileIdOf);
    expect(new Set(names).size).toBe(entries.length);
    for (const [i, c] of entries.entries()) {
      const own = names[i] ?? '';
      expect(own.includes('…'), own).toBe(false);
      expect(getVariants(own)).toEqual([c]);
      expect(catalogIdFor(own)).toBe(c.id);
    }
    expect(fileIdOf(getClass('Pneu.Supply.AirSupply')!)).toBe('Pneu.Supply.AirSupply');
  });

  it('o nome próprio volta à classe do núcleo, com a variante (D129)', () => {
    expect(modelClassOf('Pneu.ValveGroup.StepModuleB_01')).toEqual({ classId: 'Pneu.ValveGroup.…B_01', variant: 0 });
    expect(modelClassOf('Pneu.ValveGroup.ControlBlock_SafetyB')).toEqual({ classId: 'Pneu.ValveGroup.ControlBlock_…', variant: 1 });
    expect(modelClassOf('Pneu.Supply.AirSupply')).toEqual({ classId: 'Pneu.Supply.AirSupply', variant: 0 });
    expect(modelClassOf('Sem.Classe')).toEqual({ classId: 'Sem.Classe', variant: 0 });
  });

  it('padrões e contexto de fluido', () => {
    expect(defaultParameters('Pneu.Supply.AirSupply').get('vol')).toBe('0.1');
    expect(fluidContextOf(['pneumatic'])).toBe('pneumatic');
    expect(fluidContextOf(['hydraulic', 'electric'])).toBe('hydraulic');
    expect(fluidContextOf(['electric'])).toBe('none');
  });
});
