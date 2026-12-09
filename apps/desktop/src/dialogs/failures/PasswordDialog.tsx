/** Senha antes de uma ação (gerenciar falhas, 11.2): errada, o diálogo avisa e continua aberto. */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input } from '@fluentui/react-components';
import { type FormEvent, useState } from 'react';

interface Props {
  title: string;
  check: (password: string) => Promise<boolean>;
  onOk: () => void;
  onClose: () => void;
}

export function PasswordDialog({ title, check, onOk, onClose }: Props) {
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await check(password);
    setBusy(false);
    if (!ok) {
      setWrong(true);
      return;
    }
    onClose();
    onOk();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 380, maxWidth: '95vw' }}>
        <form onSubmit={(e) => void submit(e)}>
          <DialogBody>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent>
              <Field label="Senha" validationState={wrong ? 'error' : 'none'} validationMessage={wrong ? 'Senha incorreta.' : undefined}>
                <Input
                  type="password"
                  autoFocus
                  value={password}
                  onChange={(_, d) => {
                    setPassword(d.value);
                    setWrong(false);
                  }}
                />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary" disabled={busy}>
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
