/**
 * Gerenciar modelos (7.3): o tipo nas abas; à esquerda a árvore de pastas
 * (pessoais e apontadas no disco), à direita os modelos da pasta. Pastas e
 * modelos se movem arrastando para outra pasta ou pelo "Mover para".
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Input, makeStyles, MessageBar, MessageBarBody, Select, Tab, TabList, tokens } from '@fluentui/react-components';
import { ArrowDownloadRegular, ArrowUploadRegular, DeleteRegular, FolderAddRegular, FolderLinkRegular, FolderRegular, RenameRegular, SaveRegular } from '@fluentui/react-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { desktopApi } from '../desktop/api.ts';
import { openAnyFile, saveAnyFile } from '../files/any.ts';
import { captureTemplate, applyTemplate } from './actions.ts';
import { extensionOf, fromBase64, PERSONAL, TEMPLATE_KINDS, type TemplateEntry, type TemplateFolder, type TemplateKind } from './templates.ts';

const useStyles = makeStyles({
  body: { display: 'grid', gridTemplateColumns: '240px 1fr', gap: '10px', height: '380px', marginTop: '8px' },
  pane: { border: `1px solid ${tokens.colorNeutralStroke2}`, overflowY: 'auto', padding: '4px 0' },
  row: { display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 6px', cursor: 'pointer', userSelect: 'none', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  chosen: { backgroundColor: tokens.colorNeutralBackground1Selected },
  drop: { outline: `2px dashed ${tokens.colorBrandStroke1}` },
  bar: { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' },
  disk: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
});

type Drag = { folder: string } | { item: string } | undefined;

export function TemplatesDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  const t = app.templates;
  const state = useStore(t.state);
  const desktop = desktopApi();
  const [kind, setKind] = useState<TemplateKind>('page');
  const [folder, setFolder] = useState(PERSONAL);
  const [item, setItem] = useState<string | undefined>();
  const [naming, setNaming] = useState<{ what: 'folder' | 'item' | 'new-folder' | 'save'; value: string } | undefined>();
  const [message, setMessage] = useState<{ text: string; error?: boolean } | undefined>();
  const [diskFiles, setDiskFiles] = useState<TemplateEntry[]>([]);
  const [drag, setDrag] = useState<Drag>();
  const [over, setOver] = useState<string | undefined>();
  const current = t.folder(folder) ?? t.folder(PERSONAL);
  const ext = extensionOf(kind);

  // Pastas do disco: liberadas pelo processo principal ao abrir o diálogo; lidas a cada visita.
  useEffect(() => {
    void desktop?.templateFolders();
  }, [desktop]);
  const readDisk = useCallback(async () => {
    if (!current?.disk || !desktop) return setDiskFiles([]);
    const f = await desktop.readFolder(current.disk, [ext.slice(1)]);
    setDiskFiles(
      (f?.files ?? [])
        .map((x) => ({ id: `disco:${x.rel.join('/')}`, name: x.rel.join(' / ').replace(new RegExp(`\\${ext}$`, 'i'), ''), kind, folder: current.id, path: x.rel.join('/'), bytes: x.bytes }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt')),
    );
  }, [current, desktop, ext, kind]);
  useEffect(() => {
    void readDisk();
  }, [readDisk]);

  const entries: (TemplateEntry & { bytes?: Uint8Array })[] = current?.disk ? diskFiles : t.stored(folder, kind);
  const chosen = entries.find((e) => e.id === item);
  const bytesOf = (e: TemplateEntry & { bytes?: Uint8Array }) => e.bytes ?? (e.stored ? fromBase64(e.stored.data) : undefined);
  const fail = (text: string | undefined) => text && setMessage({ text, error: true });
  const remember = () => desktop?.rememberTemplateFolders(t.diskFolders());

  const flat = useMemo(() => {
    const out: { f: TemplateFolder; depth: number }[] = [];
    const walk = (parent: string | undefined, depth: number) => {
      for (const f of state.folders.filter((x) => x.parent === parent).sort((a, b) => (a.id === PERSONAL ? -1 : b.id === PERSONAL ? 1 : a.name.localeCompare(b.name, 'pt')))) {
        out.push({ f, depth });
        walk(f.id, depth + 1);
      }
    };
    walk(undefined, 0);
    return out;
  }, [state.folders]);

  const use = () => {
    if (!chosen) return;
    const bytes = bytesOf(chosen);
    if (!bytes) return;
    const err = applyTemplate(app, kind, chosen.name, bytes);
    if (err) fail(err);
    else onClose();
  };

  /** Grava bytes como modelo na pasta escolhida (pessoal ou do disco). */
  const store = async (name: string, bytes: Uint8Array) => {
    if (current?.disk) {
      const safe = name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Modelo';
      const ok = await desktop?.folderOp({ op: 'write', root: current.disk, rel: [`${safe}${ext}`], bytes });
      if (!ok) return fail('Não foi possível gravar na pasta.');
      await readDisk();
    } else {
      const err = t.addTemplate(folder, kind, name, bytes);
      if (err) return fail(err);
    }
    setMessage({ text: `Modelo "${name}" guardado.` });
  };

  const saveCurrent = (name: string) => {
    const got = captureTemplate(app, kind);
    if ('error' in got) return fail(got.error);
    void store(name || got.name, got.bytes);
  };

  const finishNaming = () => {
    if (!naming) return;
    const v = naming.value.trim();
    setNaming(undefined);
    if (!v) return;
    if (naming.what === 'new-folder') {
      const id = t.addFolder(current?.disk ? undefined : folder, v);
      if (typeof id === 'string') setFolder(id);
      else fail(id.error);
    } else if (naming.what === 'folder') t.renameFolder(folder, v);
    else if (naming.what === 'save') saveCurrent(v);
    else if (chosen?.stored) t.renameTemplate(chosen.id, v);
    else if (chosen?.path && current?.disk) {
      void desktop?.folderOp({ op: 'rename', root: current.disk, rel: chosen.path.split('/'), to: `${v}${ext}` }).then((ok) => (ok ? readDisk() : fail('Não foi possível renomear.')));
    }
  };

  const pointDisk = async () => {
    const f = await desktop?.openFolder([ext.slice(1)], 'Pasta de modelos');
    if (!f) return;
    const id = t.addFolder(undefined, f.name, f.path);
    if (typeof id === 'string') {
      remember();
      setFolder(id);
    } else fail(id.error);
  };

  const removeFolder = () => {
    if (!current || current.id === PERSONAL) return;
    app.dialog.set({
      kind: 'confirm',
      title: 'Remover pasta',
      message: current.disk ? `Tirar a pasta "${current.name}" da árvore? Os arquivos ficam no disco.` : `Remover a pasta "${current.name}", as pastas de dentro e os modelos guardados nelas?`,
      yes: 'Remover',
      onYes: () => {
        t.removeFolder(current.id);
        remember();
        app.dialog.set({ kind: 'templates' });
      },
      onNo: () => app.dialog.set({ kind: 'templates' }),
    });
  };

  const removeItem = () => {
    if (!chosen) return;
    if (chosen.stored) {
      t.removeTemplate(chosen.id);
      setItem(undefined);
    } else if (chosen.path && current?.disk) {
      void desktop?.folderOp({ op: 'trash', root: current.disk, rel: chosen.path.split('/') }).then((ok) => (ok ? readDisk() : fail('Não foi possível mover para a lixeira.')));
    }
  };

  const importFile = async () => {
    const f = await openAnyFile({ name: TEMPLATE_KINDS.find((k) => k.kind === kind)?.label ?? 'Modelo', extension: ext });
    if (f) void store(f.name.replace(/\.[^.]*$/, ''), f.bytes);
  };

  const exportItem = () => {
    const bytes = chosen && bytesOf(chosen);
    if (chosen && bytes) void saveAnyFile(bytes, `${chosen.name}${ext}`, { name: 'Modelo', extension: ext });
  };

  const dropOn = (target: string) => {
    setOver(undefined);
    if (!drag) return;
    if ('folder' in drag) {
      if (drag.folder !== target && !t.moveFolder(drag.folder, target)) fail('Não dá para mover a pasta para dentro dela mesma.');
    } else if (!t.folder(target)?.disk) t.moveTemplate(drag.item, target);
    setDrag(undefined);
  };

  const targets = state.folders.filter((f) => !f.disk && f.id !== folder);

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 760, maxWidth: '96vw' }}>
        <DialogBody>
          <DialogTitle>Gerenciar modelos</DialogTitle>
          <DialogContent>
            <TabList selectedValue={kind} onTabSelect={(_, d) => (setKind(d.value as TemplateKind), setItem(undefined))} size="small">
              {TEMPLATE_KINDS.map((k) => (
                <Tab key={k.kind} value={k.kind}>
                  {k.label}
                </Tab>
              ))}
            </TabList>
            {message && (
              <MessageBar intent={message.error ? 'error' : 'success'} style={{ marginTop: 6 }}>
                <MessageBarBody>{message.text}</MessageBarBody>
              </MessageBar>
            )}
            <div className={styles.body}>
              <div>
                <div className={styles.pane} style={{ height: 300 }} role="tree" aria-label="Pastas de modelos">
                  {flat.map(({ f, depth }) => (
                    <div
                      key={f.id}
                      role="treeitem"
                      aria-selected={f.id === folder}
                      tabIndex={0}
                      draggable={f.id !== PERSONAL}
                      className={`${styles.row} ${f.id === folder ? styles.chosen : ''} ${over === f.id ? styles.drop : ''}`}
                      style={{ paddingLeft: 6 + depth * 14 }}
                      onClick={() => (setFolder(f.id), setItem(undefined))}
                      onDragStart={() => setDrag({ folder: f.id })}
                      onDragOver={(e) => (e.preventDefault(), setOver(f.id))}
                      onDragLeave={() => setOver(undefined)}
                      onDrop={() => dropOn(f.id)}
                    >
                      {f.disk ? <FolderLinkRegular /> : <FolderRegular />}
                      <span title={f.disk}>{f.name}</span>
                    </div>
                  ))}
                </div>
                <div className={styles.bar}>
                  <Button size="small" icon={<FolderAddRegular />} onClick={() => setNaming({ what: 'new-folder', value: '' })}>
                    Nova pasta
                  </Button>
                  {desktop && (
                    <Button size="small" icon={<FolderLinkRegular />} onClick={() => void pointDisk()}>
                      Pasta do disco
                    </Button>
                  )}
                  <Button size="small" icon={<RenameRegular />} disabled={current?.id === PERSONAL} onClick={() => setNaming({ what: 'folder', value: current?.name ?? '' })}>
                    Renomear
                  </Button>
                  <Button size="small" icon={<DeleteRegular />} disabled={current?.id === PERSONAL} onClick={removeFolder}>
                    Remover
                  </Button>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                {current?.disk && <div className={styles.disk}>{current.disk}</div>}
                <div className={styles.pane} style={{ flexGrow: 1 }} role="listbox" aria-label="Modelos">
                  {entries.length === 0 && <div className={styles.disk} style={{ padding: 8 }}>Nenhum modelo deste tipo nesta pasta.</div>}
                  {entries.map((e) => (
                    <div
                      key={e.id}
                      role="option"
                      aria-selected={e.id === item}
                      tabIndex={0}
                      draggable={!!e.stored}
                      className={`${styles.row} ${e.id === item ? styles.chosen : ''}`}
                      onClick={() => setItem(e.id)}
                      onDoubleClick={() => (setItem(e.id), use())}
                      onDragStart={() => setDrag({ item: e.id })}
                    >
                      {e.name}
                    </div>
                  ))}
                </div>
                {naming && (
                  <div className={styles.bar}>
                    <Input
                      size="small"
                      autoFocus
                      style={{ flexGrow: 1 }}
                      placeholder={naming.what === 'save' ? 'Nome do modelo' : 'Nome'}
                      value={naming.value}
                      onChange={(_, d) => setNaming({ ...naming, value: d.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') finishNaming();
                        if (e.key === 'Escape') (e.stopPropagation(), setNaming(undefined));
                      }}
                    />
                    <Button size="small" appearance="primary" onClick={finishNaming}>
                      OK
                    </Button>
                  </div>
                )}
                <div className={styles.bar}>
                  <Button size="small" appearance="primary" disabled={!chosen} onClick={use}>
                    Usar
                  </Button>
                  <Button size="small" icon={<SaveRegular />} onClick={() => setNaming({ what: 'save', value: captureName(app, kind) })}>
                    Guardar o atual
                  </Button>
                  <Button size="small" icon={<ArrowUploadRegular />} onClick={() => void importFile()}>
                    Importar
                  </Button>
                  <Button size="small" icon={<ArrowDownloadRegular />} disabled={!chosen} onClick={exportItem}>
                    Exportar
                  </Button>
                  <Button size="small" icon={<RenameRegular />} disabled={!chosen} onClick={() => chosen && setNaming({ what: 'item', value: chosen.name })}>
                    Renomear
                  </Button>
                  <Button size="small" icon={<DeleteRegular />} disabled={!chosen} onClick={removeItem}>
                    Excluir
                  </Button>
                  {chosen?.stored && targets.length > 0 && (
                    <Select size="small" aria-label="Mover para" value="" onChange={(_, d) => d.value && t.moveTemplate(chosen.id, d.value)}>
                      <option value="">Mover para…</option>
                      {targets.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </Select>
                  )}
                  {!chosen && current && current.id !== PERSONAL && (
                    <Select size="small" aria-label="Mover pasta para" value="" onChange={(_, d) => d.value && fail(t.moveFolder(current.id, d.value === '(raiz)' ? undefined : d.value) ? undefined : 'Não dá para mover a pasta para dentro dela mesma.')}>
                      <option value="">Mover pasta para…</option>
                      <option value="(raiz)">(raiz)</option>
                      {targets
                        .filter((f) => !t.within(f.id, current.id))
                        .map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                    </Select>
                  )}
                </div>
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>Fechar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

/** Nome sugerido ao guardar o documento atual. */
function captureName(app: App, kind: TemplateKind): string {
  const got = captureTemplate(app, kind);
  return 'error' in got ? '' : got.name;
}
