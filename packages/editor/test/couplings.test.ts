import { type ComponentObject, commands, createComponent, createPage, findObject, loadPage, nextIdent, savePage } from '@sf/document';
import { M, rulerX, standardSymbols, Sym, SymbolRegistry } from '@sf/symbols';
import { describe, expect, it } from 'vitest';
import { labelsInUse, mainCandidates, PageEditor, rulerAttachments, rulerMarks } from '../src/index.ts';

const RELAY = 'ET.Relay.Relay';
const MAKE = 'ET.Switch.MakeSwitch';
const CYLINDER = 'Pneu.Actuator.CYL_CONF';
const RULER = 'Mech.FS3.DistanceRule';
const SCOPE = 'ET.Sensor.Oscilloscope';

function editor(symbols = standardSymbols()): PageEditor {
  const ed = new PageEditor(createPage(), { symbols });
  ed.setView({ zoom: 1, x: 0, y: 0 });
  return ed;
}

function place(ed: PageEditor, classId: string, x1: number, y1: number, change: (c: ComponentObject) => void = () => {}): string {
  const ident = nextIdent(ed.state.page.objects, 'O');
  const c = createComponent(classId, { ident, x1, y1 });
  change(c);
  ed.apply('Inserir', (p) => commands.addObject(p, c));
  return ident;
}

const object = (ed: PageEditor, id: string) => findObject(ed.state.page.objects, id) as ComponentObject;
const binding = (ed: PageEditor, id: string, key = 'S') => object(ed, id).connectors.find((b) => b.ident === key);
const link = (ed: PageEditor, id: string, key = 'S') => ed.state.scene.components.get(id)?.connectors.find((c) => c.key === key)?.link;
const pointer = (x: number, y: number) => ({ screen: { x, y }, button: 0, shift: false, ctrl: false, alt: false });
const designate = (ed: PageEditor, id: string, value: string) => ed.apply('Identificação', (p) => commands.setDesignation(p, id, value, false));

describe('rótulos de ligação na página (3.5, 10.6)', () => {
  it('o texto fica junto ao conector; clique escolhe, arrastar e as setas movem, Esc solta', () => {
    const ed = editor();
    const k = place(ed, RELAY, 60, 60);
    ed.applyLinkLabels([{ ident: k, key: 'S', label: ' K1 ' }]);
    const l = link(ed, k);
    expect(l?.text).toBe('K1');
    const mid = { x: (l?.bounds.x ?? 0) + (l?.bounds.w ?? 0) / 2, y: (l?.bounds.y ?? 0) + (l?.bounds.h ?? 0) / 2 };
    expect(ed.linkLabelUnder(mid)).toEqual({ ident: k, key: 'S' });

    ed.setSelection([k]);
    ed.pointerDown(pointer(mid.x, mid.y));
    expect(ed.state.linkFocus).toEqual({ ident: k, key: 'S' });
    expect(ed.state.selection.size).toBe(0);
    ed.pointerMove(pointer(mid.x + 20.4, mid.y + 9.6));
    expect(ed.state.overlay.link).toEqual({ ident: k, key: 'S', dx: 20, dy: 10 });
    ed.pointerUp(pointer(mid.x + 20.4, mid.y + 9.6));
    expect(binding(ed, k)).toMatchObject({ labelDx: 20, labelDy: 10 });
    expect(ed.history.undoLabel).toBe('Mover rótulo');
    expect(link(ed, k)?.bounds.x).toBeCloseTo((l?.bounds.x ?? 0) + 20);

    ed.nudge(-1, 0);
    expect(binding(ed, k)?.labelDx).toBe(20 - ed.grid);
    ed.escape();
    expect(ed.state.linkFocus).toBeUndefined();
    // Sem rótulo escolhido, as setas movem a seleção.
    ed.setSelection([k]);
    ed.nudge(0, 1);
    expect(object(ed, k).y1).toBe(60 + ed.grid);

    ed.applyLinkLabels([{ ident: k, key: 'S', automatic: true, frame: true }]);
    expect(binding(ed, k)?.labelDx).toBeUndefined();
    expect(link(ed, k)?.frame).toBe(true);
    ed.applyLinkLabels([{ ident: k, key: 'S', label: 'x'.repeat(40) }]);
    expect(binding(ed, k)?.label).toHaveLength(32);
    ed.applyLinkLabels([{ ident: k, key: 'S', label: '' }]);
    expect(link(ed, k)).toBeUndefined();
  });

  it('rótulo, deslocamento, moldura e vínculo vão para o arquivo e voltam', () => {
    const ed = editor();
    const k = place(ed, RELAY, 60, 60);
    const c = place(ed, MAKE, 200, 60);
    ed.applyLinkLabels([{ ident: k, key: 'S', label: 'K1', frame: false }]);
    ed.applyLinkLabels([{ ident: c, key: 'S', link: `${k}.S` }]);
    ed.moveLink({ ident: c, key: 'S' }, 5, -3);
    const { page } = loadPage(savePage(ed.state.page));
    expect((findObject(page.objects, k) as ComponentObject).connectors.find((b) => b.ident === 'S')).toMatchObject({ label: 'K1', labelFrame: false });
    expect((findObject(page.objects, c) as ComponentObject).connectors.find((b) => b.ident === 'S')).toMatchObject({ label: 'K1', labelDx: 5, labelDy: -3, labelLink: `${k}.S` });
  });

  it('sugestões: os rótulos em uso do mesmo tipo, sem repetir', () => {
    const ed = editor();
    const a = place(ed, RELAY, 60, 60);
    const b = place(ed, MAKE, 200, 60);
    const c = place(ed, MAKE, 300, 60);
    ed.applyLinkLabels([
      { ident: a, key: 'S', label: 'K2' },
      { ident: b, key: 'S', label: 'k2' },
      { ident: c, key: 'S', label: 'K10' },
    ]);
    expect(labelsInUse(ed.state.scene, 'electric-label')).toEqual(['K2', 'K10']);
    expect(labelsInUse(ed.state.scene, 'mechanical-label')).toEqual([]);
  });
});

describe('elementos principais e secundários (5.12)', () => {
  it('o secundário vinculado segue o rótulo e a identificação do principal; não conta como identificação repetida', () => {
    const ed = editor();
    const k = place(ed, RELAY, 60, 60);
    const c = place(ed, MAKE, 200, 60);
    designate(ed, k, 'K1');
    ed.applyLinkLabels([{ ident: k, key: 'S', label: 'K1' }]);
    expect(mainCandidates(ed.state.scene, { ident: c, key: 'S' }).map((u) => `${u.ident}.${u.key}:${u.text}`)).toEqual([`${k}.S:K1`]);
    ed.applyLinkLabels([{ ident: c, key: 'S', link: `${k}.S` }]);
    expect(binding(ed, c)?.label).toBe('K1');
    expect(object(ed, c).dki?.designation?.value).toBe('K1');
    // Um secundário vinculado não é candidato a principal.
    expect(mainCandidates(ed.state.scene, { ident: k, key: 'S' })).toEqual([]);
    expect(ed.check().filter((m) => m.code === 'duplicate-designation')).toEqual([]);

    ed.applyLinkLabels([{ ident: k, key: 'S', label: 'K7' }]);
    designate(ed, k, 'KA7');
    expect(binding(ed, c)?.label).toBe('K7');
    expect(object(ed, c).dki?.designation?.value).toBe('KA7');
    ed.undo();
    expect(object(ed, c).dki?.designation?.value).toBe('K1');
  });

  it('vincular a um principal sem rótulo dá a ele o rótulo do secundário (bobina da válvula)', () => {
    const ed = editor();
    const main = place(ed, RELAY, 60, 60);
    const coil = place(ed, MAKE, 200, 60);
    ed.applyLinkLabels([{ ident: coil, key: 'S', label: 'Y1', link: `${main}.S` }]);
    expect(binding(ed, main)?.label).toBe('Y1');
    expect(binding(ed, coil)?.label).toBe('Y1');
  });

  it('copiados juntos, o vínculo vai para a cópia do principal; sem o principal, a verificação avisa', () => {
    const ed = editor();
    const k = place(ed, RELAY, 60, 60);
    const c = place(ed, MAKE, 200, 60);
    ed.applyLinkLabels([{ ident: k, key: 'S', label: 'K1' }]);
    ed.applyLinkLabels([{ ident: c, key: 'S', link: `${k}.S` }]);
    ed.setSelection([k, c]);
    ed.copySelection(0, 200);
    const [k2, c2] = [...ed.state.selection];
    expect(binding(ed, c2 as string)?.labelLink).toBe(`${k2}.S`);
    ed.setSelection([k]);
    ed.deleteSelection();
    expect(ed.check().filter((m) => m.code === 'unresolved-link').map((m) => m.text)).toEqual([expect.stringContaining(`vinculado a ${k}.S`)]);
  });
});

describe('verificação dos rótulos (5.14)', () => {
  it('sem par; duas origens com a tabela do núcleo; canal de osciloscópio sem par; os de exibição ficam fora antes de simular', () => {
    const ed = editor();
    const a = place(ed, RELAY, 60, 60);
    const b = place(ed, RELAY, 60, 200);
    const c = place(ed, MAKE, 200, 60);
    const d = place(ed, MAKE, 300, 60);
    ed.applyLinkLabels([
      { ident: a, key: 'S', label: 'K1' },
      { ident: b, key: 'S', label: 'k1' },
      { ident: c, key: 'S', label: 'K1' },
      { ident: d, key: 'S', label: 'K9' },
    ]);
    const s1 = place(ed, SCOPE, 400, 60, (o) => {
      const ch2 = o.parameters.find((p) => p.ident === 'CH2');
      if (ch2) ch2.value = 'Saída';
      else o.parameters.push({ ident: 'CH2', value: 'Saída' });
    });
    const texts = (m: ReturnType<PageEditor['check']>) => m.filter((x) => ['unresolved-link', 'joined-digital-outputs', 'incompatible-connection'].includes(x.code)).map((x) => x.text);
    expect(texts(ed.check())).toEqual([`O rótulo K9 de ${d} não tem par.`, `O canal 2 de ${s1} mostra o osciloscópio Saída, que não existe na página.`]);
    const signalOut = (cls: string, k: string) => cls === RELAY && k === 'S';
    expect(ed.check({ signalOut }).find((m) => m.code === 'joined-digital-outputs')).toMatchObject({ text: `O rótulo K1 tem 2 origens: ${a} e ${b}.`, objects: [a, b] });
    expect(texts(ed.check({ physicalOnly: true }))).toEqual([`O rótulo K9 de ${d} não tem par.`]);
    const s2 = place(ed, SCOPE, 500, 60);
    designate(ed, s2, 'saída');
    expect(texts(ed.check()).filter((t) => t.includes('canal'))).toEqual([]);
  });

  it('rótulo elétrico comum e proporcional com o mesmo texto: ligação incompatível', () => {
    // Símbolos de teste: a bobina com rótulo comum, o contato no papel da válvula proporcional.
    const symbols = new SymbolRegistry()
      .register(RELAY, () => new Sym(2 * M, 2 * M).label('S', 'electric-label', M, M).done())
      .register(MAKE, () => new Sym(2 * M, 2 * M).label('S', 'prop-electric-label', M, M).done());
    const ed = editor(symbols);
    const a = place(ed, RELAY, 60, 60);
    const b = place(ed, MAKE, 200, 60);
    ed.applyLinkLabels([
      { ident: a, key: 'S', label: 'Y1' },
      { ident: b, key: 'S', label: 'Y1' },
    ]);
    const m = ed.check().filter((x) => x.code === 'incompatible-connection' || x.code === 'unresolved-link');
    expect(m).toEqual([{ code: 'incompatible-connection', text: expect.stringContaining('O rótulo Y1 liga uma válvula comum a um solenoide proporcional'), objects: [a, b] }]);
  });
});

describe('régua de distância (10.3)', () => {
  const marks = (...list: [string, number, number][]) => [...list.map(([text, start, end]) => ({ text, start, end })), ...Array.from({ length: 6 - list.length }, () => ({ text: '', start: -1, end: -1 }))];

  it('os rótulos de acionamento do cilindro criam a régua sobre ele, encaixada pelo M', () => {
    const ed = editor();
    const cyl = place(ed, CYLINDER, 120, 120);
    ed.setRulerMarks(cyl, marks(['1S1', 0, 0], ['1S2', 150, 200]));
    expect(ed.history.undoLabel).toBe('Rótulos de acionamento');
    const [ruler, r] = [...ed.state.scene.rulers][0] ?? [];
    expect(r?.cylinder).toBe(cyl);
    expect(object(ed, ruler as string).objectRef).toBe(RULER);
    // Curso de 200 mm (padrão): 0 no início da escala, 150 a 200 mm no fim.
    expect(r?.marks).toEqual([
      { text: '1S1', x1: rulerX(0), x2: rulerX(0) },
      { text: '1S2', x1: rulerX(0.75), x2: rulerX(1) },
    ]);
    expect(rulerMarks(object(ed, ruler as string)).slice(0, 2)).toEqual([
      { text: '1S1', start: 0, end: 0 },
      { text: '1S2', start: 150, end: 200 },
    ]);
    expect(rulerAttachments(ed.state.scene.rulers)).toEqual([[`${ruler}.M`, `${cyl}.M`]]);
    expect(ed.state.scene.coupled).toEqual(new Set([`${ruler}.M`, `${cyl}.M`]));
    // De novo pelo cilindro (ou pela régua): a mesma régua muda.
    ed.setRulerMarks(cyl, marks(['1S1', 10, 20]));
    ed.setRulerMarks(ruler as string, marks(['1S1', 10, 30]));
    expect(ed.state.scene.rulers.size).toBe(1);
    expect(rulerMarks(object(ed, ruler as string))[0]).toEqual({ text: '1S1', start: 10, end: 30 });
    // Sem marca, nenhum cilindro ganha régua.
    const other = place(ed, CYLINDER, 120, 400);
    ed.setRulerMarks(other, marks());
    expect(ed.state.scene.rulers.size).toBe(1);
  });

  it('movida para longe, solta; perto de um cilindro, encaixa sozinha numa só entrada de desfazer', () => {
    const ed = editor();
    const cyl = place(ed, CYLINDER, 120, 120);
    ed.setRulerMarks(cyl, marks(['1S1', 0, 0]));
    const ruler = [...ed.state.scene.rulers.keys()][0] as string;
    ed.setSelection([ruler]);
    ed.moveSelection(0, -60);
    expect(ed.state.scene.rulers.get(ruler)?.cylinder).toBeUndefined();
    expect(ed.check({ physicalOnly: true }).map((m) => m.text)).toContain(`A régua ${ruler} não está sobre um cilindro.`);
    ed.moveSelection(6, 54);
    expect(ed.state.scene.rulers.get(ruler)?.cylinder).toBe(cyl);
    expect(ed.history.undoLabel).toBe('Mover');
    ed.undo();
    expect(ed.state.scene.rulers.get(ruler)?.cylinder).toBeUndefined();
  });

  it('cilindro girado: a régua nova fica na mesma pose, encaixada', () => {
    const ed = editor();
    const cyl = place(ed, CYLINDER, 120, 120, (c) => {
      c.rotation = 90;
    });
    ed.setRulerMarks(cyl, marks(['1S1', 0, 0]));
    const [ruler, r] = [...ed.state.scene.rulers][0] ?? [];
    expect(r?.cylinder).toBe(cyl);
    expect(object(ed, ruler as string).rotation).toBe(90);
  });

  it('a régua encaixada acompanha o cilindro ao mover, girar, espelhar, copiar e excluir', () => {
    const ed = editor();
    const cyl = place(ed, CYLINDER, 120, 120);
    ed.setRulerMarks(cyl, marks(['1S1', 0, 0]));
    const ruler = [...ed.state.scene.rulers.keys()][0] as string;
    const attached = () => [...ed.state.scene.rulers].filter(([, r]) => r.cylinder).length;
    ed.setSelection([cyl]);
    expect(ed.movePreview(30, 0).followers).toEqual(new Set([ruler]));
    ed.moveSelection(30, 0);
    expect(ed.state.scene.rulers.get(ruler)?.cylinder).toBe(cyl);
    ed.rotateSelection(90);
    expect(ed.state.scene.rulers.get(ruler)?.cylinder).toBe(cyl);
    expect(object(ed, ruler).rotation).toBe(90);
    ed.mirrorSelection('h');
    expect(ed.state.scene.rulers.get(ruler)?.cylinder).toBe(cyl);
    ed.setSelection([cyl]);
    ed.paste(ed.copied(), 0, 60);
    expect(attached()).toBe(2);
    ed.setSelection([cyl]);
    ed.deleteSelection();
    expect(ed.state.scene.components.has(ruler)).toBe(false);
    expect(attached()).toBe(1);
  });
});
