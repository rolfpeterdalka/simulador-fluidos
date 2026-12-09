import { describe, expect, it } from 'vitest';
import {
  createPage,
  defaultFrameSpec,
  divisionLabels,
  divisionStops,
  drawingFrameOf,
  drawingModule,
  drawingSizeMm,
  frameAttributeNames,
  frameFromPage,
  frameObjects,
  loadDocument,
  pageDivisions,
  paperFormatOf,
  readFrameSpec,
  savePage,
  setDrawingFrame,
  setDrawingModule,
  setDrawingSize,
  setPageDivisions,
  setPageInfo,
  type TextBoxObject,
  writeFrameSpec,
  firstDivisionItem,
  folderFrameOf,
  frameAttributeDefaults,
  guessDivisionLabels,
  inheritedFrame,
  moveBand,
  moveDivision,
  setFolderFrame,
  treeFolder,
  withFrameAttributes,
} from '../src/index.ts';

function textBox(ident: string, text: string): TextBoxObject {
  return { kind: 'text-box', ident, x1: 0, y1: 0, width: 40, height: 10, isLink: true, content: [{ name: 'text', attrs: [['height', '12']], children: [{ text }] }], extra: [] };
}

describe('folha e módulo (6.1)', () => {
  it('lê o padrão A4 retrato e grava em mm com a orientação', () => {
    const page = createPage();
    expect(drawingSizeMm(page.properties)).toEqual({ width: 210, height: 297 });
    expect(paperFormatOf(210, 297)?.id).toBe('A4');
    setDrawingSize(page.properties, 420, 297);
    expect(drawingSizeMm(page.properties)).toEqual({ width: 420, height: 297 });
    expect(paperFormatOf(420, 297)?.id).toBe('A3');
    const g = page.properties.groups.find((x) => x.name === 'drawing-size');
    expect(g?.attrs).toContainEqual(['landscape', 'true']);
    expect(paperFormatOf(300, 300)).toBeUndefined();
  });

  it('módulo M em mm, 1,5 por padrão', () => {
    const page = createPage();
    expect(drawingModule(page.properties)).toBe(1.5);
    setDrawingModule(page.properties, 2.5);
    expect(drawingModule(page.properties)).toBe(2.5);
  });
});

describe('divisões (6.3)', () => {
  it('por quantidade divide igual; por largura parte do centro e as das pontas encolhem', () => {
    expect(divisionStops(0, 100, 'count', 4, 0)).toEqual([0, 25, 50, 75, 100]);
    expect(divisionStops(0, 100, 'width', 0, 30)).toEqual([0, 20, 50, 80, 100]);
    expect(divisionStops(0, 120, 'width', 0, 30)).toEqual([0, 30, 60, 90, 120]);
  });

  it('rótulos em números ou letras sem I e O, a partir do primeiro, no sentido pedido', () => {
    expect(divisionLabels(4, 'numbers', 1)).toEqual(['1', '2', '3', '4']);
    expect(divisionLabels(10, 'upper', 1).slice(6)).toEqual(['G', 'H', 'J', 'K']);
    expect(divisionLabels(3, 'lower', 3, true)).toEqual(['e', 'd', 'c']);
    expect(divisionLabels(26, 'upper', 1).slice(-2)).toEqual(['AA', 'AB']);
  });

  it('lê o padrão de 19.2 e grava posições e rótulos', () => {
    const page = createPage();
    const d = pageDivisions(page.properties);
    expect(d.rows.stops).toEqual([0, 198, 396, 594, 792, 990, 1188]);
    expect(d.rows.labels).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(d.cols.labels).toEqual(['1', '2', '3', '4']);
    setPageDivisions(page.properties, { rows: { stops: [0, 594, 1188], labels: ['A', 'B'] }, cols: { stops: [0, 840], labels: ['1'] } });
    expect(pageDivisions(page.properties)).toEqual({ rows: { stops: [0, 594, 1188], labels: ['A', 'B'] }, cols: { stops: [0, 840], labels: ['1'] } });
  });
});

describe('quadro de desenho (6.2)', () => {
  it('a página sem o grupo herda; o quadro gravado volta igual', () => {
    const page = createPage();
    expect(drawingFrameOf(page.properties)).toEqual({ inherit: true });
    const spec = { ...defaultFrameSpec(), name: 'A3', width: 420, height: 297 };
    spec.title.cells[0] = { ...spec.title.cells[0]!, image: 'data:image/png;base64,AAAA', text: '"Linha 1"\n%PageNumber' };
    setPageInfo(page.properties, { frame: { inherit: false, file: 'C:\\q\\a3.sfdq', spec } });
    const loaded = loadDocument(savePage(page));
    const back = loaded.kind === 'page' ? drawingFrameOf(loaded.page.properties) : undefined;
    expect(back?.inherit).toBe(false);
    expect(back?.file).toBe('C:\\q\\a3.sfdq');
    expect(back?.spec).toEqual(spec);
    expect(readFrameSpec(writeFrameSpec(spec))).toEqual(spec);
  });

  it('herdar apaga o quadro próprio e preserva atributos desconhecidos do grupo', () => {
    const page = createPage();
    setDrawingFrame(page.properties, { inherit: false, spec: defaultFrameSpec() });
    page.properties.groups.find((g) => g.name === 'drawing-frame')?.attrs.push(['future', 'x']);
    setDrawingFrame(page.properties, { inherit: true });
    const g = page.properties.groups.find((x) => x.name === 'drawing-frame');
    expect(g?.attrs).toContainEqual(['future', 'x']);
    expect(drawingFrameOf(page.properties)).toEqual({ inherit: true });
  });

  it('uma página serve de quadro: os objetos dela e os atributos dos textos', () => {
    const source = createPage();
    source.objects.push(textBox('O1','Page.Revision\n"Cópia controlada"'));
    const frame = frameFromPage(source, 'marca.sfdc');
    expect(frame.inherit).toBe(false);
    expect(frameObjects(frame).objects).toHaveLength(1);
    expect(frameAttributeNames({ ...frame, spec: defaultFrameSpec() })).toEqual(expect.arrayContaining(['Title', 'DrawnBy', 'Revision']));
  });

  it('arquivo de quadro: raiz própria, lido como página', () => {
    const page = createPage();
    setDrawingFrame(page.properties, { inherit: false, spec: defaultFrameSpec() });
    const bytes = savePage(page, { asFrame: true, compress: false });
    expect(new TextDecoder().decode(bytes)).toContain('<sfd-frame');
    const loaded = loadDocument(bytes);
    expect(loaded.kind).toBe('page');
  });
});

describe('ajuste das divisões com o mouse (6.3)', () => {
  const lim = { gap: 20, from: 0, to: 1000 };
  it('divisão interna: só as faixas vizinhas mudam, sem passar da largura mínima', () => {
    expect(moveDivision([0, 210, 420, 630, 840], 2, 500, lim)).toEqual([0, 210, 500, 630, 840]);
    expect(moveDivision([0, 210, 420, 630, 840], 2, 700, lim)).toEqual([0, 210, 610, 630, 840]);
  });
  it('ponta: todas as faixas se redimensionam proporcionalmente, em torno da outra ponta', () => {
    expect(moveDivision([0, 200, 400], 2, 800, lim)).toEqual([0, 400, 800]);
    expect(moveDivision([100, 200, 300], 0, 0, lim)).toEqual([0, 150, 300]);
    expect(moveDivision([0, 200, 400], 2, 5000, lim)).toEqual([0, 500, 1000]);
  });
  it('faixa inteira: as vizinhas cedem; nas pontas, a margem acompanha dentro da folha', () => {
    expect(moveBand([0, 200, 400, 600], 1, 50, lim)).toEqual([0, 250, 450, 600]);
    expect(moveBand([0, 200, 400, 600], 1, 500, lim)).toEqual([0, 380, 580, 600]);
    expect(moveBand([100, 200, 400], 0, -500, lim)).toEqual([0, 100, 400]);
  });
});

describe('rótulos das divisões no diálogo (6.3)', () => {
  it('reconhece estilo, primeiro item e sentido dos rótulos gravados', () => {
    expect(guessDivisionLabels(['A', 'B', 'C', 'D', 'E', 'F'])).toEqual({ style: 'upper', first: 1, reverse: false });
    expect(guessDivisionLabels(['4', '3', '2', '1'])).toEqual({ style: 'numbers', first: 1, reverse: true });
    expect(guessDivisionLabels(['x', 'y'])).toEqual({ style: 'lower', first: 22, reverse: false });
    expect(guessDivisionLabels(['H', 'J', 'K'])).toEqual({ style: 'upper', first: 8, reverse: false });
    expect(guessDivisionLabels(['Motor', 'Bomba'])).toBeUndefined();
  });
  it('primeiro item digitado conforme o estilo', () => {
    expect(firstDivisionItem('C', 'upper')).toBe(3);
    expect(firstDivisionItem('AA', 'upper')).toBe(25);
    expect(firstDivisionItem('c', 'upper')).toBeUndefined();
    expect(firstDivisionItem('I', 'upper')).toBeUndefined();
    expect(firstDivisionItem('0', 'numbers')).toBe(0);
    expect(divisionLabels(2, 'upper', firstDivisionItem('Y', 'upper'))).toEqual(['Y', 'Z']);
  });
});

describe('quadro do projeto e das pastas (6.2)', () => {
  it('a pasta mais próxima que não herda manda; o projeto sem quadro não tem nenhum', () => {
    const root = treeFolder('P');
    const mid = treeFolder('A');
    const leaf = treeFolder('B');
    expect(inheritedFrame([root, mid, leaf])).toBeUndefined();
    setFolderFrame(root, { inherit: false, spec: { ...defaultFrameSpec(), name: 'Raiz' } });
    expect(inheritedFrame([root, mid, leaf])?.spec?.name).toBe('Raiz');
    setFolderFrame(mid, { inherit: false, spec: { ...defaultFrameSpec(), name: 'Meio' } });
    expect(inheritedFrame([root, mid, leaf])?.spec?.name).toBe('Meio');
    setFolderFrame(leaf, { inherit: false });
    expect(inheritedFrame([root, mid, leaf])).toBeUndefined();
    setFolderFrame(leaf, { inherit: true });
    expect(folderFrameOf(leaf).inherit).toBe(true);
    expect(inheritedFrame([root, mid, leaf])?.spec?.name).toBe('Meio');
  });
  it('atributos do quadro com o padrão: só os que faltam na lista e nos herdados', () => {
    const frame = { inherit: false, spec: { ...defaultFrameSpec(), attributes: [{ name: 'Title', label: 'Título', value: 'Sem título' }, { name: 'DrawnBy', label: 'Desenhado por', value: '' }] } };
    expect(frameAttributeDefaults(frame)).toEqual([
      { name: 'Title', value: 'Sem título' },
      { name: 'DrawnBy', value: '' },
    ]);
    expect(withFrameAttributes([{ name: 'Title', value: 'Bomba' }], frame, [{ name: 'DrawnBy', value: 'Ana' }])).toEqual([{ name: 'Title', value: 'Bomba' }]);
    expect(withFrameAttributes([], frame).map((a) => a.name)).toEqual(['Title', 'DrawnBy']);
  });
});
