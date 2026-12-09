/** Tecnologias ativas (1.4): a pergunta da partida e a troca durante a sessão. */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, makeStyles, MessageBar, MessageBarBody } from '@fluentui/react-components';
import { useState } from 'react';
import type { App } from '../app/app.ts';
import { ACTIVE_TECHS, shortcutArgs, type TechChoice } from '../app/edition.ts';
import { desktopApi } from '../desktop/api.ts';

const useStyles = makeStyles({ list: { display: 'flex', flexDirection: 'column', gap: '2px' } });

export function TechnologiesDialog({ app, startup, onClose }: { app: App; startup: boolean; onClose: () => void }) {
  const styles = useStyles();
  const [choice, setChoice] = useState<TechChoice>(app.technologies.state);
  const [ask, setAsk] = useState(app.settings.value.general.askTechnologies);
  const [note, setNote] = useState<string>();
  const desktop = desktopApi();
  const none = !Object.values(choice).some(Boolean);
  const ok = () => {
    app.technologies.set(choice);
    app.settings.update((s) => ({ ...s, general: { ...s.general, technologies: choice, askTechnologies: ask } }));
    onClose();
  };
  const shortcut = async () => {
    const names = ACTIVE_TECHS.filter((t) => choice[t.id]).map((t) => t.label);
    const made = await desktop?.makeShortcut(`Simulador - ${names.join(' + ')}`, shortcutArgs(choice, app.drawingOnly));
    setNote(made ? 'Atalho criado na área de trabalho.' : 'Não foi possível criar o atalho (só no Windows).');
  };
  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 420 }}>
        <DialogBody>
          <DialogTitle>Tecnologias ativas</DialogTitle>
          <DialogContent>
            <p>{startup ? 'Quais tecnologias serão usadas nesta sessão?' : 'A biblioteca mostra só as tecnologias ativas.'}</p>
            <div className={styles.list}>
              {ACTIVE_TECHS.map((t) => (
                <Checkbox key={t.id} label={t.label} checked={choice[t.id]} onChange={(_, d) => setChoice({ ...choice, [t.id]: d.checked === true })} />
              ))}
            </div>
            <Checkbox label="Perguntar ao iniciar" checked={ask} onChange={(_, d) => setAsk(d.checked === true)} />
            {note && (
              <MessageBar>
                <MessageBarBody>{note}</MessageBarBody>
              </MessageBar>
            )}
          </DialogContent>
          <DialogActions>
            {desktop && (
              <Button disabled={none} onClick={() => void shortcut()}>
                Criar atalho com esta escolha
              </Button>
            )}
            <Button appearance="primary" disabled={none} onClick={ok}>
              OK
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
