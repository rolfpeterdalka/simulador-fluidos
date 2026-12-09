import { translate } from '@sf/circuit';
import { type ConnectObject, createPage, type GroupObject, loadDocument, savePage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { CONTACT_KEY, DEFAULT_TEXT_STYLE, checkDrawing, contactDecorations, contactImages, contactImageText, currentPaths, freeInterruptions, mechanicalContacts, PageEditor, referenceEntries, referenceTargets, shownPartners } from '../src/index.ts';

const lines = (ed: PageEditor) => ed.state.page.objects.filter((o): o is ConnectObject => o.kind === 'connect').map((c) => [c.con1, c.con2].sort().join('-')).sort();

function editor(): PageEditor {
  const ed = new PageEditor(createPage());
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

describe('CAD elétrico: bornes e interrupções (6.4, 6.6)', () => {
  it('borne numa linha vertical corta a linha; numa horizontal fica girado; fora de linha, nada', () => {
    const ed = editor();
    ed.addWire({ kind: 'free', at: { x: 120, y: 60 } }, { kind: 'free', at: { x: 120, y: 240 } }, [
      { x: 120, y: 60 },
      { x: 120, y: 240 },
    ]);
    const t = ed.insertTerminal({ x: 120, y: 150 }, { strip: 'X2', position: '4' });
    expect(t).toBeDefined();
    expect(lines(ed)).toEqual([`J1.1-${t}.1`, `J2.1-${t}.2`]);
    const item = ed.itemOf(t as string);
    expect(item?.kind === 'component' && item.object.parameters.find((p) => p.ident === 'strip')?.value).toBe('X2');
    // Identificação à mostra.
    expect(item?.kind === 'component' && item.object.dki?.designation?.displayRef).toBeTruthy();

    ed.addWire({ kind: 'free', at: { x: 300, y: 60 } }, { kind: 'free', at: { x: 480, y: 60 } }, [
      { x: 300, y: 60 },
      { x: 480, y: 60 },
    ]);
    const h = ed.insertTerminal({ x: 390, y: 61 }) as string;
    const placed = ed.itemOf(h);
    expect(placed?.kind === 'component' && placed.object.rotation).toBe(90);
    expect(placed?.kind === 'component' && placed.connectors.map((c) => c.at)).toEqual(
      expect.arrayContaining([
        { x: 378, y: 60 },
        { x: 402, y: 60 },
      ]),
    );
    expect(ed.insertTerminal({ x: 600, y: 600 })).toBeUndefined();
    // Um desfazer devolve a linha inteira.
    ed.undo();
    expect(lines(ed).filter((l) => l.includes(h))).toEqual([]);
  });

  it('interrupção na ponta livre liga à linha e aponta para onde ela seguia', () => {
    const ed = editor();
    ed.addWire({ kind: 'free', at: { x: 120, y: 60 } }, { kind: 'free', at: { x: 120, y: 240 } }, [
      { x: 120, y: 60 },
      { x: 120, y: 240 },
    ]);
    const i = ed.insertInterruption({ x: 120, y: 240 }, { kind: 'electric' }, 'L1');
    expect(lines(ed)).toEqual([`J1.1-${i}.A`]);
    const item = ed.itemOf(i);
    expect(item?.kind === 'component' && item.object.rotation).toBe(90);
    expect(item?.kind === 'component' && item.connectors[0]?.at).toEqual({ x: 120, y: 240 });
    // Solta, longe de linhas: sem giro, conector no ponto.
    const j = ed.insertInterruption({ x: 300, y: 300 });
    const free = ed.itemOf(j);
    expect(free?.kind === 'component' && free.connectors[0]?.at).toEqual({ x: 300, y: 300 });
  });

  it('simulação: interrupções de mesmo tipo e nome são um nó; o borne liga os dois lados; GRAFCET fica de fora', () => {
    const ed = editor();
    const a = ed.insertInterruption({ x: 60, y: 60 }, { kind: 'electric' }, 'L+');
    const b = ed.insertInterruption({ x: 60, y: 120 }, { kind: 'pneumatic' }, 'P1');
    const g = ed.insertInterruption({ x: 60, y: 180 }, { kind: 'grafcet' }, 'G1');
    ed.addWire({ kind: 'free', at: { x: 240, y: 60 } }, { kind: 'free', at: { x: 240, y: 240 } }, [
      { x: 240, y: 60 },
      { x: 240, y: 240 },
    ]);
    const t = ed.insertTerminal({ x: 240, y: 150 }) as string;
    const { desc } = translate([{ page: ed.state.page }]);
    const pairs = (desc.connections ?? []).map((c) => c.join(' '));
    expect(pairs).toContain(`${a}.A potencial:L+`);
    expect(pairs).toContain(`${b}.A interrupcao:pneumatic:P1`);
    expect(pairs.some((p) => p.startsWith(`${g}.`))).toBe(false);
    expect(pairs).toContain(`${t}.1 ${t}.2`);
    expect(desc.components.some((c) => c.class.startsWith('Cad.'))).toBe(false);
  });

  it('posição do par: texto ligado à interrupção, no formato dado, entre páginas; "somente livres"', () => {
    const a = new PageEditor(createPage('1'));
    const b = new PageEditor(createPage('2'));
    a.setView({ zoom: 1, x: 0, y: 0 });
    b.setView({ zoom: 1, x: 0, y: 0 });
    const i = a.insertInterruption({ x: 300, y: 300 }, { kind: 'electric' }, 'L1');
    // Colunas padrão de 210 unidades: x = 500 cai na terceira.
    b.insertInterruption({ x: 500, y: 300 }, { kind: 'electric' }, 'L1');
    b.insertInterruption({ x: 500, y: 600 }, { kind: 'pneumatic' }, 'L1');
    const sources = [a, b].map((e) => ({ fileId: e.state.page.fileId, page: e.state.page }));
    const targets = referenceTargets(sources, (v) => `/${v.pageNumber}.${v.column}`);
    expect(targets.get(0)?.get(i)).toBe('/2.3');
    a.setTargets(targets.get(0) as Map<string, string>);
    const text = a.state.scene.items.find((t) => t.kind === 'text' && t.object.linkRefs === i && t.text === '/2.3');
    expect(text).toBeDefined();
    // A pneumática de mesmo nome não é par da elétrica.
    expect(freeInterruptions(referenceEntries(sources)).map((e) => e.type)).toEqual(['pneumatic']);
    // Desligar "Mostrar posição do par" tira o texto.
    const linked = () => a.state.page.objects.filter((o) => o.kind === 'text-box' && o.linkRefs === i).length;
    expect(linked()).toBe(2);
    a.applyComponentProperties([i], { params: new Map([['showPair', { value: 'false' }]]) });
    expect(linked()).toBe(1);
  });

  it('grupo de referência cruzada: rótulo e alvo gravados e lidos', () => {
    const page = createPage();
    const g: GroupObject = { kind: 'group', ident: 'O1', x1: 0, y1: 0, width: 24, height: 12, children: [], extra: [], crossRef: { label: 'A1', target: 'f:O9' } };
    page.objects.push(g);
    const back = loadDocument(savePage(page));
    const read = back.kind === 'page' ? back.page.objects[0] : undefined;
    expect(read?.kind === 'group' && read.crossRef).toEqual({ label: 'A1', target: 'f:O9' });
  });

  it('referência cruzada da seleção: grupo com rótulo e alvo; par entre páginas; edição; verificação 2', () => {
    const pages = ['1', '2', '3'].map((n) => {
      const e = new PageEditor(createPage(n));
      e.setView({ zoom: 1, x: 0, y: 0 });
      return e;
    });
    const [a, b, c] = pages as [PageEditor, PageEditor, PageEditor];
    const make = (e: PageEditor, x: number, label: string) => {
      const r = e.insert('ET.Basic.Resistor', { x, y: 300 }) as string;
      e.setSelection([r]);
      return e.createCrossReference(label) as string;
    };
    const ga = make(a, 300, 'X');
    const gb = make(b, 500, 'X');
    const group = a.itemOf(ga);
    expect(group?.kind === 'group' && group.object.crossRef).toEqual({ label: 'X' });
    const texts = a.crossRefTexts(ga);
    expect(texts.label && texts.target).toBeTruthy();
    const sources = () => pages.map((e) => ({ fileId: e.state.page.fileId, page: e.state.page }));
    const targets = referenceTargets(sources(), (v) => `/${v.pageNumber}.${v.column}`);
    a.setTargets(targets.get(0) as Map<string, string>);
    const shown = a.itemOf(texts.target as string);
    expect(shown?.kind === 'text' && shown.text).toBe('/2.3');
    // O rótulo aparece no texto do rótulo.
    const name = a.itemOf(texts.label as string);
    expect(name?.kind === 'text' && name.text).toBe('X');
    // Esconder o alvo e trocar o rótulo, numa edição só.
    a.applyCrossReference(ga, { label: 'Y', showTarget: false });
    const after = a.itemOf(ga);
    expect(after?.kind === 'group' && after.object.crossRef?.label).toBe('Y');
    expect(a.state.page.objects.some((o) => o.kind === 'group' && o.children.some((t) => t.kind === 'text-box' && t.ident === texts.target && t.visible === false))).toBe(true);
    a.undo();
    // Três com o mesmo rótulo: a verificação 2 aponta as desta página.
    make(c, 300, 'X');
    const project = { sources: sources(), index: 1 };
    const msgs = checkDrawing({ page: b.state.page, scene: b.state.scene, sheet: { x: 0, y: 0, w: 1000, h: 1000 }, project });
    expect(msgs.filter((m) => m.code === 'duplicate-label').map((m) => m.objects)).toEqual([[gb]]);
  });

  it('interrupções ligadas pelas linhas e pelos bornes (renomear potenciais)', () => {
    const ed = editor();
    ed.addWire({ kind: 'free', at: { x: 120, y: 60 } }, { kind: 'free', at: { x: 120, y: 240 } }, [
      { x: 120, y: 60 },
      { x: 120, y: 240 },
    ]);
    const top = ed.insertInterruption({ x: 120, y: 60 }, { kind: 'electric' }, 'L1');
    const bottom = ed.insertInterruption({ x: 120, y: 240 }, { kind: 'electric' }, 'L1');
    ed.insertTerminal({ x: 120, y: 150 });
    const loose = ed.insertInterruption({ x: 600, y: 600 }, { kind: 'electric' }, 'L1');
    expect(ed.connectedInterruptions(top)).toEqual([bottom]);
    expect(ed.connectedInterruptions(loose)).toEqual([]);
  });

  it('linhas de condução: eixo maior, paralelas, pontas com derivação ou interrupção; um desfazer', () => {
    const ed = editor();
    const made = ed.drawConductionLines({ x: 60, y: 60 }, { x: 396, y: 90 }, { type: 'pneumatic', count: 3, spacing: 24 });
    expect(made).toHaveLength(3);
    const pts = made.map((id) => ed.lineItem(id)?.points.map((p) => [p.x, p.y]));
    expect(pts).toEqual([
      [[60, 60], [396, 60]],
      [[60, 84], [396, 84]],
      [[60, 108], [396, 108]],
    ]);
    expect(made.every((id) => ed.lineItem(id)?.type === 'pneumatic')).toBe(true);
    ed.undo();
    expect(ed.state.page.objects.filter((o) => o.kind === 'connect')).toHaveLength(0);

    // Potenciais: vertical, interrupções com o nome nas duas pontas, ligadas à linha.
    const lines = ed.drawConductionLines({ x: 60, y: 60 }, { x: 70, y: 300 }, { type: 'electric', count: 2, spacing: 30, start: 'interruption', end: 'interruption', names: ['L1', 'N'] });
    expect(lines.map((id) => ed.lineItem(id)?.points[0])).toEqual([
      { x: 60, y: 60 },
      { x: 90, y: 60 },
    ]);
    const names = ed.state.page.objects.flatMap((o) => (o.kind === 'component' ? [o.dki?.designation?.value] : []));
    expect(names.sort()).toEqual(['L1', 'L1', 'N', 'N']);
    expect(ed.state.page.objects.filter((o) => o.kind === 'junction')).toHaveLength(0);
    const l1 = ed.state.page.objects.find((o) => o.kind === 'component' && o.dki?.designation?.value === 'L1');
    expect(l1 && 'ident' in l1 && ed.connectedInterruptions(l1.ident as string)).toHaveLength(1);
  });

  it('potencial: o texto do par mostra o predecessor e o sucessor de outras páginas', () => {
    const at = { x: 0, y: 0 };
    const e = (page: number, ident: string, type = 'electric') => ({ page, ident, kind: 'interruption' as const, label: 'L1', type, at });
    const entries = [e(0, 'a'), e(1, 'b'), e(1, 'c'), e(2, 'd'), e(3, 'f'), e(1, 'p', 'pneumatic'), e(2, 'q', 'pneumatic')];
    expect(shownPartners(entries[1] as never, entries).map((x) => x.ident)).toEqual(['a', 'd']);
    expect(shownPartners(entries[0] as never, entries).map((x) => x.ident)).toEqual(['b']);
    // Interrupção pneumática: todos os pares.
    expect(shownPartners(entries[5] as never, entries).map((x) => x.ident)).toEqual(['q']);
  });
});

describe('imagem de contatos, caminhos de corrente, ligação mecânica e decoração (6.6, 10.4, 10.5)', () => {
  const labelKey = (ed: PageEditor, id: string) => {
    const it = ed.itemOf(id);
    return (it?.kind === 'component' && it.connectors.find((k) => k.type === 'electric-label')?.key) as string;
  };
  const put = (ed: PageEditor, cls: string, x: number, y: number, label: string) => {
    const id = ed.insert(cls, { x, y }) as string;
    ed.applyLinkLabels([{ ident: id, key: labelKey(ed, id), label }]);
    return id;
  };

  it('contatos da bobina, texto da imagem, decoração e ligação mecânica', () => {
    const ed = editor();
    const coil = put(ed, 'ET.Relay.RelayDelayOn', 60, 60, 'K1');
    const no = put(ed, 'ET.Switch.MakeSwitch', 240, 60, 'k1');
    const nc = put(ed, 'ET.Switch.BreakSwitch', 420, 60, ' K1');
    put(ed, 'ET.Switch.MakeSwitch', 600, 60, 'K2');
    const sources = [{ fileId: 'f', page: ed.state.page, scene: ed.state.scene }];
    const rows = contactImages(sources, (c) => /Relay/.test(c)).get(0)?.get(coil) ?? [];
    expect(rows.map((r) => [r.ident, r.kind])).toEqual([
      [no, 'NA'],
      [nc, 'NF'],
    ]);
    const text = contactImageText(rows, sources, (v) => `/${v.pageNumber}.${v.column}`);
    expect(text.split('\n').map((l) => l.split(' ')[0])).toEqual(['NA', 'NF']);

    // Decoração pela origem: relé com retardo na ligação.
    const deco = contactDecorations(ed.state.scene);
    expect([deco.get(no)?.decoration, deco.get(nc)?.decoration]).toEqual(['delayOn', 'delayOn']);
    expect(deco.has(coil)).toBe(false);

    // Imagem de contatos: texto ligado embaixo da bobina, que mostra o mapa dos alvos.
    ed.setContactImages([coil], true);
    const t = ed.contactImageOf(coil) as string;
    expect(t).toBeDefined();
    ed.setTargets(new Map([[`${coil}${CONTACT_KEY}`, text]]));
    const shown = ed.itemOf(t);
    expect(shown?.kind === 'text' && shown.text).toBe(text);
    ed.setContactImages([coil], false);
    expect(ed.contactImageOf(coil)).toBeUndefined();

    // Ligação mecânica: contatos vinculados, linha tracejada, rótulos ocultos; ocultar mantém o vínculo.
    const line = ed.createMechanicalLink({ ident: coil, key: labelKey(ed, coil) }, [no, nc]) as string;
    expect(line).toBeDefined();
    expect(mechanicalContacts(ed.state.scene)).toEqual(new Set([no, nc]));
    const linkOf = (id: string) => {
      const it = ed.itemOf(id);
      return it?.kind === 'component' ? it.object.connectors.find((b) => b.labelLink)?.labelLink : undefined;
    };
    expect(linkOf(no)).toBe(`${coil}.${labelKey(ed, coil)}`);
    expect(ed.removeMechanicalLinks([no])).toBe(1);
    expect(mechanicalContacts(ed.state.scene).size).toBe(0);
    expect(linkOf(nc)).toBe(`${coil}.${labelKey(ed, coil)}`);
  });

  it('caminhos de corrente: um por x de trecho vertical elétrico, com o topo', () => {
    const ed = editor();
    ed.drawConductionLines({ x: 60, y: 60 }, { x: 60, y: 240 }, { type: 'electric' });
    ed.drawConductionLines({ x: 180, y: 120 }, { x: 180, y: 240 }, { type: 'electric' });
    ed.drawConductionLines({ x: 60, y: 300 }, { x: 240, y: 300 }, { type: 'electric' });
    expect(currentPaths(ed.state.scene).map((p) => [p.x, p.top])).toEqual([
      [60, 60],
      [180, 120],
    ]);
  });
});

describe('verificações 12, 18 a 21 (5.14, D145)', () => {
  it('referência cíclica pelos vínculos de rótulo', () => {
    const ed = editor();
    const a = ed.insert('ET.Switch.MakeSwitch', { x: 60, y: 60 }) as string;
    const b = ed.insert('ET.Switch.MakeSwitch', { x: 240, y: 60 }) as string;
    const key = (id: string) => {
      const it = ed.itemOf(id);
      return (it?.kind === 'component' && it.connectors.find((k) => k.type === 'electric-label')?.key) as string;
    };
    ed.applyLinkLabels([
      { ident: a, key: key(a), link: `${b}.${key(b)}` },
      { ident: b, key: key(b), link: `${a}.${key(a)}` },
    ]);
    const msgs = ed.check({ enabled: new Set(['cyclic-reference']) });
    expect(msgs.map((m) => m.objects.slice().sort())).toEqual([[a, b].sort()]);
  });

  it('traduções ausentes e números traduzidos; a tabela troca o texto exibido', () => {
    const ed = editor();
    const addText = (at: { x: number; y: number }, text: string) => {
      const id = ed.placeText(at);
      ed.applyTextProperties(id, { text, style: DEFAULT_TEXT_STYLE });
      return id;
    };
    const t1 = addText({ x: 60, y: 60 }, '~Motor');
    addText({ x: 60, y: 120 }, '~12');
    const codes = () => ed.check({ enabled: new Set(['missing-translation', 'translated-number']) }).map((m) => m.code).sort();
    expect(codes()).toEqual(['missing-translation', 'translated-number']);
    const shown = () => {
      const it = [...ed.state.scene.items].find((i) => i.kind === 'text' && i.text.includes('otor'));
      return it?.kind === 'text' ? it.text : undefined;
    };
    expect(shown()).toBe('Motor');
    ed.setTranslations(new Map([['~Motor', 'Motor principal']]));
    expect(codes()).toEqual(['translated-number']);
    expect(shown()).toBe('Motor principal');
    void t1;
  });

  it('laço digital e duas saídas digitais ligadas', () => {
    const ed = editor();
    const n1 = ed.insert('Digital.Electric_IO.Inverter', { x: 60, y: 60 }) as string;
    const n2 = ed.insert('Digital.Electric_IO.Inverter', { x: 240, y: 60 }) as string;
    const n3 = ed.insert('Digital.Electric_IO.Inverter', { x: 60, y: 240 }) as string;
    const end = (id: string, name: string) => {
      const c = ed.itemOf(id);
      const k = c?.kind === 'component' ? c.connectors.find((x) => x.name === name) : undefined;
      return { kind: 'end' as const, end: ed.state.scene.ends.get(`${id}.${k?.key}`) as NonNullable<ReturnType<typeof ed.state.scene.ends.get>> };
    };
    const wire = (a: ReturnType<typeof end>, b: ReturnType<typeof end>) => ed.addWire(a, b, [a.end.at, b.end.at]);
    const outName = (id: string) => {
      const c = ed.itemOf(id);
      return (c?.kind === 'component' && c.connectors.find((x) => x.name !== 'I')?.name) as string;
    };
    wire(end(n1, outName(n1)), end(n2, 'I'));
    wire(end(n2, outName(n2)), end(n1, 'I'));
    const signalOut = (cls: string, name: string) => cls.includes('Inverter') && name === outName(n1);
    const loop = ed.check({ enabled: new Set(['digital-loop']), signalOut });
    expect(loop.map((m) => m.objects.slice().sort())).toEqual([[n1, n2].sort()]);
    wire(end(n3, outName(n3)), end(n2, 'I'));
    const joined = ed.check({ enabled: new Set(['joined-digital-outputs']), signalOut }).filter((m) => m.objects.includes(n3));
    expect(joined.map((m) => m.objects.slice().sort())).toEqual([[n1, n3].sort()]);
  });
});
