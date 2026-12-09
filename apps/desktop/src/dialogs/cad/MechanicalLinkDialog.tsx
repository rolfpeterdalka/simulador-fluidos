/**
 * Ligação mecânica com só contatos selecionados (10.5): pede a chave ou o
 * relé principal; OK vincula os contatos a ele e desenha a linha tracejada.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field } from '@fluentui/react-components';
import { mainCandidates, type PageEditor } from '@sf/editor';
import { type FormEvent, useMemo, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';
import { MainSelect } from '../link/fields.tsx';

interface Props {
  editor: PageEditor;
  contacts: readonly string[];
  onClose: () => void;
}

export function MechanicalLinkDialog({ editor, contacts, onClose }: Props) {
  const form = useFormStyles();
  const first = useMemo(() => {
    const c = editor.state.scene.components.get(contacts[0] ?? '');
    const k = c?.connectors.find((x) => x.type === 'electric-label' || x.type === 'mechanical-label');
    return c && k ? { ident: c.ident, key: k.key } : undefined;
  }, [editor, contacts]);
  const candidates = useMemo(() => (first ? mainCandidates(editor.state.scene, first).filter((c) => !contacts.includes(c.ident)) : []), [editor, first, contacts]);
  const [main, setMain] = useState(candidates[0] ? `${candidates[0].ident}.${candidates[0].key}` : '');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cut = main.lastIndexOf('.');
    if (cut < 0) return;
    editor.createMechanicalLink({ ident: main.slice(0, cut), key: main.slice(cut + 1) }, contacts);
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 440, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Criar ligação mecânica</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <span className={form.note}>{`${contacts.length} ${contacts.length === 1 ? 'contato selecionado' : 'contatos selecionados'}: escolha a chave ou o relé que os aciona. Os contatos passam a seguir o rótulo dele e uma linha tracejada os liga.`}</span>
                <Field label="Chave ou relé">
                  <MainSelect value={main} candidates={candidates} onChange={setMain} />
                </Field>
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={!main}>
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
