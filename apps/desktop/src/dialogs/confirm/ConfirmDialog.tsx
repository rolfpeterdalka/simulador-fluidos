/**
 * Pergunta de sim ou não (por exemplo, aplicar atributos de traço aos
 * selecionados, 5.11); sem `onYes`, só um aviso com OK. Com `onNo`, três
 * botões: sim, não e cancelar (salvar alterações antes de fechar, 4.2).
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle } from '@fluentui/react-components';

interface Props {
  title: string;
  message: string;
  yes?: string;
  onYes?: () => void;
  no?: string;
  onNo?: () => void;
  onClose: () => void;
}

export function ConfirmDialog({ title, message, yes, onYes, no, onNo, onClose }: Props) {
  const act = (f: () => void) => () => {
    onClose();
    f();
  };
  return (
    <Dialog open modalType="alert" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 440, maxWidth: '95vw' }}>
        <DialogBody>
          <DialogTitle>{title}</DialogTitle>
          <DialogContent style={{ whiteSpace: 'pre-line' }}>{message}</DialogContent>
          <DialogActions>
            {onYes ? (
              <>
                <Button appearance="primary" onClick={act(onYes)}>
                  {yes ?? 'Sim'}
                </Button>
                {onNo ? <Button onClick={act(onNo)}>{no ?? 'Não'}</Button> : null}
                <Button onClick={onClose}>{onNo ? 'Cancelar' : 'Não'}</Button>
              </>
            ) : (
              <Button appearance="primary" onClick={onClose}>
                OK
              </Button>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
