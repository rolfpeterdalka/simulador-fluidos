/** Janela principal (4.1): faixa de opções, área de trabalho e barra de status. */
import { makeStyles } from '@fluentui/react-components';
import { useEffect } from 'react';
import { DialogHost } from '../dialogs/DialogHost.tsx';
import { HelpWindow } from '../help/HelpWindow.tsx';
import { PresentationBar } from '../didactic/PresentationDialog.tsx';
import { Ribbon } from '../ribbon/Ribbon.tsx';
import { ScopeHost } from '../scope/ScopeHost.tsx';
import { StatusBar } from '../status/StatusBar.tsx';
import { Workspace } from '../workspace/Workspace.tsx';
import type { App as AppModel } from './app.ts';
import { handleKeyDown } from './shortcuts.ts';

const useStyles = makeStyles({
  window: { display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' },
  work: { flexGrow: 1, minHeight: 0 },
});

export function App({ app }: { app: AppModel }) {
  const styles = useStyles();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => handleKeyDown(app, e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [app]);
  return (
    <div className={styles.window}>
      <Ribbon app={app} />
      <div className={styles.work}>
        <Workspace app={app} />
      </div>
      <StatusBar app={app} />
      <ScopeHost app={app} />
      <DialogHost app={app} />
      <HelpWindow app={app} />
      <PresentationBar app={app} />
    </div>
  );
}
