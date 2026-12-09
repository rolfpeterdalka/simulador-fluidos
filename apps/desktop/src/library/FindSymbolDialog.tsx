/**
 * Localizar símbolo (4.3, F3): busca com as regras da janela da biblioteca
 * em todas as bibliotecas abertas. À esquerda a árvore só com os ramos que
 * têm resultados, à direita a lista alfabética; abaixo, a pré-visualização
 * do escolhido. OK ou duplo clique prendem o símbolo ao cursor e um clique
 * esquerdo o posiciona na página.
 */
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  SearchBox,
  Text,
  Tree,
  TreeItem,
  TreeItemLayout,
  type TreeItemValue,
  tokens,
} from '@fluentui/react-components';
import { type KeyboardEvent, type ReactNode, useMemo, useState } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { canInsert } from './actions.ts';
import { libraryTitle } from './libraries.ts';
import { matches } from './search.ts';
import { SymbolThumb } from './SymbolThumb.tsx';
import { allItems, allPaths, filterTree, folderOf, type LibraryFolder, type LibraryItem, standardTree, userTree } from './tree.ts';

const useStyles = makeStyles({
  panes: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', height: '300px', marginTop: '8px' },
  pane: { overflow: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium },
  row: { display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '3px 8px', cursor: 'default', userSelect: 'none', fontSize: tokens.fontSizeBase200, ':hover': { background: tokens.colorNeutralBackground1Hover } },
  chosen: { background: tokens.colorBrandBackground2, ':hover': { background: tokens.colorBrandBackground2Hover } },
  origin: { color: tokens.colorNeutralForeground3, whiteSpace: 'nowrap' },
  preview: { display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px', minHeight: '120px' },
  frame: { border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium, background: tokens.colorNeutralBackground1, color: tokens.colorNeutralForeground1, display: 'grid', placeItems: 'center', width: '120px', height: '120px' },
  hint: { color: tokens.colorNeutralForeground3 },
});

export function FindSymbolDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  const core = useStore(app.core.state);
  const libs = useStore(app.libraries.state);
  const view = useStore(app.display, (s) => s.library);
  const [query, setQuery] = useState('');
  const [fuzzy, setFuzzy] = useState(view.fuzzy);
  const [chosen, setChosen] = useState<string>();
  const [open, setOpen] = useState<ReadonlySet<TreeItemValue>>(new Set());

  /** Uma raiz por biblioteca aberta, a padrão primeiro. */
  const roots = useMemo<{ root: LibraryFolder; origin: string }[]>(() => {
    const std = standardTree(core.classes);
    return [
      { root: { ...std, name: 'Biblioteca padrão', path: 'std:' }, origin: 'Padrão' },
      ...libs.libraries.map((l) => {
        const t = userTree(l.id, l.tree.root);
        return { root: { ...t, name: libraryTitle(l) }, origin: libraryTitle(l) };
      }),
    ];
  }, [core.classes, libs]);

  const searching = query.trim() !== '';
  const results = useMemo(
    () =>
      roots.flatMap(({ root, origin }) => {
        const r = searching ? filterTree(root, (i) => matches(query, `${i.title} ${i.search}`, fuzzy)) : root;
        return r ? [{ root: r, origin }] : [];
      }),
    [roots, searching, query, fuzzy],
  );
  const list = useMemo(
    () =>
      results
        // Na padrão, a tecnologia distingue títulos iguais (válvulas pneumáticas e hidráulicas).
        .flatMap(({ root, origin }) => allItems(root).map((item) => ({ item, origin: item.classId ? (folderOf(item.classId)[0] ?? origin) : origin })))
        .sort((a, b) => a.item.title.localeCompare(b.item.title, 'pt', { numeric: true }) || a.origin.localeCompare(b.origin, 'pt')),
    [results],
  );
  const current = list.find((e) => e.item.key === chosen)?.item ?? (searching ? list[0]?.item : undefined);
  const openItems: ReadonlySet<TreeItemValue> = searching ? new Set(results.flatMap(({ root }) => [root.path, ...allPaths(root)])) : open;
  const insertable = canInsert(app);

  const choose = (item: LibraryItem | undefined = current) => {
    const ed = app.editor;
    if (!item || !ed || !insertable) return;
    onClose();
    ed.startPlacing(item.source);
  };

  const step = (d: number) => {
    if (!list.length) return;
    const i = list.findIndex((e) => e.item.key === current?.key);
    const next = list[Math.max(0, Math.min(list.length - 1, i + d))];
    if (next) setChosen(next.item.key);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') step(1);
    else if (e.key === 'ArrowUp') step(-1);
    else if (e.key === 'Enter') choose();
    else return;
    e.preventDefault();
  };

  const leaf = (item: LibraryItem) => (
    <TreeItem key={item.key} itemType="leaf" value={item.key} onClick={() => setChosen(item.key)} onDoubleClick={() => choose(item)}>
      <TreeItemLayout className={item.key === current?.key ? styles.chosen : undefined}>{item.title}</TreeItemLayout>
    </TreeItem>
  );
  const branch = (folder: LibraryFolder): ReactNode => (
    <TreeItem key={folder.path} itemType="branch" value={folder.path}>
      <TreeItemLayout>{folder.name}</TreeItemLayout>
      <Tree>
        {folder.folders.map(branch)}
        {folder.items.map(leaf)}
      </Tree>
    </TreeItem>
  );

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 760, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Localizar símbolo</DialogTitle>
          <DialogContent>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <SearchBox
                style={{ flexGrow: 1, maxWidth: 'none' }}
                placeholder="Termos separados por espaço ou vírgula"
                value={query}
                autoFocus
                onChange={(_, d) => {
                  setQuery(d.value);
                  setChosen(undefined);
                }}
                onKeyDown={onKey}
              />
              <Checkbox label="Busca aproximada" checked={fuzzy} onChange={(_, d) => setFuzzy(Boolean(d.checked))} />
            </div>
            <div className={styles.panes}>
              <div className={styles.pane}>
                <Tree aria-label="Resultados por biblioteca" size="small" openItems={openItems} onOpenChange={(_, d) => !searching && setOpen(new Set(d.openItems))}>
                  {results.map(({ root }) => (
                    <TreeItem key={root.path} itemType="branch" value={root.path}>
                      <TreeItemLayout>{root.name}</TreeItemLayout>
                      <Tree>
                        {root.folders.map(branch)}
                        {root.items.map(leaf)}
                      </Tree>
                    </TreeItem>
                  ))}
                </Tree>
              </div>
              <div className={styles.pane} role="listbox" aria-label="Resultados em ordem alfabética">
                {list.map(({ item, origin }) => (
                  <div
                    key={item.key}
                    role="option"
                    aria-selected={item.key === current?.key}
                    className={`${styles.row} ${item.key === current?.key ? styles.chosen : ''}`}
                    onClick={() => setChosen(item.key)}
                    onDoubleClick={() => choose(item)}
                  >
                    <span>{item.title}</span>
                    <span className={styles.origin}>{origin}</span>
                  </div>
                ))}
                {searching && !list.length && <div className={styles.row}>Nenhum símbolo encontrado.</div>}
              </div>
            </div>
            <div className={styles.preview}>
              <div className={styles.frame}>{current && <SymbolThumb key={current.key} classId={current.classId} page={current.page} size={110} />}</div>
              <div>
                {current && <Text weight="semibold">{current.title}</Text>}
                {current?.classId && <div className={styles.hint}>{current.classId}</div>}
                {!insertable && <div className={styles.hint}>Abra uma página em edição para posicionar o símbolo.</div>}
                {insertable && current && <div className={styles.hint}>OK prende o símbolo ao cursor; um clique na página o posiciona (Esc desiste).</div>}
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" disabled={!current || !insertable} onClick={() => choose()}>
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
