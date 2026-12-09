import { createPage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { columnValue, dxfObjects, dxfSelected, dxfShapes, filterRows, functionDiagramObjects, functionLayout, newFunctionDiagram, orderedPoints, parseDxf, newTable, PageEditor, parseLogic, readReport, readTable, REPORT_KEY, REPORT_TEMPLATES, reportBlockObjects, reportColumnTexts, reportObjects, reportTable, TABLE_KEY, tableObjects } from '../src/index.ts';

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

describe('tabelas (6.7)', () => {
  it('células, mesclagem e bordas viram um grupo que se refaz no lugar', () => {
    const ed = editor();
    const m = newTable(2, 3);
    (m.cells[0] as { text: string }[])[0] = { text: 'Título' };
    (m.cells[1] as { text: string }[])[2] = { text: '%PageNumber' };
    m.merges.push({ r: 0, c: 0, rs: 1, cs: 3 });
    let n = 0;
    const objs = tableObjects(m, { x: 0, y: 0 }, () => `T${n++}`);
    // 1 retângulo mesclado + 3 da segunda linha, 2 textos (um ligado).
    expect(objs.filter((o) => o.kind === 'component')).toHaveLength(4);
    expect(objs.filter((o) => o.kind === 'text-box').map((o) => o.kind === 'text-box' && !!o.isLink)).toEqual([false, true]);
    const g = ed.setBlock(TABLE_KEY, m, (id, measure) => tableObjects(m, { x: 0, y: 0 }, id, measure), { at: { x: 120, y: 60 }, label: 'Tabela' }) as string;
    const item = ed.itemOf(g);
    expect(item?.kind === 'group' && [item.object.x1, item.object.y1]).toEqual([120, 60]);
    expect(item?.kind === 'group' && readTable(item.object)?.merges).toEqual(m.merges);
    const m2 = { ...m, borders: 'none' as const };
    ed.setBlock(TABLE_KEY, m2, (id, measure) => tableObjects(m2, { x: 0, y: 0 }, id, measure), { ident: g, label: 'Tabela' });
    const again = ed.itemOf(g);
    expect(again?.kind === 'group' && again.object.children.length).toBe(2);
    expect(again?.kind === 'group' && again.object.x1).toBe(120);
  });
});

describe('relatórios (6.8)', () => {
  it('expressão dos critérios, com erro de digitação', () => {
    const fn = parseLogic('1 AND (2 OR 3)', 3);
    expect(typeof fn).toBe('function');
    if (typeof fn === 'function') {
      expect(fn([true, false, true])).toBe(true);
      expect(fn([true, false, false])).toBe(false);
    }
    expect(parseLogic('1 E (2 OU 1', 2)).toBe('Falta fechar parêntese.');
    expect(parseLogic('1 E', 2)).toBe('Expressão incompleta.');
    expect(parseLogic('4', 2)).toBe('Não há o critério 4.');
  });

  it('filtros, colunas, agrupamento e ordenação natural', () => {
    const rows = [
      { Designation: 'K11', Title: 'Relé', Count: '1' },
      { Designation: 'K2', Title: 'Relé', Count: '1' },
      { Designation: 'S1', Title: 'Botão', Count: '1' },
      { Designation: '', Title: 'Lâmpada', Count: '1' },
    ];
    expect(filterRows(rows, [{ prop: 'Designation', op1: '!{}', v1: '', method: 'text' }], 'all')).toHaveLength(3);
    expect(filterRows(rows, [{ prop: 'Designation', op1: '[*]', v1: 'k', method: 'text' }, { prop: 'Title', op1: '=', v1: 'botão', method: 'text' }], 'any')).toHaveLength(3);
    expect(columnValue('Designation " – " Title Missing', rows[0] as Record<string, string>)).toBe('K11 – Relé');
    const acc = REPORT_TEMPLATES.find((t) => t.name === 'Lista de peças acumulada');
    expect(acc && reportTable(acc, rows)).toEqual([
      ['1', 'Botão', 'S1'],
      ['1', 'Lâmpada', ''],
      ['2', 'Relé', 'K2, K11'],
    ]);
  });

  it('relatório na página: componentes do projeto e o texto de cada coluna', () => {
    const ed = editor();
    const k = ed.insert('ET.Relay.Relay', { x: 60, y: 60 }) as string;
    ed.applyComponentProperties([k], { designation: 'K1' });
    const sources = [{ fileId: 'f', page: ed.state.page, scene: ed.state.scene }];
    const model = REPORT_TEMPLATES[0] as (typeof REPORT_TEMPLATES)[number];
    const data = reportObjects('components', sources);
    expect(data.map((r) => r.Designation)).toEqual(['K1']);
    const texts = reportColumnTexts(model, reportTable(model, data));
    expect(texts[0]).toBe('Identificação\nK1');
    const g = ed.setBlock(REPORT_KEY, model, (id, measure, group) => reportBlockObjects(model, group, id, measure), { at: { x: 300, y: 300 }, label: 'Relatório' }) as string;
    ed.setTargets(new Map([[`${g}#relatorio:0`, texts[0] as string]]));
    const shown = [...ed.state.scene.items].find((i) => i.kind === 'group' && i.ident === g);
    expect(shown?.kind === 'group' && shown.children.some((c) => c.kind === 'text' && c.text === 'Identificação\nK1')).toBe(true);
    const item = ed.itemOf(g);
    expect(item?.kind === 'group' && readReport(item.object)?.name).toBe(model.name);
  });
});

describe('diagrama funcional (6.9)', () => {
  it('grade, textos e curva por linha; vértices em ordem de passo', () => {
    const d = newFunctionDiagram();
    (d.rows[0] as { points: { step: number; level: number }[] }).points = [
      { step: 0, level: 0 },
      { step: 1, level: 1 },
      { step: 3, level: 1 },
      { step: 4, level: 0 },
    ];
    let n = 0;
    const objs = functionDiagramObjects(d, () => `F${n++}`);
    const curves = objs.filter((o) => o.kind === 'component' && o.graphic && JSON.stringify(o.graphic).includes('polyline'));
    expect(curves).toHaveLength(1);
    expect(objs.filter((o) => o.kind === 'text-box').length).toBeGreaterThan(d.steps);
    expect(orderedPoints([{ step: 2, level: 0 }, { step: 1, level: 1 }, { step: 2, level: 1 }])).toEqual([
      { step: 1, level: 1 },
      { step: 2, level: 0 },
      { step: 2, level: 1 },
    ]);
    const L = functionLayout(d);
    expect(L.levelY(0, 1)).toBeLessThan(L.levelY(0, 0));
  });
});

describe('importar DXF (6.11)', () => {
  const dxf = (body: string) => ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'LAYER', '2', 'OFF', '62', '-1', '70', '0', '0', 'ENDSEC', '0', 'SECTION', '2', 'BLOCKS', '0', 'BLOCK', '2', 'B1', '0', 'LINE', '8', '0', '10', '0', '20', '0', '11', '10', '21', '0', '0', 'ENDBLK', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', body, '0', 'ENDSEC', '0', 'EOF'].join('\n');
  const body = [
    ['0', 'LINE', '8', '0', '10', '0', '20', '0', '11', '100', '21', '50'],
    ['0', 'CIRCLE', '8', 'OFF', '10', '50', '20', '25', '40', '5'],
    ['0', 'ARC', '8', '0', '67', '1', '10', '0', '20', '0', '40', '10', '50', '0', '51', '90'],
    ['0', 'LWPOLYLINE', '8', '0', '90', '3', '70', '1', '10', '0', '20', '0', '10', '10', '20', '0', '10', '10', '20', '10'],
    ['0', 'TEXT', '8', '0', '10', '5', '20', '40', '40', '3.5', '1', 'Bomba'],
    ['0', 'MTEXT', '8', '0', '10', '5', '20', '30', '40', '2.5', '1', String.raw`{\fArial;Linha 1\PLinha 2}`],
    ['0', 'INSERT', '8', '0', '2', 'B1', '10', '200', '20', '0', '41', '2', '50', '90'],
  ]
    .flat()
    .join('\n');

  it('entidades, camadas ocultas, espaço do papel e blocos', () => {
    const d = parseDxf(dxf(body));
    expect(d.unit).toBe(1);
    expect(d.items.map((i) => i.entity.kind)).toEqual(['line', 'circle', 'arc', 'poly', 'text', 'text', 'line']);
    expect(d.items[1]?.hidden).toBe(true);
    expect(d.items[2]?.paper).toBe(true);
    expect(d.items[5]?.entity.kind === 'text' && d.items[5].entity.text).toBe('Linha 1\nLinha 2');
    // INSERT: linha de 10 do bloco, escala 2 e 90°: de (200, 0) a (200, 20).
    const ins = d.items[6]?.entity;
    expect(ins?.kind === 'line' && [ins.a, { x: Math.round(ins.b.x), y: Math.round(ins.b.y) }]).toEqual([{ x: 200, y: 0 }, { x: 200, y: 20 }]);
    const only = dxfSelected(d, { model: true, paper: false, hidden: false, scale: 1 });
    expect(only).toHaveLength(5);
  });

  it('objetos da página: y para baixo, escala em mm e ajuste ao papel', () => {
    const d = parseDxf(dxf(['0', 'LINE', '8', '0', '10', '0', '20', '0', '11', '100', '21', '50'].join('\n')));
    let n = 0;
    const [line] = dxfShapes(d, { model: true, paper: false, hidden: false, scale: 1 });
    expect(line && 'shape' in line && line.shape).toMatchObject({ kind: 'line', x1: 0, y1: 200, x2: 400, y2: 0 });
    const fit = dxfShapes(d, { model: true, paper: false, hidden: false, scale: 1, fit: { w: 210, h: 297 } });
    expect(fit[0] && 'shape' in fit[0] && fit[0].shape.kind === 'line' && fit[0].shape.x2).toBeCloseTo(760);
    expect(dxfObjects(d, { model: true, paper: false, hidden: false, scale: 1 }, () => `D${n++}`)).toHaveLength(1);
  });
});
