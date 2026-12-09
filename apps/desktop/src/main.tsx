import { FluentProvider, webDarkTheme, webLightTheme } from '@fluentui/react-components';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';
import { type App as AppModel, createApp } from './app/app.ts';
import { useStore } from './app/store.ts';
import './app/global.css';
import { desktopApi } from './desktop/api.ts';
import { autostartProfiles } from './profile/actions.ts';
import { launchFromArgs, launchFromQuery } from './app/edition.ts';

const app = createApp();
/** Só no desenvolvimento: o aplicativo à mão no console do navegador e nos testes de ponta a ponta. */
if (import.meta.env.DEV) Object.assign(globalThis, { sfApp: app });

const desktop = desktopApi();
// Tecnologias ativas e edição só de desenho (1.4): da linha de comando ou do endereço.
if (desktop) void desktop.launchArgs().then((args) => app.applyLaunch(launchFromArgs(args)));
else app.applyLaunch(launchFromQuery(location.search));
if (desktop) {
  // Desktop (D112): fechar a janela pergunta se salva (4.2); arquivos da linha de comando abrem aqui.
  desktop.onCloseRequest(() => app.files.quit(() => desktop.close()));
  desktop.onOpenFiles((paths) => void app.files.openPaths(paths));
  // Bibliotecas e pastas de símbolos da sessão anterior (4.3, D114).
  void app.libraries.restore().finally(() => desktop.ready());
  // Perfis da pasta autostart (7.2).
  void autostartProfiles(app);
} else {
  // Navegador: o aviso do próprio navegador antes de sair com alterações.
  window.addEventListener('beforeunload', (e) => {
    if (app.files.hasChanges) e.preventDefault();
  });
}

/** Tema claro ou escuro da interface (D165). */
function Themed({ app }: { app: AppModel }) {
  const theme = useStore(app.theme);
  return (
    <FluentProvider theme={theme === 'dark' ? webDarkTheme : webLightTheme} style={{ height: '100%' }}>
      <App app={app} />
    </FluentProvider>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Themed app={app} />
  </StrictMode>,
);
