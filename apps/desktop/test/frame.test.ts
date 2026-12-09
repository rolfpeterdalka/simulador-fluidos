import { createPage, createProject, defaultFrameSpec, drawingSizeMm, type DrawingFrame, setDrawingFrame, setPageInfo, type TreeFolder, treeFolder, treePage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { App } from '../src/app/app.ts';
import { registerCommands } from '../src/commands/index.ts';
import { axisDraft, axisError, axisFrom } from '../src/dialogs/frame/DivisionsForm.tsx';
import { parseModule, parseSize } from '../src/dialogs/frame/SizeForm.tsx';
import { bandsOf, gripAt, rulerStep, rulerTicks } from '../src/documents/EdgeBars.tsx';

const spec = (width: number, height: number, name = 'Q'): DrawingFrame => ({ inherit: false, spec: { ...defaultFrameSpec(), name, width, height } });

/** Projeto com uma página na raiz e outra numa pasta. */
function project() {
  const app = new App();
  const tree = createProject('P');
  const folder = treeFolder('F');
  const inner = createPage('2');
  setPageInfo(inner.properties, { description: 'Na pasta' });
  folder.items.push(treePage(inner));
  tree.root.items.push(folder);
  app.project.load(tree);
  const [top, nested] = [tree.root.items[0], folder.items[0]];
  if (top?.kind !== 'page' || nested?.kind !== 'page') throw new Error('árvore');
  return { app, root: tree.root, folder, top: app.project.editorOf(top), nested: app.project.editorOf(nested) };
}

describe('quadro herdado no projeto (6.2)', () => {
  it('o quadro do projeto vale para as páginas que herdam e leva o tamanho dele', () => {
    const { app, root, top, nested } = project();
    expect(top.state.frame).toBeUndefined();
    app.project.setFolderFrame(root, spec(420, 297, 'A3'));
    expect(top.state.frame?.frame.spec?.name).toBe('A3');
    expect(nested.state.frame?.frame.spec?.name).toBe('A3');
    expect(drawingSizeMm(top.state.page.properties)).toEqual({ width: 420, height: 297 });
    expect(drawingSizeMm(nested.state.page.properties)).toEqual({ width: 420, height: 297 });
    // Desfazível na página.
    top.undo();
    expect(drawingSizeMm(top.state.page.properties)).toEqual({ width: 210, height: 297 });
  });

  it('a pasta com quadro próprio vale abaixo dela; sem quadro, não há nenhum', () => {
    const { app, root, folder, top, nested } = project();
    app.project.setFolderFrame(root, spec(420, 297, 'A3'));
    app.project.setFolderFrame(folder, spec(210, 297, 'A4'));
    expect(top.state.frame?.frame.spec?.name).toBe('A3');
    expect(nested.state.frame?.frame.spec?.name).toBe('A4');
    expect(drawingSizeMm(top.state.page.properties)).toEqual({ width: 420, height: 297 });
    expect(drawingSizeMm(nested.state.page.properties)).toEqual({ width: 210, height: 297 });
    expect(app.project.frameAbove(folder)?.spec?.name).toBe('A3');
    app.project.setFolderFrame(folder, { inherit: false });
    expect(nested.state.frame).toBeUndefined();
    app.project.setFolderFrame(folder, { inherit: true });
    expect(nested.state.frame?.frame.spec?.name).toBe('A3');
  });

  it('a página com quadro próprio não muda de tamanho com o do projeto', () => {
    const { app, root, top, nested } = project();
    top.setPageProperties({ frame: spec(297, 210, 'Própria') });
    app.project.setFolderFrame(root, spec(420, 297, 'A3'));
    expect(top.state.frame?.frame.spec?.name).toBe('Própria');
    expect(drawingSizeMm(top.state.page.properties)).toEqual({ width: 210, height: 297 });
    expect(drawingSizeMm(nested.state.page.properties)).toEqual({ width: 420, height: 297 });
  });

  it('tamanho e módulo do nó vão para todas as páginas abaixo', () => {
    const { app, folder, top, nested } = project();
    expect(app.project.pageDefaults(folder)).toEqual({ size: { width: 210, height: 297 }, module: 1.5 });
    app.project.applyToPages(folder, { size: { width: 297, height: 210 }, module: 2 });
    expect(drawingSizeMm(nested.state.page.properties)).toEqual({ width: 297, height: 210 });
    expect(nested.moduleScale).toBeCloseTo(2 / 1.5);
    expect(drawingSizeMm(top.state.page.properties)).toEqual({ width: 210, height: 297 });
  });

  it('o grupo do quadro de uma pasta fica nas propriedades dela', () => {
    const folder: TreeFolder = treeFolder('X');
    const app = new App();
    const tree = createProject();
    tree.root.items.push(folder);
    app.project.load(tree);
    app.project.setFolderFrame(folder, spec(100, 100));
    expect(folder.properties.some((e) => e.name === 'drawing-frame')).toBe(true);
    const page = createPage();
    setDrawingFrame(page.properties, spec(100, 100));
    expect(page.properties.groups.some((e) => e.name === 'drawing-frame')).toBe(true);
  });
});

describe('réguas e divisões nas bordas (5.10, 6.3)', () => {
  it('passo das marcas: números a pelo menos 50 px, marcas menores a pelo menos 5 px', () => {
    expect(rulerStep(4)).toEqual({ major: 20, minor: 2 });
    expect(rulerStep(0.1)).toEqual({ major: 500, minor: 50 });
    expect(rulerStep(60)).toEqual({ major: 1, minor: 0.1 });
  });

  it('marcas visíveis a partir do ponto da página no começo da régua', () => {
    const t = rulerTicks(0, 1, 100);
    expect(t.major).toEqual([
      { px: 0, mm: 0 },
      { px: 80, mm: 20 },
    ]);
    expect(t.minor).toHaveLength(11);
    // Começando em -10 mm: a régua conta a partir do canto da folha.
    const s = rulerTicks(-40, 1, 100);
    expect(s.major.map((m) => m.mm)).toEqual([0]);
    expect(s.major[0]?.px).toBe(40);
  });

  it('faixas com os rótulos padrão e o que o mouse pega', () => {
    const bands = bandsOf({ stops: [0, 210, 420, 630, 840], labels: [] }, 'numbers', 0, 1);
    expect(bands.map((b) => b.label)).toEqual(['1', '2', '3', '4']);
    expect(bandsOf({ stops: [0, 10, 20], labels: [] }, 'upper', 0, 1).map((b) => b.label)).toEqual(['A', 'B']);
    expect(gripAt(bands, 212)).toEqual({ stop: 1 });
    expect(gripAt(bands, 300)).toEqual({ band: 1 });
    expect(gripAt(bands, 900)).toBeUndefined();
  });

  it('Shift+U e Shift+D ligam as réguas e as divisões; bordas de página desligam o contorno', () => {
    const app = new App();
    registerCommands(app.commands);
    expect(app.commands.byShortcut('Shift+U')?.id).toBe('view.rulers');
    expect(app.commands.byShortcut('Shift+D')?.id).toBe('view.divisions');
    app.execute('view.rulers');
    app.execute('view.divisions');
    app.execute('view.pageBorders');
    expect(app.display.state).toMatchObject({ rulers: true, divisions: true, pageBorders: false });
  });
});

describe('formulários de tamanho e divisões (6.1, 6.3)', () => {
  it('tamanho e módulo digitados, com vírgula decimal e limites', () => {
    expect(parseSize({ width: '215,9', height: '279,4' })).toEqual({ width: 215.9, height: 279.4 });
    expect(parseSize({ width: '5', height: '297' })).toBeUndefined();
    expect(parseModule('2,5')).toBe(2.5);
    expect(parseModule('0')).toBeUndefined();
  });

  it('eixo sem mudança acompanha a folha; mudado, é refeito por igual', () => {
    const rows = { stops: [0, 198, 396, 594, 792, 990, 1188], labels: [] };
    const d = axisDraft(rows, 'upper');
    expect(d).toMatchObject({ count: '6', style: 'upper', first: 'A', reverse: false, changed: false });
    expect(axisFrom(d, rows, 1188, 1188)).toBe(rows);
    expect(axisFrom(d, rows, 594, 1188).stops).toEqual([0, 99, 198, 297, 396, 495, 594]);
    const changed = { ...d, count: '4', style: 'numbers' as const, first: '1', changed: true };
    expect(axisFrom(changed, rows, 800, 1188)).toEqual({ stops: [0, 200, 400, 600, 800], labels: ['1', '2', '3', '4'] });
    expect(axisError({ ...changed, first: 'A' })).toBeDefined();
    expect(axisDraft({ stops: [0, 1, 2], labels: ['Motor', 'Bomba'] }, 'numbers').custom).toBe(true);
  });
});
