import { applyGroupChanges, findGroup, getProperty, groupValues, propertyGroup, type XmlElement } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { applyFluid, changeUnit, fieldError, fromDraft, GROUP_FIELDS, groupChanges, groupStates, invalidGroups, matchFluid, toDraft } from '../src/settings/group-fields.ts';
import { defaultSettings, grafcetPalette, mergeSettings, potentialColor, resetSettingsPage, SettingsController, type Settings } from '../src/settings/settings.ts';

const field = (group: keyof typeof GROUP_FIELDS, ident: string) => {
  const f = GROUP_FIELDS[group].find((x) => x.ident === ident);
  if (!f) throw new Error(ident);
  return f;
};

describe('opções (4.8)', () => {
  it('o gravado entra sobre os padrões só com chaves conhecidas e do mesmo tipo', () => {
    const d = defaultSettings();
    const merged = mergeSettings(d, { save: { compress: false, extra: 1 }, general: { projectUndo: 'sim' }, warnings: { off: ['overlapping-objects', 3] }, unknown: {} }) as Settings;
    expect(merged.save.compress).toBe(false);
    expect(merged.save).not.toHaveProperty('extra');
    expect(merged.general.projectUndo).toBe(false);
    expect(merged.warnings.off).toEqual([]);
    expect(merged).not.toHaveProperty('unknown');
    expect(merged.groups['simulation-properties']['ideal-lines']).toEqual({ value: 'true' });
  });

  it('Redefinir volta ao padrão só a página escolhida', () => {
    const d = defaultSettings();
    const changed: Settings = { ...d, save: { ...d.save, compress: false }, general: { ...d.general, projectUndo: true }, fluid: 'vg68' };
    const reset = resetSettingsPage(resetSettingsPage(changed, 'save'), 'physical-fluid-properties');
    expect(reset.save.compress).toBe(true);
    expect(reset.general.projectUndo).toBe(true);
    expect(reset.fluid).toBe(d.fluid);
  });

  it('o controlador lê e grava pelo backend', () => {
    const saved: Settings[] = [];
    const c = new SettingsController({ load: () => ({ connections: { sameTypesOnly: false } }), save: (s) => saved.push(s) });
    expect(c.value.connections.sameTypesOnly).toBe(false);
    c.reset('connections');
    expect(c.value.connections.sameTypesOnly).toBe(true);
    expect(saved).toHaveLength(1);
    expect(getProperty(c.group('simulation-properties'), 'ideal-lines')?.value).toBe('true');
  });

  it('cores com nome do GRAFCET e linhas elétricas pelo potencial', () => {
    expect(Object.values(grafcetPalette({ ...defaultSettings().grafcetColors, stepActive: '#123456' }))).toContain('#123456');
    const p = { low: '#000000', high: '#ff0000', reference: 24 };
    expect(potentialColor(p, 0)).toBe('#000000');
    expect(potentialColor(p, -48)).toBe('#ff0000');
    expect(potentialColor(p, 12)).toBe('#800000');
  });
});

describe('campos dos grupos herdáveis (4.8, 6.1)', () => {
  it('rascunho com vírgula; gravação com ponto e, nos atributos, na unidade de 19.2', () => {
    const draft = toDraft('simulation-properties', groupValues('simulation-properties', undefined));
    expect(draft['output-interval']).toEqual({ value: '0,001', unit: 's' });
    expect(changeUnit(field('simulation-properties', 'output-interval'), draft['output-interval'] ?? { value: '' }, 'ms')).toEqual({ value: '1', unit: 'ms' });
    const stored = fromDraft('simulation-properties', { ...draft, 'output-interval': { value: '2,5', unit: 'ms' } });
    expect(stored['output-interval']).toEqual({ value: '0.0025' });
    expect(propertyGroup('simulation-properties', stored).attrs).toContainEqual(['output-interval', '0.0025']);
    // Gravada como <parameter>, a unidade escolhida fica.
    const env = fromDraft('physical-env-properties', { env_temp: { value: '300,5', unit: 'K' }, atmos_press: { value: '1,013', unit: 'bar' } });
    expect(env.env_temp).toEqual({ value: '300.5', unit: 'K' });
  });

  it('faixas e erros', () => {
    const temp = field('physical-env-properties', 'env_temp');
    expect(fieldError(temp, { value: '20', unit: '°C' })).toBeUndefined();
    expect(fieldError(temp, { value: '300', unit: 'K' })).toBeUndefined();
    expect(fieldError(temp, { value: '150', unit: '°C' })).toBe('Fora da faixa (-40 a 100 °C).');
    expect(fieldError(temp, { value: 'abc', unit: '°C' })).toBe('Digite um número.');
    const slow = field('simulation-properties', 'slow-motion-factor');
    expect(fieldError(slow, { value: '0' })).toMatch(/^Fora da faixa/);
    expect(fieldError(slow, { value: '0,5' })).toBeUndefined();
  });

  it('óleos prontos', () => {
    const draft = toDraft('physical-fluid-properties', groupValues('physical-fluid-properties', undefined));
    expect(matchFluid(draft)).toBe('vg22');
    const vg46 = applyFluid(draft, 'vg46');
    expect(matchFluid(vg46)).toBe('vg46');
    expect(matchFluid({ ...vg46, density40: { value: '900', unit: 'kg/m3' } })).toBeUndefined();
  });

  it('herdar ou valores próprios; só os grupos mexidos são regravados', () => {
    const own = [propertyGroup('grafcet-properties', { 'grafcet-mode': { value: '2' } }, false)];
    const above = { attrs: [], groups: [propertyGroup('simulation-properties', { 'slow-motion-factor': { value: '5' } }, false)] };
    const st = groupStates(own, above);
    expect(st['grafcet-properties']).toMatchObject({ inherit: false, changed: false });
    expect(st['grafcet-properties'].draft['grafcet-mode']?.value).toBe('2');
    // Sem grupo próprio: herda e começa dos valores herdados.
    expect(st['simulation-properties'].inherit).toBe(true);
    expect(st['simulation-properties'].draft['slow-motion-factor']?.value).toBe('5');
    expect(groupChanges(st)).toEqual({});

    const sim = st['simulation-properties'];
    const wrong = { ...st, 'grafcet-properties': { ...st['grafcet-properties'], inherit: true, changed: true }, 'simulation-properties': { ...sim, inherit: false, changed: true, draft: { ...sim.draft, 'slow-motion-factor': { value: '0' } } } };
    expect(invalidGroups(wrong)).toEqual(['simulation-properties']);
    const ok = { ...wrong, 'simulation-properties': { ...wrong['simulation-properties'], draft: { ...sim.draft, 'slow-motion-factor': { value: '2,5' } } } };
    const changes = groupChanges(ok);
    expect(changes['grafcet-properties']).toBeNull();
    expect(changes['simulation-properties']?.['slow-motion-factor']).toEqual({ value: '2.5' });

    const groups = [...own];
    applyGroupChanges(groups, changes);
    const props = { attrs: [], groups };
    expect(findGroup(props, 'grafcet-properties')?.attrs).toContainEqual(['inherit', 'true']);
    expect(getProperty(findGroup(props, 'grafcet-properties'), 'grafcet-mode')?.value).toBe('2');
    expect(getProperty(findGroup(props, 'simulation-properties'), 'slow-motion-factor')?.value).toBe('2.5');
    // Herdar sem grupo gravado não cria grupo.
    const none: XmlElement[] = [];
    applyGroupChanges(none, { 'physical-fluid-properties': null });
    expect(none).toEqual([]);
  });
});
