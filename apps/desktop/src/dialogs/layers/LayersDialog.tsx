/**
 * Camadas de desenho (5.10, Ctrl+L): a tabela da página ou do nó do projeto.
 * Guarda só o que muda o herdado; na página escolhe também a camada ativa,
 * a dos objetos novos.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Select } from '@fluentui/react-components';
import type { TreeFolder } from '@sf/document';
import type { LayerDef, PageEditor } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import type { App } from '../../app/app.ts';
import { LayerTable } from './LayerTable.tsx';

type Target = { editor: PageEditor; folder?: undefined } | { folder: TreeFolder; editor?: undefined };

export function LayersDialog({ app, target, onClose }: { app: App; target: Target; onClose: () => void }) {
  const editor = target.editor;
  const folder = target.folder;
  const root = folder !== undefined && folder === app.project.project?.tree.root;
  const [inherited] = useState<LayerDef[]>(() => (editor ? [...editor.layerView.base] : app.project.layersAbove(folder as TreeFolder)));
  const [list, setList] = useState<LayerDef[]>(() => (editor ? editor.layers : app.project.folderLayers(folder as TreeFolder)));
  const [active, setActive] = useState(() => editor?.layerView.active ?? '1');
  const from = editor ? (app.project.pageOf(editor) ? 'do projeto' : 'das opções') : root ? 'de fábrica' : 'do nó acima';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (editor) {
      editor.setPageLayers(list);
      editor.setLayers({ active });
    } else if (folder) app.project.setFolderLayers(folder, list);
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 860, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{editor ? 'Camadas da página' : root ? 'Camadas do projeto' : `Camadas de ${folder?.name ?? 'pasta'}`}</DialogTitle>
            <DialogContent>
              {editor && (
                <Field label="Camada ativa (objetos novos)" style={{ marginBottom: 8, maxWidth: 360 }}>
                  <Select value={active} onChange={(_, d) => setActive(d.value)}>
                    {list
                      .filter((l) => l.visible && l.editable)
                      .map((l) => (
                        <option key={l.ident} value={l.ident}>
                          {`${l.ident} – ${l.name}`}
                        </option>
                      ))}
                  </Select>
                </Field>
              )}
              <LayerTable value={list} inherited={inherited} onChange={setList} from={from} />
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary">
                OK
              </Button>
              <Button onClick={onClose}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
