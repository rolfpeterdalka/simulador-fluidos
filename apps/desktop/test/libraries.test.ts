import { createPage, loadDocument, pageDescription, saveTree, type TreePage, walkPages } from '@sf/document';
import { PageEditor } from '@sf/editor';
import { describe, expect, it } from 'vitest';
import { App } from '../src/app/app.ts';
import { type FileHost, type FileRef, type SymbolFolder, withExtension } from '../src/files/host.ts';
import { classObjects, emptyLibrary, itemTitle, libraryTitle, STANDARD, titleForObjects } from '../src/library/libraries.ts';
import { allItems, filterTree, userTree } from '../src/library/tree.ts';

const CYL = 'Pneu.Actuator.CYL_CONF';
const R = 'ET.Basic.Resistor';

/** Host em memória: com `inPlace`, grava no caminho (desktop); sem, como o download do navegador. */
function memoryHost(inPlace = true) {
  const disk = new Map<string, Uint8Array>();
  const host: FileHost = {
    capabilities: { backup: inPlace, folders: inPlace, inPlace },
    open: async () => undefined,
    openMany: async () => [],
    async save(bytes, suggested, kind, ref, ask) {
      const name = withExtension(suggested, kind);
      if (!inPlace) return { name };
      const path = !ask && ref?.path ? ref.path : `C:\\bib\\${name}`;
      disk.set(path, bytes);
      return { name: path.split('\\').pop() as string, path, modified: new Date() };
    },
  };
  return { host, disk };
}

function appWith(host: FileHost): App {
  const app = new App();
  (app.files as { host: FileHost }).host = host;
  return app;
}

/** Pasta de símbolos em memória, com o registro das operações. */
function memoryFolder(files: Record<string, Uint8Array>, writable = true) {
  const ops: string[] = [];
  const folder: SymbolFolder = {
    name: 'Simbolos',
    path: 'C:\\Simbolos',
    writable,
    dirs: [['Valvulas']],
    files: Object.entries(files).map(([rel, bytes]) => ({ rel: rel.split('/'), bytes })),
    write: async (rel) => void ops.push(`write ${rel.join('/')}`),
    trash: async (rel) => void ops.push(`trash ${rel.join('/')}`),
    rename: async (rel, to) => void ops.push(`rename ${rel.join('/')} -> ${to}`),
    mkdir: async (rel) => void ops.push(`mkdir ${rel.join('/')}`),
  };
  return { folder, ops };
}

const pageWith = (...classIds: string[]) => {
  const ed = new PageEditor(createPage());
  classIds.forEach((c, i) => ed.insert(c, { x: 100 + 150 * i, y: 100 }));
  return ed;
};

const titles = (app: App, id: string) => [...walkPages(app.libraries.byId(id)?.tree.root ?? emptyLibrary('').root)].map(itemTitle);

describe('bibliotecas do usuário (4.3, D114)', () => {
  it('Nova biblioteca cria o arquivo e abre a aba; colar grava de novo no mesmo arquivo', async () => {
    const { host, disk } = memoryHost();
    const app = appWith(host);
    await app.libraries.create();
    const lib = app.libraries.active;
    expect(lib?.file?.path).toBe('C:\\bib\\Biblioteca.sfdl');
    expect(app.libraries.state.state.active).toBe(lib?.id);
    expect(libraryTitle(lib!)).toBe('Biblioteca');

    app.libraries.copy({ classId: CYL });
    expect(app.clipboard.state?.objects).toHaveLength(1);
    await app.libraries.paste(lib!);
    await Promise.resolve();
    expect(titles(app, lib!.id)).toEqual([titleForObjects(classObjects(CYL))]);
    await new Promise((r) => setTimeout(r, 0));
    const saved = loadDocument(disk.get('C:\\bib\\Biblioteca.sfdl') as Uint8Array);
    expect(saved.kind === 'tree' && saved.tree.kind).toBe('library');
    expect(saved.kind === 'tree' && [...walkPages(saved.tree.root)].map((p) => pageDescription(p.page.properties))).toEqual([titles(app, lib!.id)[0]]);
    expect(lib?.modified).toBe(false);
  });

  it('subpasta, renomear, ordenar, excluir e copiar para outra biblioteca', async () => {
    const { host } = memoryHost();
    const app = appWith(host);
    await app.libraries.create();
    await app.libraries.create();
    const [a, b] = app.libraries.libraries;
    const page = pageWith(CYL, R);
    app.clipboard.set({ objects: page.copied(), pastes: 0 });
    app.clipboard.set({ objects: page.copiedOf(page.state.scene.items.map((i) => i.ident)), pastes: 0 });
    await app.libraries.paste(a!);
    app.libraries.copy({ classId: R });
    await app.libraries.paste(a!);
    expect(titles(app, a!.id)).toEqual(['Subcircuito', titleForObjects(classObjects(R))]);
    await app.libraries.newFolder(a!, [], 'Atuadores');
    await app.libraries.renameItem(a!, [0], 'Zeta');
    app.libraries.sort(a!.id);
    // Pastas antes dos símbolos, depois a ordem alfabética.
    expect(a!.tree.root.items.map((i) => (i.kind === 'folder' ? `[${i.name}]` : itemTitle(i)))).toEqual(['[Atuadores]', titleForObjects(classObjects(R)), 'Zeta']);
    await app.libraries.copyTo({ lib: a!, path: [2] }, b!);
    expect(titles(app, b!.id)).toEqual(['Zeta']);
    // A cópia não é o mesmo objeto: mudar uma não muda a outra.
    await app.libraries.renameItem(b!, [0], 'Outro');
    expect(titles(app, a!.id)).toContain('Zeta');
    await app.libraries.remove(a!, [2]);
    expect(titles(app, a!.id)).not.toContain('Zeta');
    app.libraries.rename(a!.id, 'Minha biblioteca');
    expect(libraryTitle(a!)).toBe('Minha biblioteca');
  });

  it('sem gravar no mesmo arquivo, a aba fica marcada e Fechar pergunta', async () => {
    const { host } = memoryHost(false);
    const app = appWith(host);
    const lib = app.libraries.addTree(emptyLibrary('Rascunho'), { name: 'rascunho.sfdl' });
    app.libraries.copy({ classId: R });
    await app.libraries.paste(lib);
    expect(lib.modified).toBe(true);
    expect(app.files.hasChanges).toBe(true);
    app.libraries.close(lib.id);
    const ask = app.dialog.state;
    expect(ask).toMatchObject({ kind: 'confirm', yes: 'Salvar', no: 'Não salvar' });
    if (ask?.kind === 'confirm') ask.onNo?.();
    expect(app.libraries.libraries).toHaveLength(0);
    expect(app.libraries.state.state.active).toBe(STANDARD);
  });

  it('Abrir comum de uma biblioteca abre a aba; o mesmo arquivo de novo só a ativa', () => {
    const { host } = memoryHost();
    const app = appWith(host);
    const tree = emptyLibrary('Pneumática básica');
    const ref: FileRef = { name: 'pb.sfdl', path: 'C:\\x\\pb.sfdl' };
    const bytes = saveTree(tree);
    app.files.openBytes(bytes, ref);
    app.files.openBytes(bytes, ref);
    expect(app.libraries.libraries.map(libraryTitle)).toEqual(['Pneumática básica']);
    // Não vira projeto.
    expect(app.project.project).toBeUndefined();
  });

  it('Salvar como biblioteca de símbolos: um símbolo por componente e por grupo da página', async () => {
    const { host, disk } = memoryHost();
    const app = appWith(host);
    const page = pageWith(CYL, R, R);
    const ids = page.state.scene.items.map((i) => i.ident);
    page.setSelection(ids.slice(1));
    page.groupSelection();
    await app.libraries.saveAsLibrary(page);
    const lib = app.libraries.active;
    expect(lib?.tree.root.items).toHaveLength(2);
    expect(titles(app, lib!.id)).toEqual([titleForObjects(classObjects(CYL)), 'Subcircuito']);
    expect(disk.size).toBe(1);
  });
});

describe('pastas de símbolos (4.3)', () => {
  it('cada arquivo de página é um símbolo; mudanças viram operações na pasta', async () => {
    const { host } = memoryHost();
    const app = appWith(host);
    const p = createPage();
    const { folder, ops } = memoryFolder({ 'Valvulas/5-2.sfdc': (await import('@sf/document')).savePage(p), 'lixo.sfdc': new Uint8Array([1, 2, 3]) });
    const lib = app.libraries.addFolder(folder);
    // O arquivo ilegível fica de fora, com aviso.
    expect(app.dialog.state).toMatchObject({ kind: 'confirm', title: 'Arquivos ignorados na pasta de símbolos' });
    expect(lib.tree.root.items.map((i) => i.name)).toEqual(['Valvulas']);
    expect(titles(app, lib.id)).toEqual(['5-2']);
    app.libraries.copy({ classId: R });
    await app.libraries.paste(lib, [0]);
    expect(ops.at(-1)).toMatch(/^write Valvulas\/.+\.sfdc$/);
    await app.libraries.newFolder(lib, [], 'Novos?');
    expect(ops.at(-1)).toBe('mkdir Novos_');
    await app.libraries.renameItem(lib, [lib.tree.root.items.findIndex((i) => i.name === 'Valvulas')], 'Válvulas direcionais');
    expect(ops.at(-1)).toBe('rename Valvulas -> Válvulas direcionais');
    const sym = (lib.tree.root.items.find((i) => i.kind === 'folder' && i.name === 'Válvulas direcionais') as { items: TreePage[] }).items[0] as TreePage;
    const path = [lib.tree.root.items.findIndex((i) => i.name === 'Válvulas direcionais'), 0];
    await app.libraries.remove(lib, path);
    expect(ops.at(-1)).toBe(`trash Válvulas direcionais/${sym.name}`);
    expect(lib.modified).toBe(false);
  });

  it('pasta sem permissão de escrita: cadeado e nada muda', async () => {
    const { host } = memoryHost();
    const app = appWith(host);
    const { folder, ops } = memoryFolder({}, false);
    const lib = app.libraries.addFolder(folder);
    expect(lib.readOnly).toBe(true);
    expect(app.libraries.editable).toHaveLength(0);
    app.libraries.copy({ classId: R });
    await app.libraries.paste(lib);
    await app.libraries.newFolder(lib, [], 'X');
    expect(ops).toEqual([]);
  });
});

describe('árvore mostrada (4.3)', () => {
  it('chaves por aba, busca nos ramos e todos os símbolos em ordem alfabética', () => {
    const tree = emptyLibrary('B');
    const ed = pageWith(CYL);
    tree.root.items.push({ kind: 'folder', name: 'Pasta', extra: [], properties: [], items: [{ kind: 'page', name: '', extra: [], page: { ...createPage(), objects: ed.copied() } }] });
    tree.root.items.push({ kind: 'page', name: 'beta.sfdc', extra: [], page: createPage() });
    const view = userTree('lib-9', tree.root);
    expect(view.folders[0]?.treePath).toEqual([0]);
    expect(view.items[0]).toMatchObject({ key: 'lib-9:1', title: 'beta', path: [1] });
    expect(view.folders[0]?.items[0]?.source).toEqual({ objects: ed.copied() });
    expect(allItems(view).map((i) => i.title)).toEqual(['beta', 'Símbolo']);
    expect(filterTree(view, (i) => i.title === 'beta')?.folders).toEqual([]);
  });
});
