import { commands, createComponent, createPage, savePage } from '@sf/document';
import { describe, expect, it } from 'vitest';
import { App } from '../src/app/app.ts';
import type { DesktopApi, DesktopFile, DesktopSaveRequest } from '../src/desktop/api.ts';
import { FilesController } from '../src/files/controller.ts';
import { desktopHost } from '../src/files/host.ts';

/** Ponte falsa: guarda os pedidos e responde como o processo principal. */
function fakeApi(files: Record<string, Uint8Array> = {}) {
  const calls = { open: [] as unknown[], save: [] as DesktopSaveRequest[] };
  const file = (path: string): DesktopFile | undefined => {
    const bytes = files[path];
    return bytes && { path, name: path.split(/[\\/]/).pop() as string, bytes, modified: 1_700_000_000_000 };
  };
  const api: DesktopApi = {
    setFolders: () => undefined,
    autostartProfiles: async () => [],
    templateFolders: async () => [],
    launchArgs: async () => [],
    makeShortcut: async () => false,
    wantSerialPort: () => undefined,
    opc: {
      server: async () => ({}),
      publish: async () => undefined,
      values: () => undefined,
      unpublish: () => undefined,
      onWritten: () => () => undefined,
      discover: async () => [],
      browse: async () => [],
      browseEnd: () => undefined,
      watch: async () => [],
      onValue: () => () => undefined,
      write: () => undefined,
      unwatch: () => undefined,
      nodeList: async () => undefined,
    },
    rememberTemplateFolders: () => undefined,
    pickFolder: async () => undefined,
    open: async (filters) => {
      calls.open.push(filters);
      return file(Object.keys(files)[0] ?? '');
    },
    read: async (path) => file(path),
    openMany: async () => Object.keys(files).flatMap((p) => file(p) ?? []),
    openFolder: async () => undefined,
    readFolder: async () => undefined,
    folderOp: async () => true,
    remembered: async () => ({ files: [], folders: [] }),
    remember: () => undefined,
    save: async (request) => {
      calls.save.push(request);
      const path = request.path && !request.ask ? request.path : `C:\\escolhido\\${request.suggested}`;
      return { path, name: path.split('\\').pop() as string, modified: 1_700_000_000_000 };
    },
    printers: async () => [],
    print: async () => ({ ok: true }),
    onCloseRequest: () => undefined,
    onOpenFiles: () => undefined,
    ready: () => undefined,
    close: () => undefined,
  };
  return { api, calls };
}

describe('host de arquivos do desktop (D112)', () => {
  it('abre pelos filtros do sistema, com o modelo de projeto junto do projeto', async () => {
    const { api, calls } = fakeApi({ 'C:\\circuitos\\a.sfdp': new Uint8Array([1, 2]) });
    const opened = await desktopHost(api).open(['project', 'page']);
    expect(calls.open[0]).toEqual([
      { name: 'Projeto', extensions: ['sfdp', 'sfdt'] },
      { name: 'Página de circuito', extensions: ['sfdc', 'ct'] },
    ]);
    expect(opened?.ref).toEqual({ name: 'a.sfdp', path: 'C:\\circuitos\\a.sfdp', modified: new Date(1_700_000_000_000) });
    expect([...(opened?.bytes ?? [])]).toEqual([1, 2]);
  });

  it('grava no mesmo arquivo sem perguntar; Salvar como e arquivo novo perguntam', async () => {
    const { api, calls } = fakeApi();
    const host = desktopHost(api);
    const bytes = new Uint8Array([7]);
    const ref = { name: 'b.sfdc', path: 'C:\\c\\b.sfdc' };
    expect((await host.save(bytes, 'b.sfdc', 'page', ref, false, { backup: true, verify: true }))?.path).toBe('C:\\c\\b.sfdc');
    expect(calls.save[0]).toMatchObject({ path: 'C:\\c\\b.sfdc', ask: false, suggested: 'b.sfdc', filters: [{ name: 'Página de circuito', extensions: ['sfdc'] }], backup: true, verify: true, projectFolder: false });
    await host.save(bytes, 'b.sfdc', 'page', ref, true);
    expect(calls.save[1]).toMatchObject({ path: 'C:\\c\\b.sfdc', ask: true, backup: false, verify: false });
    expect((await host.save(bytes, 'Nova', 'page'))?.name).toBe('Nova.sfdc');
    expect(calls.save[2]?.ask).toBe(true);
    expect(calls.save[2]).not.toHaveProperty('path');
  });

  it('pasta própria só para projeto ainda sem arquivo (4.8)', async () => {
    const { api, calls } = fakeApi();
    const host = desktopHost(api);
    const bytes = new Uint8Array([7]);
    await host.save(bytes, 'Prensa', 'project', undefined, true, { projectFolder: true });
    await host.save(bytes, 'Prensa', 'project', { name: 'Prensa.sfdp', path: 'C:\\p\\Prensa.sfdp' }, true, { projectFolder: true });
    await host.save(bytes, 'Página', 'page', undefined, true, { projectFolder: true });
    expect(calls.save.map((r) => [r.suggested, r.projectFolder])).toEqual([
      ['Prensa.sfdp', true],
      ['Prensa.sfdp', false],
      ['Página.sfdc', false],
    ]);
  });
});

describe('sair do aplicativo de desktop (4.2)', () => {
  const modify = (app: App) => {
    const editor = app.files.newLoosePage();
    editor.apply('Inserir', (p) => commands.addObject(p, createComponent('ET.Basic.Resistor', { ident: 'R1', x1: 0, y1: 0 })));
    return editor;
  };

  it('sem alterações, sai sem perguntar', () => {
    const app = new App();
    let done = 0;
    app.files.quit(() => done++);
    expect(done).toBe(1);
    expect(app.dialog.state).toBeUndefined();
  });

  it('pergunta por cada página avulsa alterada; "Não salvar" segue, Cancelar (sem resposta) fica', () => {
    const app = new App();
    modify(app);
    modify(app);
    let done = 0;
    app.files.quit(() => done++);
    const first = app.dialog.state;
    expect(first).toMatchObject({ kind: 'confirm', title: 'Salvar alterações', yes: 'Salvar', no: 'Não salvar' });
    expect(first?.kind === 'confirm' && first.message).toBe('Salvar as alterações na página "Página avulsa 1"?');
    if (first?.kind === 'confirm') first.onNo?.();
    const second = app.dialog.state;
    expect(second?.kind === 'confirm' && second.message).toBe('Salvar as alterações na página "Página avulsa 2"?');
    expect(done).toBe(0);
    if (second?.kind === 'confirm') second.onNo?.();
    expect(done).toBe(1);
  });

  it('abre os caminhos recebidos da linha de comando', async () => {
    const app = new App();
    const { api } = fakeApi({ 'C:\\c\\lampada.sfdc': savePage(createPage()) });
    const files = new FilesController(app, desktopHost(api));
    await files.openPaths(['C:\\c\\lampada.sfdc', 'C:\\c\\nao-existe.sfdc']);
    expect([...files.loose.state.values()].map((r) => r?.path)).toEqual(['C:\\c\\lampada.sfdc']);
  });
});
