/**
 * Janela do projeto (4.4): árvore com o nó do projeto, pastas e páginas.
 * Arrastar reordena (antes ou depois de um nó; no meio de uma pasta, para
 * dentro dela); Ctrl + setas movem o nó escolhido; duplo clique ou Enter
 * abrem a página; F2 renomeia; Del exclui. Menu de contexto do projeto, das
 * pastas e das páginas, e a pré-visualização da página escolhida.
 */
import { Checkbox, makeStyles, Menu, MenuDivider, MenuItem, MenuList, MenuPopover, mergeClasses, tokens } from '@fluentui/react-components';
import { ChevronDownRegular, ChevronRightRegular, DocumentRegular, FolderRegular, BoxRegular } from '@fluentui/react-icons';
import { pathOf, type TreeFolder, type TreeItem, type TreePage } from '@sf/document';
import { paint } from '@sf/editor';
import { type DragEvent, type KeyboardEvent, type MouseEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { themedContext } from '../app/theme.ts';
import { labelOf } from './controller.ts';

const useStyles = makeStyles({
  panel: { display: 'flex', flexDirection: 'column', height: '100%', fontSize: tokens.fontSizeBase200 },
  tree: { flexGrow: 1, overflow: 'auto', outline: 'none', padding: '4px 0' },
  row: { display: 'flex', alignItems: 'center', gap: '4px', height: '24px', paddingRight: '6px', cursor: 'default', whiteSpace: 'nowrap', userSelect: 'none' },
  selected: { background: tokens.colorNeutralBackground1Selected },
  focused: { background: tokens.colorBrandBackground2 },
  open: { fontWeight: tokens.fontWeightSemibold },
  chevron: { width: '16px', display: 'inline-flex', justifyContent: 'center', flexShrink: 0 },
  dropBefore: { boxShadow: `inset 0 2px 0 ${tokens.colorBrandStroke1}` },
  dropAfter: { boxShadow: `inset 0 -2px 0 ${tokens.colorBrandStroke1}` },
  dropInto: { outline: `2px solid ${tokens.colorBrandStroke1}`, outlineOffset: '-2px' },
  empty: { display: 'grid', placeItems: 'center', height: '100%', color: tokens.colorNeutralForeground3 },
  footer: { borderTop: `1px solid ${tokens.colorNeutralStroke2}`, padding: '2px 6px' },
  preview: { display: 'block', width: '100%', height: '180px', borderTop: `1px solid ${tokens.colorNeutralStroke2}` },
});

type Drop = { item: TreeItem; where: 'before' | 'after' | 'into' };

interface Row {
  item: TreeItem;
  depth: number;
  parent?: TreeFolder;
}

export function ProjectPanel({ app }: { app: App }) {
  const styles = useStyles();
  const project = useStore(app.project.state);
  useStore(app.documents.windows);
  const display = useStore(app.display);
  const [collapsed, setCollapsed] = useState<ReadonlySet<TreeItem>>(new Set());
  const [drop, setDrop] = useState<Drop>();
  const [menu, setMenu] = useState<{ x: number; y: number; item: TreeItem }>();
  const dragging = useRef<TreeItem | undefined>(undefined);
  const treeRef = useRef<HTMLDivElement>(null);

  if (!project) return <div className={styles.empty}>Nenhum projeto aberto</div>;
  const root = project.tree.root;
  const selected = project.selected;

  const rows: Row[] = [];
  const visit = (f: TreeFolder, depth: number) => {
    for (const item of f.items) {
      rows.push({ item, depth, parent: f });
      if (item.kind === 'folder' && !collapsed.has(item)) visit(item, depth + 1);
    }
  };
  rows.push({ item: root, depth: 0 });
  if (!collapsed.has(root)) visit(root, 1);

  const openPage = (page: TreePage) => app.files.openProjectPage(page);
  const isOpen = (item: TreeItem) => item.kind === 'page' && app.documents.windowOf(app.project.editorOf(item)) !== undefined;
  const toggle = (item: TreeItem) => {
    const next = new Set(collapsed);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    setCollapsed(next);
  };
  const select = (item: TreeItem) => app.project.select(item);

  const onKey = (e: KeyboardEvent) => {
    const i = rows.findIndex((r) => r.item === selected);
    const row = rows[i];
    if (!row) return;
    if (e.ctrlKey) {
      const dir = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'out', ArrowRight: 'in' } as const)[e.key as 'ArrowUp'];
      if (dir) {
        e.preventDefault();
        e.stopPropagation();
        app.project.step(selected, dir);
      }
      return;
    }
    const go = (k: number) => {
      const r = rows[Math.max(0, Math.min(rows.length - 1, k))];
      if (r) select(r.item);
    };
    switch (e.key) {
      case 'ArrowUp':
        go(i - 1);
        break;
      case 'ArrowDown':
        go(i + 1);
        break;
      case 'ArrowLeft':
        if (row.item.kind === 'folder' && !collapsed.has(row.item)) toggle(row.item);
        else if (row.parent) select(row.parent);
        break;
      case 'ArrowRight':
        if (row.item.kind === 'folder' && collapsed.has(row.item)) toggle(row.item);
        break;
      case 'Enter':
        if (row.item.kind === 'page') openPage(row.item);
        break;
      case 'F2':
        app.dialog.set({ kind: 'rename', item: row.item });
        break;
      case 'Delete':
        if (row.item !== root) app.files.removeNode(row.item);
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  const dropOf = (e: DragEvent, item: TreeItem): Drop | undefined => {
    const moving = dragging.current;
    if (!moving || moving === item) return undefined;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height;
    if (item === root) return { item, where: 'into' };
    if (item.kind === 'folder' && y > 0.25 && y < 0.75) return { item, where: 'into' };
    return { item, where: y < 0.5 ? 'before' : 'after' };
  };

  const onDrop = (d: Drop) => {
    const moving = dragging.current;
    dragging.current = undefined;
    setDrop(undefined);
    if (!moving) return;
    if (d.where === 'into' && d.item.kind === 'folder') {
      app.project.move(moving, d.item, d.item.items.length);
      return;
    }
    const path = pathOf(root, d.item);
    const parent = rows.find((r) => r.item === d.item)?.parent;
    if (!path || !parent) return;
    const index = (path.at(-1) as number) + (d.where === 'after' ? 1 : 0);
    app.project.move(moving, parent, index);
  };

  const menuItems = (item: TreeItem) => {
    const close = () => setMenu(undefined);
    const run = (f: () => void) => () => {
      close();
      f();
    };
    if (item.kind === 'page')
      return (
        <>
          <MenuItem onClick={run(() => openPage(item))}>Abrir</MenuItem>
          <MenuItem disabled={!isOpen(item)} onClick={run(() => app.files.closeNodeWindows(item))}>
            Fechar janelas desta página
          </MenuItem>
          <MenuDivider />
          <MenuItem onClick={run(() => app.dialog.set({ kind: 'rename', item }))}>Renomear</MenuItem>
          <MenuItem onClick={run(() => app.files.removeNode(item))}>Excluir</MenuItem>
          <MenuDivider />
          <MenuItem onClick={run(() => app.dialog.set({ kind: 'renumber', folder: app.project.targetFolder() ?? root }))}>Renumerar páginas…</MenuItem>
          <MenuItem
            onClick={run(() => {
              openPage(item);
              const editor = app.project.editorOf(item);
              app.dialog.set({ kind: 'page', editor });
            })}
          >
            Propriedades…
          </MenuItem>
        </>
      );
    return (
      <>
        <MenuItem onClick={run(() => app.files.newProjectPage())}>Nova página</MenuItem>
        <MenuItem onClick={run(() => void app.files.addExistingPage())}>Adicionar página existente…</MenuItem>
        <MenuItem
          onClick={run(() => {
            const f = app.project.addFolder();
            if (f) app.dialog.set({ kind: 'rename', item: f });
          })}
        >
          Nova pasta
        </MenuItem>
        <MenuDivider />
        <MenuItem onClick={run(() => app.files.closeNodeWindows(item))}>Fechar janelas das páginas</MenuItem>
        <MenuItem onClick={run(() => app.dialog.set({ kind: 'rename', item }))}>Renomear</MenuItem>
        {item !== root && <MenuItem onClick={run(() => app.files.removeNode(item))}>Excluir</MenuItem>}
        <MenuDivider />
        <MenuItem onClick={run(() => app.dialog.set({ kind: 'renumber', folder: item }))}>Renumerar páginas…</MenuItem>
        <MenuItem onClick={run(() => app.dialog.set({ kind: 'node', folder: item }))}>Propriedades…</MenuItem>
      </>
    );
  };

  return (
    <div className={styles.panel}>
      <div ref={treeRef} className={styles.tree} tabIndex={0} role="tree" aria-label="Árvore do projeto" onKeyDown={onKey}>
        {rows.map(({ item, depth }) => {
          const isFolder = item.kind === 'folder';
          const Icon = item === root ? BoxRegular : isFolder ? FolderRegular : DocumentRegular;
          const label = item.kind === 'page' ? labelOf(item, app.project.editorOf(item)) : item.name || (item === root ? 'Projeto' : 'Pasta');
          const d = drop?.item === item ? drop.where : undefined;
          return (
            <div
              key={rowKey(item, root)}
              role="treeitem"
              aria-selected={item === selected}
              aria-expanded={isFolder ? !collapsed.has(item) : undefined}
              className={mergeClasses(styles.row, item === selected && styles.selected, isOpen(item) && styles.open, d === 'before' && styles.dropBefore, d === 'after' && styles.dropAfter, d === 'into' && styles.dropInto)}
              style={{ paddingLeft: 4 + depth * 14 }}
              draggable={item !== root}
              onClick={() => {
                select(item);
                treeRef.current?.focus();
              }}
              onDoubleClick={() => (item.kind === 'page' ? openPage(item) : toggle(item))}
              onContextMenu={(e: MouseEvent) => {
                e.preventDefault();
                select(item);
                setMenu({ x: e.clientX, y: e.clientY, item });
              }}
              onDragStart={(e) => {
                dragging.current = item;
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', label);
              }}
              onDragEnd={() => {
                dragging.current = undefined;
                setDrop(undefined);
              }}
              onDragOver={(e) => {
                const next = dropOf(e, item);
                if (!next) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (next.item !== drop?.item || next.where !== drop?.where) setDrop(next);
              }}
              onDrop={(e) => {
                const d2 = dropOf(e, item);
                e.preventDefault();
                if (d2) onDrop(d2);
              }}
            >
              <span
                className={styles.chevron}
                onClick={(e) => {
                  if (!isFolder) return;
                  e.stopPropagation();
                  toggle(item);
                }}
              >
                {isFolder ? collapsed.has(item) ? <ChevronRightRegular /> : <ChevronDownRegular /> : null}
              </span>
              <Icon />
              <span>{label}</span>
            </div>
          );
        })}
      </div>
      {menu && (
        <Menu open onOpenChange={(_, d) => !d.open && setMenu(undefined)} positioning={{ target: virtualPoint(menu.x, menu.y), position: 'below', align: 'start' }}>
          <MenuPopover>
            <MenuList>{menuItems(menu.item)}</MenuList>
          </MenuPopover>
        </Menu>
      )}
      {display.projectPreview && selected.kind === 'page' && <Preview app={app} page={selected} />}
      <div className={styles.footer}>
        <Checkbox size="medium" label="Pré-visualização" checked={display.projectPreview} onChange={(_, d) => app.display.update({ projectPreview: !!d.checked })} />
      </div>
    </div>
  );
}

/** Chave estável de uma linha: o caminho na árvore. */
function rowKey(item: TreeItem, root: TreeFolder): string {
  return (pathOf(root, item) ?? []).join('/') || 'root';
}

/** Ponto da tela para posicionar o menu de contexto. */
function virtualPoint(x: number, y: number) {
  return { getBoundingClientRect: () => ({ x, y, left: x, top: y, right: x, bottom: y, width: 0, height: 0, toJSON: () => ({}) }) as DOMRect };
}

/** Miniatura da página escolhida na árvore (4.4). */
function Preview({ app, page }: { app: App; page: TreePage }) {
  const styles = useStyles();
  const canvas = useRef<HTMLCanvasElement>(null);
  const editor = app.project.editorOf(page);
  const state = useSyncExternalStore(editor.subscribe, () => editor.state);
  const theme = useStore(app.theme);
  useEffect(() => {
    const c = canvas.current;
    const plain = c?.getContext('2d');
    if (!c || !plain) return;
    const g = themedContext(plain, theme);
    const dpr = window.devicePixelRatio || 1;
    const size = { width: c.clientWidth, height: c.clientHeight };
    c.width = Math.max(1, Math.round(size.width * dpr));
    c.height = Math.max(1, Math.round(size.height * dpr));
    const sheet = state.sheet;
    const zoom = Math.min((size.width - 12) / Math.max(sheet.w, 1), (size.height - 12) / Math.max(sheet.h, 1));
    const view = { zoom, x: sheet.x + sheet.w / 2 - size.width / 2 / zoom, y: sheet.y + sheet.h / 2 - size.height / 2 / zoom };
    paint(g, { ...state, view, size, selection: new Set(), overlay: {} }, { dpr, connectorLabels: 'none', designations: false });
  }, [state, theme]);
  return <canvas ref={canvas} className={styles.preview} aria-label="Pré-visualização da página" />;
}
