/**
 * Janela da biblioteca (4.3, D114): uma aba por biblioteca aberta (cadeado
 * nas que não se modificam), busca com a opção aproximada, árvore ou ícones
 * em três tamanhos, todos os símbolos numa lista só, menu de contexto,
 * arrastar para a página e duplo clique para inserir no centro da vista.
 */
import {
  Checkbox,
  makeStyles,
  Menu,
  MenuDivider,
  MenuItem,
  MenuItemCheckbox,
  MenuItemRadio,
  MenuList,
  MenuPopover,
  MenuTrigger,
  SearchBox,
  Spinner,
  Tab,
  TabList,
  Tree,
  TreeItem,
  TreeItemLayout,
  type TreeItemValue,
  tokens,
} from '@fluentui/react-components';
import { BookRegular, CheckmarkCircleFilled, ChevronDownRegular, ChevronRightRegular, DismissCircleFilled, FolderRegular, LockClosedRegular, LockOpenRegular } from '@fluentui/react-icons';
import { flip } from '../profile/controller.ts';
import { type DragEvent, type KeyboardEvent, type MouseEvent, type ReactNode, useMemo, useState } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import type { LibraryView } from '../settings/settings.ts';
import { confirmRemove, insertAtCenter, promptNewFolder, promptRenameItem, promptRenameLibrary } from './actions.ts';
import { libraryTitle, STANDARD, type UserLibrary } from './libraries.ts';
import { matches } from './search.ts';
import { SymbolThumb } from './SymbolThumb.tsx';
import { allItems, allPaths, filterTree, folderOf, type LibraryFolder, type LibraryItem, standardTree, userTree } from './tree.ts';
import { techVisible } from '../app/edition.ts';

/** Pastas de uma classe na biblioteca padrão, da mais alta à mais funda ("Pneumática", "Pneumática/Válvulas"...). */
const foldersOf = (classId: string): string[] => folderOf(classId).map((_, i, all) => all.slice(0, i + 1).join('/'));

/** Tipo MIME do arrasto de um símbolo da biblioteca para a página; o conteúdo fica em `app.libraries.dragging`. */
export const DRAG_SYMBOL = 'application/x-sf-symbol';

/** Lado da miniatura, em pixels CSS, por modo de vista e tamanho (4.3). */
const ICON_PX: Record<LibraryView['mode'], Record<LibraryView['iconSize'], number>> = {
  tree: { small: 22, medium: 34, large: 50 },
  icons: { small: 34, medium: 52, large: 76 },
};

const useStyles = makeStyles({
  panel: { display: 'flex', flexDirection: 'column', height: '100%', background: tokens.colorNeutralBackground1 },
  tabs: { overflowX: 'auto', overflowY: 'hidden', flexShrink: 0, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  search: { padding: '6px', display: 'flex', flexDirection: 'column', gap: '2px' },
  body: { overflowY: 'auto', flexGrow: 1, outline: 'none' },
  empty: { display: 'block', padding: '12px', color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  group: { display: 'flex', alignItems: 'center', gap: '4px', height: '26px', cursor: 'default', userSelect: 'none', fontSize: tokens.fontSizeBase200, ':hover': { background: tokens.colorNeutralBackground1Hover } },
  grid: { display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '2px 6px 6px' },
  tile: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '2px',
    padding: '4px',
    borderRadius: tokens.borderRadiusMedium,
    cursor: 'grab',
    fontSize: tokens.fontSizeBase100,
    lineHeight: tokens.lineHeightBase100,
    textAlign: 'center',
    outline: 'none',
    ':hover': { background: tokens.colorNeutralBackground1Hover },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` },
  },
  caption: { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', wordBreak: 'break-word' },
  tabLabel: { whiteSpace: 'nowrap' },
});

/** Ponto da tela para posicionar o menu de contexto. */
function virtualPoint(x: number, y: number) {
  return { getBoundingClientRect: () => ({ x, y, left: x, top: y, right: x, bottom: y, width: 0, height: 0, toJSON: () => ({}) }) as DOMRect };
}

/** Alvo do menu de contexto: um símbolo, uma pasta, o fundo da janela ou uma aba (sem biblioteca: a padrão). */
type MenuTarget = { item: LibraryItem } | { folder: LibraryFolder } | { background: true } | { tab: UserLibrary | undefined };

export function LibraryPanel({ app }: { app: App }) {
  const styles = useStyles();
  const core = useStore(app.core.state);
  const libs = useStore(app.libraries.state);
  const view = useStore(app.display, (s) => s.library);
  const clip = useStore(app.clipboard);
  const [query, setQuery] = useState('');
  const [opened, setOpened] = useState<Record<string, ReadonlySet<TreeItemValue>>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; target: MenuTarget }>();

  const profile = useStore(app.profiles.active);
  const config = useStore(app.profiles.configMode);
  const showAll = useStore(app.profiles.showAll);
  // Biblioteca visível do perfil (7.2); no modo de configuração aparece tudo, com as caixas (7.1).
  const techs = useStore(app.technologies);
  const fullStandard = useMemo(() => standardTree(core.classes), [core.classes]);
  // Tecnologias ativas (1.4) e perfil.
  const standard = useMemo(() => filterTree(fullStandard, (i) => !i.classId || (techVisible(techs, foldersOf(i.classId)) && app.profiles.libraryVisible(i.classId, foldersOf(i.classId)))) ?? { ...fullStandard, folders: [], items: [] }, [fullStandard, profile, config, showAll, techs, app]);
  const shownInProfile = (key: string, classId?: string): boolean => {
    const l = profile.library;
    if (!profile.categories.library.saved) return true;
    if (classId) return (!l.only || l.only.includes(classId)) && !l.hidden.includes(classId);
    return !l.hidden.includes(key);
  };
  const flipVisible = (key: string, classId?: string) => {
    const visible = shownInProfile(key, classId);
    app.profiles.toggle((p) => ({
      ...p,
      categories: { ...p.categories, library: { ...p.categories.library, saved: true } },
      library: { ...p.library, hidden: flip(p.library.hidden, key, visible), ...(p.library.only && classId && !visible ? { only: [...p.library.only.filter((c) => c !== classId), classId] } : {}) },
    }));
  };
  /** Caixa do modo de configuração: marca verde visível, cruz vermelha oculto (7.1). */
  const visibility = (key: string, classId?: string): ReactNode => {
    if (!config || lib) return undefined;
    const on = shownInProfile(key, classId);
    return (
      <span
        role="checkbox"
        aria-checked={on}
        aria-label={on ? 'Visível no perfil' : 'Oculto no perfil'}
        title={on ? 'Visível no perfil: clique para ocultar' : 'Oculto no perfil: clique para mostrar'}
        style={{ cursor: 'pointer', color: on ? tokens.colorPaletteGreenForeground1 : tokens.colorPaletteRedForeground1, display: 'inline-flex', marginRight: 4 }}
        onClick={(e) => {
          e.stopPropagation();
          flipVisible(key, classId);
        }}
      >
        {on ? <CheckmarkCircleFilled /> : <DismissCircleFilled />}
      </span>
    );
  };
  const activeId = libs.active;
  const lib = libs.libraries.find((l) => l.id === activeId);
  // A árvore do usuário muda no lugar: a revisão refaz a vista.
  const tree = useMemo(() => (lib ? userTree(lib.id, lib.tree.root) : standard), [lib, standard, libs.revision]);
  const searching = query.trim() !== '';
  const shown = useMemo(() => (searching ? filterTree(tree, (i) => matches(query, `${i.title} ${i.search}`, view.fuzzy)) : tree), [tree, searching, query, view.fuzzy]);
  const openSet: ReadonlySet<TreeItemValue> = searching && shown ? new Set(allPaths(shown)) : (opened[activeId] ?? new Set());
  const editable = lib !== undefined && !lib.readOnly;
  const mode = view.mode === 'icons' ? 'icons' : 'tree';
  const px = ICON_PX[mode][view.iconSize] ?? ICON_PX[mode].small;

  const setView = (patch: Partial<LibraryView>) => app.display.update({ library: { ...view, ...patch } });
  const setOpen = (next: ReadonlySet<TreeItemValue>) => setOpened((o) => ({ ...o, [activeId]: next }));
  const toggle = (path: string) => {
    if (searching) return;
    const next = new Set(openSet);
    if (!next.delete(path)) next.add(path);
    setOpen(next);
  };
  const openMenu = (e: MouseEvent, target: MenuTarget) => {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX, y: e.clientY, target });
  };

  /** Arrastar para a página (4.3): a página lê a fonte em `app.libraries.dragging`. */
  const itemProps = (item: LibraryItem) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(DRAG_SYMBOL, item.key);
      e.dataTransfer.effectAllowed = 'copy';
      app.libraries.dragging = item.source;
    },
    onDragEnd: () => {
      app.libraries.dragging = undefined;
      app.editor?.previewInsert(undefined);
    },
    onDoubleClick: () => insertAtCenter(app, item.source),
    onContextMenu: (e: MouseEvent) => openMenu(e, { item }),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') insertAtCenter(app, item.source);
      else if (lib && editable && item.path && e.key === 'F2') promptRenameItem(app, lib, item.path);
      else if (lib && editable && item.path && e.key === 'Delete') confirmRemove(app, lib, item.path);
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
  });

  const thumb = (item: LibraryItem) => <SymbolThumb classId={item.classId} page={item.page} size={px} />;

  const leaf = (item: LibraryItem) => (
    <TreeItem key={item.key} itemType="leaf" value={item.key} {...itemProps(item)}>
      <TreeItemLayout title={item.classId ?? item.title} iconBefore={thumb(item)} style={{ minHeight: px + 4 }}>
        {visibility(item.key, item.classId)}
        {item.title}
      </TreeItemLayout>
    </TreeItem>
  );

  const branch = (folder: LibraryFolder): ReactNode => (
    <TreeItem key={folder.path} itemType="branch" value={folder.path} onContextMenu={(e: MouseEvent) => openMenu(e, { folder })}>
      <TreeItemLayout iconBefore={lib ? <FolderRegular /> : undefined}>
        {visibility(`pasta:${folder.path}`)}
        {folder.name}
      </TreeItemLayout>
      <Tree>
        {folder.folders.map(branch)}
        {folder.items.map(leaf)}
      </Tree>
    </TreeItem>
  );

  const tile = (item: LibraryItem) => (
    <div key={item.key} className={styles.tile} style={{ width: px + 26 }} tabIndex={0} role="button" title={item.classId ?? item.title} aria-label={item.title} {...itemProps(item)}>
      {thumb(item)}
      <span className={styles.caption}>
        {visibility(item.key, item.classId)}
        {item.title}
      </span>
    </div>
  );

  const iconGroup = (folder: LibraryFolder, depth: number): ReactNode => {
    const open = openSet.has(folder.path);
    return (
      <div key={folder.path}>
        <div className={styles.group} style={{ paddingLeft: 4 + depth * 14 }} role="button" aria-expanded={open} onClick={() => toggle(folder.path)} onContextMenu={(e) => openMenu(e, { folder })}>
          {open ? <ChevronDownRegular /> : <ChevronRightRegular />}
          {visibility(`pasta:${folder.path}`)}
          {folder.name}
        </div>
        {open && (
          <>
            {folder.folders.map((f) => iconGroup(f, depth + 1))}
            {folder.items.length > 0 && (
              <div className={styles.grid} style={{ paddingLeft: 6 + (depth + 1) * 14 }}>
                {folder.items.map(tile)}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const body = (): ReactNode => {
    if (!lib && core.status === 'loading') return <Spinner size="tiny" label="Carregando o núcleo" />;
    if (!lib && core.status === 'error') return <span className={styles.empty}>Núcleo indisponível: {core.error}</span>;
    if (!shown || (!shown.folders.length && !shown.items.length))
      return <span className={styles.empty}>{searching ? 'Nenhum símbolo encontrado.' : editable ? 'Biblioteca vazia. Cole um símbolo copiado da página ou adicione símbolos de arquivos pelo menu de contexto.' : 'Biblioteca vazia.'}</span>;
    if (view.flat) {
      const items = allItems(shown);
      return mode === 'icons' ? (
        <div className={styles.grid}>{items.map(tile)}</div>
      ) : (
        <Tree aria-label="Biblioteca" size="small">
          {items.map(leaf)}
        </Tree>
      );
    }
    if (mode === 'icons')
      return (
        <>
          {shown.folders.map((f) => iconGroup(f, 0))}
          {shown.items.length > 0 && <div className={styles.grid}>{shown.items.map(tile)}</div>}
        </>
      );
    return (
      <Tree aria-label="Biblioteca" size="small" openItems={openSet} onOpenChange={(_, d) => !searching && setOpen(new Set(d.openItems))}>
        {shown.folders.map(branch)}
        {shown.items.map(leaf)}
      </Tree>
    );
  };

  const viewItems = (
    <>
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <MenuItem>Modo de vista</MenuItem>
        </MenuTrigger>
        <MenuPopover>
          <MenuList checkedValues={{ mode: [mode] }} onCheckedValueChange={(_, d) => setView({ mode: d.checkedItems[0] === 'icons' ? 'icons' : 'tree' })}>
            <MenuItemRadio name="mode" value="tree">
              Árvore
            </MenuItemRadio>
            <MenuItemRadio name="mode" value="icons">
              Ícones
            </MenuItemRadio>
          </MenuList>
        </MenuPopover>
      </Menu>
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <MenuItem>Tamanho dos ícones</MenuItem>
        </MenuTrigger>
        <MenuPopover>
          <MenuList checkedValues={{ size: [view.iconSize] }} onCheckedValueChange={(_, d) => setView({ iconSize: (d.checkedItems[0] as LibraryView['iconSize'] | undefined) ?? 'small' })}>
            <MenuItemRadio name="size" value="small">
              Pequeno
            </MenuItemRadio>
            <MenuItemRadio name="size" value="medium">
              Médio
            </MenuItemRadio>
            <MenuItemRadio name="size" value="large">
              Grande
            </MenuItemRadio>
          </MenuList>
        </MenuPopover>
      </Menu>
      <MenuItemCheckbox name="flat" value="flat">
        Mostrar todos os símbolos
      </MenuItemCheckbox>
      <MenuItem disabled={view.flat} onClick={() => setOpen(new Set(allPaths(tree)))}>
        Expandir tudo
      </MenuItem>
      <MenuItem disabled={view.flat} onClick={() => setOpen(new Set())}>
        Recolher tudo
      </MenuItem>
    </>
  );

  /** Bibliotecas que podem receber o símbolo, fora a atual. */
  const targets = libs.libraries.filter((l) => !l.readOnly && l !== lib);
  const copyTo = (run: (target: UserLibrary) => void) =>
    targets.length > 0 && (
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <MenuItem>Copiar para</MenuItem>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            {targets.map((t) => (
              <MenuItem key={t.id} onClick={() => run(t)}>
                {libraryTitle(t)}
              </MenuItem>
            ))}
          </MenuList>
        </MenuPopover>
      </Menu>
    );

  const folderItems = (path: number[], isRoot: boolean) =>
    lib &&
    editable && (
      <>
        <MenuItem disabled={!clip?.objects.length} onClick={() => void app.libraries.paste(lib, path)}>
          Colar
        </MenuItem>
        <MenuItem onClick={() => void app.libraries.addFromFiles(lib, path)}>Adicionar símbolos de arquivos…</MenuItem>
        <MenuItem onClick={() => promptNewFolder(app, lib, path)}>Nova subpasta…</MenuItem>
        {!isRoot && (
          <>
            <MenuItem onClick={() => promptRenameItem(app, lib, path)}>Renomear…</MenuItem>
            <MenuItem onClick={() => confirmRemove(app, lib, path)}>Excluir</MenuItem>
          </>
        )}
        <MenuDivider />
      </>
    );

  const menuItems = (target: MenuTarget): ReactNode => {
    if ('tab' in target) {
      const t = target.tab;
      if (!t) return <MenuItem disabled>Biblioteca padrão: não se modifica</MenuItem>;
      return (
        <>
          <MenuItem disabled={t.kind !== 'file' || t.readOnly} onClick={() => promptRenameLibrary(app, t, libraryTitle(t))}>
            Renomear…
          </MenuItem>
          <MenuItem disabled={t.kind !== 'file' || t.readOnly} onClick={() => app.libraries.sort(t.id)}>
            Ordenar alfabeticamente
          </MenuItem>
          {t.kind === 'file' && <MenuItem onClick={() => void app.libraries.saveAs(t)}>Salvar como…</MenuItem>}
          <MenuDivider />
          <MenuItem onClick={() => app.libraries.close(t.id)}>Fechar</MenuItem>
        </>
      );
    }
    if ('item' in target) {
      const { item } = target;
      const path = item.path;
      return (
        <>
          <MenuItem onClick={() => insertAtCenter(app, item.source)}>Inserir na página</MenuItem>
          <MenuItem onClick={() => app.libraries.copy(item.source)}>Copiar</MenuItem>
          {item.classId && <MenuItem onClick={() => app.help.set(`classe:${item.classId}`)}>Descrição do componente</MenuItem>}
          {copyTo((t) => void app.libraries.copyTo(lib && path ? { lib, path } : item.source, t))}
          {lib && editable && path && (
            <>
              <MenuItem onClick={() => promptRenameItem(app, lib, path)}>Renomear…</MenuItem>
              <MenuItem onClick={() => confirmRemove(app, lib, path)}>Excluir</MenuItem>
            </>
          )}
          <MenuDivider />
          {viewItems}
        </>
      );
    }
    if ('folder' in target) {
      const { folder } = target;
      const path = folder.treePath;
      return (
        <>
          {path && folderItems(path, path.length === 0)}
          {lib && path && path.length > 0 && copyTo((t) => void app.libraries.copyTo({ lib, path }, t))}
          {viewItems}
        </>
      );
    }
    return (
      <>
        {folderItems([], true)}
        {viewItems}
      </>
    );
  };

  return (
    <div className={styles.panel}>
      <div className={styles.tabs}>
        <TabList size="small" selectedValue={activeId} onTabSelect={(_, d) => app.libraries.activate(String(d.value))}>
          <Tab value={STANDARD} icon={config ? <LockOpenRegular /> : <LockClosedRegular />} title={config ? 'Biblioteca padrão: modo de configuração' : 'Biblioteca padrão: não se modifica'} onContextMenu={(e: MouseEvent) => openMenu(e, { tab: undefined })}>
            <span className={styles.tabLabel}>Padrão</span>
          </Tab>
          {libs.libraries.map((l) => (
            <Tab
              key={l.id}
              value={l.id}
              icon={l.readOnly ? <LockClosedRegular /> : l.kind === 'folder' ? <FolderRegular /> : <BookRegular />}
              title={`${l.file?.path ?? l.folder?.path ?? libraryTitle(l)}${l.readOnly ? ' (só leitura)' : ''}`}
              onContextMenu={(e: MouseEvent) => {
                app.libraries.activate(l.id);
                openMenu(e, { tab: l });
              }}
            >
              <span className={styles.tabLabel}>
                {libraryTitle(l)}
                {l.modified ? ' *' : ''}
              </span>
            </Tab>
          ))}
        </TabList>
      </div>
      <div className={styles.search}>
        <SearchBox size="small" placeholder="Buscar símbolo" value={query} onChange={(_, d) => setQuery(d.value)} />
        <Checkbox size="medium" label="Busca aproximada" checked={view.fuzzy} onChange={(_, d) => setView({ fuzzy: Boolean(d.checked) })} />
      </div>
      <div className={styles.body} onContextMenu={(e) => openMenu(e, { background: true })}>
        {body()}
      </div>
      {menu && (
        <Menu open onOpenChange={(_, d) => !d.open && setMenu(undefined)} positioning={{ target: virtualPoint(menu.x, menu.y), position: 'below', align: 'start' }}>
          <MenuPopover>
            <MenuList checkedValues={{ flat: view.flat ? ['flat'] : [] }} onCheckedValueChange={(_, d) => d.name === 'flat' && setView({ flat: d.checkedItems.includes('flat') })}>
              {menuItems(menu.target)}
            </MenuList>
          </MenuPopover>
        </Menu>
      )}
    </div>
  );
}
