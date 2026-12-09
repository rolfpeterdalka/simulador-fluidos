import { createPage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { App } from '../src/app/app.ts';
import { DocumentsController } from '../src/documents/documents.ts';
import { overviewMap } from '../src/documents/OverviewPanel.tsx';

const R = 'ET.Basic.Resistor';

function twoWindows() {
  const docs = new DocumentsController();
  const editor = docs.createEditor(createPage());
  editor.resize({ width: 800, height: 600 });
  const a = docs.open(editor, 'Página');
  editor.setView({ zoom: 2, x: 10, y: 20 });
  const b = docs.openAnother(editor);
  if (!b) throw new Error('sem a nova janela');
  return { docs, editor, a, b };
}

describe('nova janela da mesma página (4.1)', () => {
  it('abre ativa, numerada e com a vista da janela de origem', () => {
    const { docs, editor, a, b } = twoWindows();
    expect(docs.windowsOf(editor)).toEqual([a, b]);
    expect(b.copy).toBe(2);
    expect(docs.activeId).toBe(b.id);
    expect(docs.ownsView(b.id)).toBe(true);
    expect(docs.viewportOf(a.id)).toEqual({ view: { zoom: 2, x: 10, y: 20 }, size: { width: 800, height: 600 } });
    expect(docs.openAnother(editor)?.copy).toBe(3);
  });

  it('cada janela guarda a própria vista e a recupera ao mandar de novo', () => {
    const { docs, editor, a, b } = twoWindows();
    editor.resize({ width: 400, height: 300 });
    editor.setView({ zoom: 4, x: 50, y: 60 });
    docs.claimView(a.id);
    expect(editor.state.view).toEqual({ zoom: 2, x: 10, y: 20 });
    expect(editor.state.size).toEqual({ width: 800, height: 600 });
    expect(docs.viewportOf(b.id)).toEqual({ view: { zoom: 4, x: 50, y: 60 }, size: { width: 400, height: 300 } });
    expect(docs.viewportOf(a.id)).toBeUndefined();
    // A janela que não manda só guarda o tamanho novo.
    docs.resizeView(b.id, { width: 500, height: 300 });
    expect(editor.state.size).toEqual({ width: 800, height: 600 });
    docs.claimView(b.id);
    expect(editor.state.view).toEqual({ zoom: 4, x: 50, y: 60 });
    expect(editor.state.size).toEqual({ width: 500, height: 300 });
  });

  it('o mouse que sai devolve a vista à janela ativa', () => {
    const { docs, editor, a, b } = twoWindows();
    docs.claimView(a.id);
    editor.setView({ zoom: 1, x: 0, y: 0 });
    docs.claimActive(editor);
    expect(docs.ownsView(b.id)).toBe(true);
    expect(docs.viewportOf(a.id)?.view).toEqual({ zoom: 1, x: 0, y: 0 });
  });

  it('fechar a janela que manda passa a vista à que fica, com a vista dela', () => {
    const { docs, editor, a, b } = twoWindows();
    editor.setView({ zoom: 3, x: 1, y: 1 });
    docs.close(b.id);
    expect(docs.windowsOf(editor)).toEqual([a]);
    expect(editor.state.view).toEqual({ zoom: 2, x: 10, y: 20 });
    expect(docs.ownsView(a.id)).toBe(true);
    expect(docs.active.state).toBe(editor);
  });

  it('as janelas mostram o mesmo documento: a edição numa aparece na outra', () => {
    const { docs, editor, a } = twoWindows();
    const ident = editor.insert(R, { x: 400, y: 300 });
    docs.claimView(a.id);
    expect(editor.state.scene.components.has(ident)).toBe(true);
  });
});

describe('fechar janelas (4.1, 4.2)', () => {
  it('a página avulsa alterada pergunta só ao fechar a última janela dela', () => {
    const app = new App();
    const editor = app.files.newLoosePage();
    const first = app.documents.windowOf(editor);
    const second = app.documents.openAnother(editor);
    if (!first || !second) throw new Error('sem janelas');
    editor.insert(R, { x: 100, y: 100 });
    app.files.closeWindow(second.id);
    expect(app.dialog.state).toBeUndefined();
    expect(app.documents.windowsOf(editor)).toEqual([first]);
    expect(app.files.loose.state.has(editor)).toBe(true);
    app.files.closeWindow(first.id);
    expect(app.dialog.state?.kind).toBe('confirm');
  });

  it('fechar todas pergunta uma vez por página alterada e para no cancelar', () => {
    const app = new App();
    const changed = app.files.newLoosePage();
    app.documents.openAnother(changed);
    const clean = app.files.newLoosePage();
    changed.insert(R, { x: 100, y: 100 });
    app.files.closeAllWindows();
    // A primeira janela da página alterada fecha sem perguntar; a segunda pergunta.
    const ask = app.dialog.state;
    if (ask?.kind !== 'confirm') throw new Error('sem pergunta');
    expect(app.documents.windowsOf(changed)).toHaveLength(1);
    expect(app.documents.windowsOf(clean)).toHaveLength(1);
    ask.onNo?.();
    expect(app.documents.all()).toEqual([]);
    expect(app.files.loose.state.size).toBe(0);
  });
});

describe('visão geral (4.1)', () => {
  it('mostra o retângulo inteiro, centrado, sem os limites de zoom das janelas', () => {
    const m = overviewMap({ x: 0, y: 0, w: 10000, h: 5000 }, { width: 216, height: 116 });
    expect(m.k).toBeCloseTo(0.02);
    expect(m.x + 216 / 2 / m.k).toBeCloseTo(5000);
    expect(m.y + 116 / 2 / m.k).toBeCloseTo(2500);
  });
});
