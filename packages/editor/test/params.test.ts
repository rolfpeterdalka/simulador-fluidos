import { commands, type ComponentObject, createComponent, createPage, findObject } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { convertShown, formatValue, humanize, linkedParameters, PageEditor, type ParamField, parameterFields, parseField, parseNumber } from '../src/index.ts';

const SUPPLY = 'Pneu.Supply.AirSupply'; // pNom: tela MPa, modelo bar, 0,6 (−0,1 a 2)
const RESISTOR = 'ET.Basic.Resistor'; // R: Ohm, 100 (1e-3 a 1e8); showArrow: Boolean

function setup(classId: string, n = 1): { ed: PageEditor; ids: string[] } {
  const ed = new PageEditor(createPage());
  const ids = Array.from({ length: n }, (_, i) => `O${i + 1}`);
  ed.apply('Inserir', (p) => ids.forEach((ident, i) => commands.addObject(p, createComponent(classId, { ident, x1: 60 * i, y1: 0 }))));
  return { ed, ids };
}

const objects = (ed: PageEditor, ids: string[]) => ids.map((id) => findObject(ed.state.page.objects, id) as ComponentObject);
const field = (fields: ParamField[], ident: string) => fields.find((f) => f.ident === ident) as ParamField;

describe('números', () => {
  it('formata e lê com vírgula', () => {
    expect(formatValue(0.6)).toBe('0,6');
    expect(formatValue(1 / 3)).toBe('0,333333');
    expect(formatValue(1e8)).toBe('100000000');
    expect(parseNumber(' 1,5 ')).toBe(1.5);
    expect(parseNumber('2e-3')).toBe(0.002);
    expect(parseNumber('1,2,3')).toBeUndefined();
    expect(parseNumber('')).toBeUndefined();
    expect(humanize('TorquePassive')).toBe('Torque passive');
  });
});

describe('campos de parâmetros', () => {
  it('mostra o padrão na unidade de tela e a faixa do Anexo A', () => {
    const { ed, ids } = setup(SUPPLY);
    const p = field(parameterFields(objects(ed, ids)), 'pNom');
    expect(p).toMatchObject({ kind: 'real', unit: 'MPa', value: '0,6', min: -0.1, max: 2, modelUnit: 'bar', quantity: 'pressure' });
    expect(p.units).toContain('bar');
  });

  it('respeita a unidade de exibição escolhida (4.9)', () => {
    const { ed, ids } = setup(SUPPLY);
    const p = field(parameterFields(objects(ed, ids), { pressure: 'bar' }), 'pNom');
    expect(p).toMatchObject({ unit: 'bar', value: '6', min: -1, max: 20 });
    expect(convertShown(p, '6', 'MPa')).toBe('0,6');
  });

  it('valida, converte para a unidade do modelo e grava', () => {
    const { ed, ids } = setup(SUPPLY);
    const p = field(parameterFields(objects(ed, ids)), 'pNom');
    expect(parseField(p, 'abc')).toEqual({ ok: false, error: 'Digite um número' });
    expect(parseField(p, '3')).toEqual({ ok: false, error: 'Máximo 2 MPa' });
    expect(parseField(p, '-0,2')).toEqual({ ok: false, error: 'Mínimo -0,1 MPa' });
    expect(parseField(p, '30', 'bar')).toEqual({ ok: false, error: 'Máximo 20 bar' });
    const parsed = parseField(p, '7', 'bar');
    expect(parsed).toEqual({ ok: true, value: '7', unit: 'bar' });
    if (parsed.ok) ed.applyComponentProperties(ids, { params: new Map([['pNom', parsed]]) });
    expect((objects(ed, ids)[0] as ComponentObject).consts).toContainEqual({ ident: 'pNom', value: '7', unit: 'bar' });
    expect(field(parameterFields(objects(ed, ids)), 'pNom').value).toBe('0,7');
  });

  it('booleanos e valores diferentes entre componentes', () => {
    const { ed, ids } = setup(RESISTOR, 2);
    const fields = parameterFields(objects(ed, ids));
    expect(field(fields, 'showArrow')).toMatchObject({ kind: 'boolean', value: 'false' });
    expect(field(fields, 'R')).toMatchObject({ value: '100', unit: 'Ohm' });
    const parsed = parseField(field(fields, 'R'), '220');
    if (parsed.ok) ed.applyComponentProperties([ids[0] as string], { params: new Map([['R', parsed]]) });
    expect(field(parameterFields(objects(ed, ids)), 'R').value).toBeUndefined();
    expect(field(parameterFields(objects(ed, ids.slice(0, 1))), 'R').value).toBe('220');
  });

  it('áreas do cilindro seguem os diâmetros (14.10)', () => {
    const r = linkedParameters('d_piston', { d_piston: 0.02, d_rod: 0.008 });
    expect(r.A_piston).toBeCloseTo(Math.PI * 1e-4);
    expect(r.A_ring).toBeCloseTo(Math.PI * 1e-4 - Math.PI * 1.6e-5);
    const d = linkedParameters('A_piston', { d_piston: 0.02, d_rod: 0.008, A_piston: Math.PI * 4e-4 });
    expect(d.d_piston).toBeCloseTo(0.04);
    expect(linkedParameters('A_ring', { d_piston: 0.02, d_rod: 0.008, A_ring: Math.PI * 1e-4 * 0.84 }).d_rod).toBeCloseTo(0.008);
  });
});
