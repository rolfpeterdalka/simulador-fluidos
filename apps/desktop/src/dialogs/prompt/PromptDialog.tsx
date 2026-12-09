/** Pergunta de um texto (nome de biblioteca, de pasta ou do símbolo, 4.3). */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input } from '@fluentui/react-components';
import { type FormEvent, useState } from 'react';

interface Props {
  title: string;
  label: string;
  value: string;
  /** Senha (7.2): campo mascarado, vazio aceito. */
  password?: boolean;
  onOk: (value: string) => void;
  onClose: () => void;
}

export function PromptDialog({ title, label, value, password, onOk, onClose }: Props) {
  const [text, setText] = useState(value);
  const error = password || text.trim() ? undefined : 'Digite um nome.';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (error) return;
    onClose();
    onOk(password ? text : text.trim());
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 420, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent>
              <Field label={label} {...(error ? { validationMessage: error } : {})}>
                <Input value={text} autoFocus {...(password ? { type: 'password' as const } : {})} onChange={(_, d) => setText(d.value)} onFocus={(e) => e.currentTarget.select()} />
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
