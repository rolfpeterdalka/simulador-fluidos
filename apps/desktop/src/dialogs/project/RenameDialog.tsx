/** Renomear o nó da árvore do projeto (4.4): a página muda a descrição; a pasta, o nome. */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input } from '@fluentui/react-components';
import { pageDescription, type TreeItem } from '@sf/document';
import { type FormEvent, useState } from 'react';
import type { App } from '../../app/app.ts';

export function RenameDialog({ app, item, onClose }: { app: App; item: TreeItem; onClose: () => void }) {
  const page = item.kind === 'page';
  const [text, setText] = useState(() => (page ? pageDescription(app.project.editorOf(item).state.page.properties) : item.name));
  const error = !page && !text.trim() ? 'Digite um nome.' : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (error) return;
    app.project.rename(item, text);
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 420, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{page ? 'Renomear página' : 'Renomear pasta'}</DialogTitle>
            <DialogContent>
              <Field label={page ? 'Descrição da página' : 'Nome da pasta'} {...(error ? { validationMessage: error } : {})}>
                <Input value={text} autoFocus onChange={(_, d) => setText(d.value)} onFocus={(e) => e.currentTarget.select()} />
              </Field>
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
