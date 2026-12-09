/** Os painéis de osciloscópio abertos (9.4), por cima da janela; o último da lista fica na frente. */
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { ScopePanel } from './ScopePanel.tsx';

export function ScopeHost({ app }: { app: App }) {
  const windows = useStore(app.scopes.windows);
  return (
    <>
      {windows.map((w) => (
        <ScopePanel key={w.key} scopes={app.scopes} win={w} />
      ))}
    </>
  );
}
