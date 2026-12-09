/** Usar um modelo e guardar o documento atual como modelo (7.3). */
import { createPage, drawingFrameOf, drawingSizeMm, pageDescription, saveTree, savePage, setDrawingFrame, setDrawingSize } from '@sf/document';
import { readReport, readTable } from '@sf/editor';
import type { App } from '../app/app.ts';
import { blockTemplateBytes, readReportTemplate, readTableTemplate, type TemplateKind } from './templates.ts';

/** Usa o modelo: projeto e página novos, quadro na página ativa, relatório e tabela inseridos. Devolve o erro. */
export function applyTemplate(app: App, kind: TemplateKind, name: string, bytes: Uint8Array): string | undefined {
  const editor = app.editor;
  switch (kind) {
    case 'project':
      app.files.openBytes(bytes, { name: name.endsWith('.sfdt') ? name : `${name}.sfdt` });
      return undefined;
    case 'page':
    case 'exercise':
      app.files.openPageTemplate(bytes, name);
      return undefined;
    case 'frame': {
      if (!editor) return 'Abra uma página para receber o quadro.';
      const got = app.files.frameFromBytes(bytes, name);
      if (got) editor.setPageProperties({ frame: { ...got.frame, inherit: false }, size: got.size });
      return undefined;
    }
    case 'report': {
      if (!editor) return 'Abra uma página para receber o relatório.';
      const model = readReportTemplate(bytes);
      if (!model) return `${name}: não é um modelo de relatório.`;
      app.dialog.set({ kind: 'report', editor, model });
      return undefined;
    }
    case 'table': {
      if (!editor) return 'Abra uma página para receber a tabela.';
      const model = readTableTemplate(bytes);
      if (!model) return `${name}: não é um modelo de tabela.`;
      app.dialog.set({ kind: 'table', editor, model });
      return undefined;
    }
  }
}

/** O documento atual como modelo do tipo: os bytes e um nome sugerido, ou o motivo de não haver. */
export function captureTemplate(app: App, kind: TemplateKind): { name: string; bytes: Uint8Array } | { error: string } {
  const compress = app.settings.value.save.compress;
  const editor = app.editor;
  switch (kind) {
    case 'project': {
      const tree = app.project.snapshot();
      if (!tree) return { error: 'Não há projeto aberto.' };
      return { name: tree.root.name || 'Projeto', bytes: saveTree({ ...tree, kind: 'project-template' }, { compress }) };
    }
    case 'page':
    case 'exercise': {
      if (!editor) return { error: 'Não há página aberta.' };
      const page = editor.state.page;
      return { name: pageDescription(page.properties) || 'Página', bytes: savePage(page, { compress }) };
    }
    case 'frame': {
      if (!editor) return { error: 'Não há página aberta.' };
      const frame = drawingFrameOf(editor.state.page.properties);
      if (frame.inherit || (!frame.spec && !frame.objects)) return { error: 'A página ativa não tem quadro próprio.' };
      const page = createPage();
      const size = drawingSizeMm(editor.state.page.properties);
      setDrawingFrame(page.properties, { ...frame, inherit: false });
      setDrawingSize(page.properties, size.width, size.height);
      return { name: frame.spec?.name || 'Quadro', bytes: savePage(page, { compress, asFrame: true }) };
    }
    case 'report':
    case 'table': {
      if (!editor) return { error: 'Não há página aberta.' };
      const sel = [...editor.state.selection];
      const item = sel.length === 1 ? editor.itemOf(sel[0] as string) : undefined;
      const obj = item?.kind === 'group' ? item.object : undefined;
      if (kind === 'report') {
        const m = obj && readReport(obj);
        return m ? { name: m.name || 'Relatório', bytes: blockTemplateBytes('report', m) } : { error: 'Escolha um relatório na página.' };
      }
      const m = obj && readTable(obj);
      return m ? { name: 'Tabela', bytes: blockTemplateBytes('table', m) } : { error: 'Escolha uma tabela na página.' };
    }
  }
}
