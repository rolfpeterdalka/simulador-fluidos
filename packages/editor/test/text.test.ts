import { commands, type ComponentObject, createComponent, createPage, findObject, nextIdent, type TextBoxObject } from '@sf/document';
import { describe, expect, it } from 'vitest';
import {
  canvasMeasure,
  componentFields,
  createTextBox,
  DEFAULT_TEXT_STYLE,
  designationTaken,
  displayedText,
  itemAt,
  PageEditor,
  PART_NUMBER_ATTR,
  parseMarkup,
  readText,
  resolveLinked,
  SUPPLIER_ATTR,
  type TextItem,
  textContent,
  textSize,
} from '../src/index.ts';

const FILTER = 'Pneu.Supply.AirFilter'; // 36 × 24

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

function place(ed: PageEditor, classId: string, x1: number, y1: number, designation?: string): string {
  const ident = nextIdent(ed.state.page.objects, 'O');
  const c = createComponent(classId, { ident, x1, y1 });
  if (designation) c.dki = { designation: { value: designation } };
  ed.apply('Inserir', (p) => commands.addObject(p, c));
  return ident;
}

const component = (ed: PageEditor, id: string) => findObject(ed.state.page.objects, id) as ComponentObject;
const textOf = (ed: PageEditor, id: string) => findObject(ed.state.page.objects, id) as TextBoxObject;
const texts = (ed: PageEditor) => ed.state.page.objects.filter((o): o is TextBoxObject => o.kind === 'text-box');

describe('marcação e caixa de texto', () => {
  it('separa índices e expoentes', () => {
    expect(parseMarkup('R_{1} = x^{2}')).toEqual([
      { text: 'R', shift: 0 },
      { text: '1', shift: -1 },
      { text: ' = x', shift: 0 },
      { text: '2', shift: 1 },
    ]);
    expect(parseMarkup('a_{b')).toEqual([{ text: 'a_{b', shift: 0 }]);
  });

  it('lê e grava o conteúdo com o estilo', () => {
    const style = { ...DEFAULT_TEXT_STYLE, height: 8, halign: 'center' as const, frame: true, color: '#FF102030' };
    const tb = createTextBox('O1', 0, 0, 'linha 1\nlinha 2', { style });
    expect(readText(tb)).toEqual({ text: 'linha 1\nlinha 2', style });
    expect(readText({ ...tb, content: textContent('', DEFAULT_TEXT_STYLE) })).toEqual({ text: '', style: DEFAULT_TEXT_STYLE });
  });

  it('mede com a fonte e encolhe índices', () => {
    const s = { ...DEFAULT_TEXT_STYLE, height: 10 };
    expect(textSize('ab', s).width).toBeCloseTo(0.6 * 2 * 10 + 2);
    expect(textSize('a_{b}', s).width).toBeCloseTo(0.6 * 10 + 0.6 * 10 * 0.7 + 2);
    expect(textSize('a\nb', s).height).toBeCloseTo(10 * 2.25 + 2);
    const fonts: string[] = [];
    const g = {
      font: '',
      measureText(t: string) {
        fonts.push(this.font);
        return { width: t.length * 50 };
      },
    };
    const m = canvasMeasure(g);
    expect(m('abc', 'Arial')).toBe(1.5);
    expect(m('abc', 'Arial')).toBe(1.5);
    expect(fonts).toEqual(['100px Arial']);
  });

  it('resolve textos ligados: literal, marcador e atributos', () => {
    const c = createComponent(FILTER, { ident: 'O1' });
    c.dki = { designation: { value: '-Z1' }, description: 'Filtro' };
    c.userData = [{ name: 'Local', value: 'Bancada' }];
    c.classificationType = 'F-100';
    expect(resolveLinked('"Id:"\nDesignation\nDescription\nType\nLocal\n%PageNumber\nNada', c, { markers: { PageNumber: '7' }, page: new Map(), project: new Map() })).toBe('Id:\n-Z1\nFiltro\nF-100\nBancada\n7\n');
    const tb = createTextBox('O2', 0, 0, 'Designation', { link: 'O1' });
    expect(displayedText(tb, [c, tb])).toBe('-Z1');
  });
});

describe('caixas de texto no editor', () => {
  it('a cena posiciona, acerta e gira a caixa', () => {
    const ed = editor();
    const tb = createTextBox('O1', 60, 30, 'Abc');
    ed.apply('Texto', (p) => commands.addObject(p, tb));
    const item = ed.state.scene.byIdent.get('O1') as TextItem;
    expect(item.kind).toBe('text');
    expect(item.bounds).toMatchObject({ x: 60, y: 30, h: 14 });
    expect(item.bounds.w).toBeCloseTo(0.6 * 3 * 12 + 2);
    expect(itemAt(ed.state.scene, { x: 70, y: 35 })?.ident).toBe('O1');
    ed.setSelection(['O1']);
    ed.rotateSelection(90);
    const r = ed.state.scene.byIdent.get('O1') as TextItem;
    expect(textOf(ed, 'O1').rotation).toBe(90);
    expect(r.bounds.w).toBeCloseTo(14);
    expect(r.bounds.h).toBeCloseTo(item.bounds.w);
    ed.rotateSelection(-90);
    expect((ed.state.scene.byIdent.get('O1') as TextItem).bounds).toEqual(item.bounds);
  });

  it('exibir a identificação cria um texto ligado que acompanha o componente', () => {
    const ed = editor();
    const id = place(ed, FILTER, 60, 60, '-Z1');
    ed.applyComponentProperties([id], { designationShown: true });
    const [t] = texts(ed);
    expect(t).toBeDefined();
    const tb = t as TextBoxObject;
    expect(tb.linkRefs).toBe(id);
    expect(component(ed, id).dki?.designation?.displayRef).toBe(tb.ident);
    expect((ed.state.scene.byIdent.get(tb.ident) as TextItem).text).toBe('-Z1');
    expect(tb.x1).toBe(60 + 36 + 6);
    expect(componentFields(ed.state.page, [component(ed, id)]).designationShown).toBe(true);

    ed.applyComponentProperties([id], { designation: '-Z9' });
    expect((ed.state.scene.byIdent.get(tb.ident) as TextItem).text).toBe('-Z9');

    ed.setSelection([id]);
    ed.moveSelection(12, 6);
    expect(textOf(ed, tb.ident)).toMatchObject({ x1: tb.x1 + 12, y1: tb.y1 + 6 });

    ed.paste(ed.copied(), 0, 60);
    const all = texts(ed);
    expect(all).toHaveLength(2);
    const copy = ed.state.page.objects.find((o): o is ComponentObject => o.kind === 'component' && o.ident !== id) as ComponentObject;
    const copied = all.find((x) => x.ident !== tb.ident) as TextBoxObject;
    expect(copied.linkRefs).toBe(copy.ident);
    expect(copy.dki?.designation?.displayRef).toBe(copied.ident);

    ed.setSelection([copy.ident]);
    ed.deleteSelection();
    expect(texts(ed).map((x) => x.ident)).toEqual([tb.ident]);

    ed.applyComponentProperties([id], { designationShown: false });
    expect(texts(ed)).toHaveLength(0);
    expect(component(ed, id).dki?.designation?.displayRef).toBeUndefined();
    ed.undo();
    expect(texts(ed)).toHaveLength(1);
  });

  it('prévia do arrasto leva os textos ligados', () => {
    const ed = editor();
    const id = place(ed, FILTER, 60, 60, '-Z1');
    ed.applyComponentProperties([id], { designationShown: true });
    ed.setSelection([id]);
    expect(ed.movePreview(6, 0).followers).toEqual(new Set([(texts(ed)[0] as TextBoxObject).ident]));
  });
});

describe('propriedades de componentes', () => {
  it('campos comuns, indeterminados e só de um componente', () => {
    const ed = editor();
    const a = place(ed, FILTER, 0, 0, '-Z1');
    const b = place(ed, FILTER, 60, 0, '-Z2');
    ed.applyComponentProperties([a, b], { description: 'Filtro', supplier: 'ACME', partsList: false });
    const both = componentFields(ed.state.page, [component(ed, a), component(ed, b)]);
    expect(both).toMatchObject({ count: 2, classId: FILTER, description: 'Filtro', supplier: 'ACME', partsList: false, partNumber: '' });
    expect(both.designation).toBeUndefined();
    expect(both.attributes).toBeUndefined();
    ed.applyComponentProperties([b], { description: 'Outro' });
    expect(componentFields(ed.state.page, [component(ed, a), component(ed, b)]).description).toBeUndefined();
    expect(componentFields(ed.state.page, [component(ed, a)])).toMatchObject({ designation: '-Z1', description: 'Filtro', attributes: [] });
  });

  it('atributos do usuário e dados de catálogo ficam separados', () => {
    const ed = editor();
    const a = place(ed, FILTER, 0, 0);
    ed.applyComponentProperties([a], { partNumber: '123', type: 'F-1', attributes: [{ name: 'Local', value: 'B1' }] });
    expect(component(ed, a).userData).toEqual([
      { name: PART_NUMBER_ATTR, value: '123' },
      { name: 'Local', value: 'B1' },
    ]);
    expect(component(ed, a).classificationType).toBe('F-1');
    ed.applyComponentProperties([a], { attributes: [{ name: 'Cor', value: 'azul' }, { name: ' ', value: 'x' }], supplier: 'ACME' });
    expect(component(ed, a).userData).toEqual([
      { name: PART_NUMBER_ATTR, value: '123' },
      { name: SUPPLIER_ATTR, value: 'ACME' },
      { name: 'Cor', value: 'azul' },
    ]);
    expect(componentFields(ed.state.page, [component(ed, a)]).attributes).toEqual([{ name: 'Cor', value: 'azul' }]);
  });

  it('identificação vazia vira automática; repetida é avisada', () => {
    const ed = editor();
    const a = place(ed, FILTER, 0, 0, '-Z1');
    const b = place(ed, FILTER, 60, 0, '?3');
    expect(designationTaken(ed.state.page, b, '-Z1')).toBe(true);
    expect(designationTaken(ed.state.page, a, '-Z1')).toBe(false);
    expect(designationTaken(ed.state.page, a, '?3')).toBe(false);
    ed.applyComponentProperties([a], { designation: '' });
    expect(component(ed, a).dki?.designation).toMatchObject({ value: '?4', auto: true });
  });
});
