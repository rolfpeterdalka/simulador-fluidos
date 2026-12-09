/**
 * Área de trabalho com janelas encaixáveis (4.1, 4.5). As janelas laterais
 * têm no cabeçalho o alfinete (ocultação automática) e flutuar ou encaixar;
 * arrastar a aba com Shift também as solta. Recolhida, a janela vira uma aba
 * vertical na borda: passar o mouse mostra, voltar para a área de desenho
 * recolhe, clicar fixa de novo.
 */
import { Button, makeStyles, tokens, Tooltip } from '@fluentui/react-components';
import { PinOffRegular, PinRegular, WindowArrowUpRegular, WindowNewRegular } from '@fluentui/react-icons';
import { DockviewDefaultTab, DockviewReact, type IDockviewHeaderActionsProps, type IDockviewPanelHeaderProps, type IDockviewPanelProps, themeDark, themeLight } from 'dockview-react';
import 'dockview-react/dist/styles/dockview.css';
import { createContext, type ReactNode, useContext, useMemo, useRef, useState } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { OverviewPanel } from '../documents/OverviewPanel.tsx';
import { PageView } from '../documents/PageView.tsx';
import { LibraryPanel } from '../library/LibraryPanel.tsx';
import { ProjectPanel } from '../project/ProjectPanel.tsx';
import { PAGE_PANEL, type SidePanel } from './controller.ts';

const AppContext = createContext<App | undefined>(undefined);

function useApp(): App {
  const app = useContext(AppContext);
  if (!app) throw new Error('painel fora do aplicativo');
  return app;
}

const useStyles = makeStyles({
  root: { display: 'flex', height: '100%', position: 'relative' },
  dock: { flexGrow: 1, minWidth: 0, height: '100%' },
  empty: { display: 'grid', placeItems: 'center', height: '100%', color: tokens.colorNeutralForeground3 },
  bar: { width: '24px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '6px', background: tokens.colorNeutralBackground3, borderRight: `1px solid ${tokens.colorNeutralStroke2}` },
  barRight: { borderRight: 'none', borderLeft: `1px solid ${tokens.colorNeutralStroke2}` },
  vtab: {
    writingMode: 'vertical-rl',
    padding: '8px 2px',
    cursor: 'pointer',
    fontSize: tokens.fontSizeBase200,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    background: tokens.colorNeutralBackground1,
    ':hover': { background: tokens.colorNeutralBackground1Hover },
  },
  overlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 50,
    background: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow16,
    display: 'flex',
    flexDirection: 'column',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  overlayHead: { display: 'flex', alignItems: 'center', padding: '2px 6px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, fontSize: tokens.fontSizeBase200, gap: '4px' },
  overlayBody: { flexGrow: 1, minHeight: 0, overflow: 'hidden' },
  actions: { display: 'flex', alignItems: 'center', height: '100%', paddingRight: '2px' },
});

const TITLES: Record<SidePanel, string> = { library: 'Biblioteca', project: 'Projeto', overview: 'Visão geral' };
const isSide = (id: string | undefined): id is SidePanel => id === 'library' || id === 'project' || id === 'overview';

function sideContent(app: App, id: SidePanel): ReactNode {
  if (id === 'library') return <LibraryPanel app={app} />;
  if (id === 'project') return <ProjectPanel app={app} />;
  return <OverviewPanel app={app} />;
}

function Library(_: IDockviewPanelProps) {
  return <LibraryPanel app={useApp()} />;
}

function Project(_: IDockviewPanelProps) {
  return <ProjectPanel app={useApp()} />;
}

function Overview(_: IDockviewPanelProps) {
  return <OverviewPanel app={useApp()} />;
}

function Page(props: IDockviewPanelProps<{ id: string }>) {
  const app = useApp();
  const page = app.documents.get(props.params.id);
  return page ? <PageView app={app} editor={page.editor} windowId={page.id} onActivate={() => props.api.setActive()} /> : null;
}

/** Aba das janelas: o X das páginas passa pelo "salvar alterações?" (4.2). */
function Tab(props: IDockviewPanelHeaderProps) {
  const app = useApp();
  const page = app.documents.get(props.api.id);
  return <DockviewDefaultTab {...props} {...(page ? { closeActionOverride: () => app.files.closeWindow(page.id) } : {})} />;
}

/** Alfinete e flutuar ou encaixar, no cabeçalho do grupo de uma janela lateral (4.5). */
function SideActions(props: IDockviewHeaderActionsProps) {
  const app = useApp();
  const styles = useStyles();
  const id = props.activePanel?.id;
  if (!isSide(id)) return null;
  const floating = props.group.api.location.type === 'floating';
  return (
    <div className={styles.actions}>
      {!floating && (
        <Tooltip content="Ocultar automaticamente" relationship="label">
          <Button size="small" appearance="subtle" icon={<PinRegular />} onClick={() => app.workspace.setAutoHide(id, true)} />
        </Tooltip>
      )}
      <Tooltip content={floating ? 'Encaixar' : 'Flutuar'} relationship="label">
        <Button size="small" appearance="subtle" icon={floating ? <WindowArrowUpRegular /> : <WindowNewRegular />} onClick={() => (floating ? app.workspace.dock(id) : app.workspace.float(id))} />
      </Tooltip>
    </div>
  );
}

function Watermark() {
  const styles = useStyles();
  return <div className={styles.empty}>Abra ou crie um circuito</div>;
}

/** Abas verticais de um lado e a janela mostrada ao passar o mouse. */
function AutoHideBar({ app, side }: { app: App; side: 'left' | 'right' }) {
  const styles = useStyles();
  const visible = useStore(app.workspace.visible);
  const hidden = useStore(app.workspace.autoHide);
  const places = useStore(app.workspace.places);
  const [shown, setShown] = useState<SidePanel | undefined>();
  const timer = useRef<number | undefined>(undefined);
  const ids = (Object.keys(TITLES) as SidePanel[]).filter((id) => visible[id] && hidden[id] && places[id].side === side);
  if (!ids.length) return null;
  const open = (id: SidePanel) => {
    window.clearTimeout(timer.current);
    setShown(id);
  };
  const close = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(undefined), 250);
  };
  const pin = (id: SidePanel) => {
    setShown(undefined);
    app.workspace.setAutoHide(id, false);
  };
  return (
    <>
      <div className={`${styles.bar} ${side === 'right' ? styles.barRight : ''}`} style={{ order: side === 'left' ? 0 : 2 }} onMouseLeave={close}>
        {ids.map((id) => (
          <div key={id} role="button" tabIndex={0} className={styles.vtab} title={`${TITLES[id]}: clique para fixar`} onMouseEnter={() => open(id)} onFocus={() => open(id)} onClick={() => pin(id)} onKeyDown={(e) => e.key === 'Enter' && pin(id)}>
            {TITLES[id]}
          </div>
        ))}
      </div>
      {shown && ids.includes(shown) && (
        <div className={styles.overlay} style={{ width: places[shown].width, [side]: 24 }} onMouseEnter={() => open(shown)} onMouseLeave={close}>
          <div className={styles.overlayHead}>
            <span style={{ flexGrow: 1 }}>{TITLES[shown]}</span>
            <Tooltip content="Fixar" relationship="label">
              <Button size="small" appearance="subtle" icon={<PinOffRegular />} onClick={() => pin(shown)} />
            </Tooltip>
          </div>
          <div className={styles.overlayBody}>{sideContent(app, shown)}</div>
        </div>
      )}
    </>
  );
}

/** Componentes de painel por nome (o `component` de cada painel do dockview). */
const PANELS = { library: Library, project: Project, overview: Overview, [PAGE_PANEL]: Page };

export function Workspace({ app }: { app: App }) {
  const styles = useStyles();
  const components = useMemo(() => PANELS, []);
  const theme = useStore(app.theme);
  return (
    <AppContext.Provider value={app}>
      <div className={styles.root}>
        <AutoHideBar app={app} side="left" />
        <div className={styles.dock} style={{ order: 1 }}>
          <DockviewReact theme={theme === 'dark' ? themeDark : themeLight} components={components} defaultTabComponent={Tab} rightHeaderActionsComponent={SideActions} watermarkComponent={Watermark} onReady={(e) => app.workspace.attach(e.api)} />
        </div>
        <AutoHideBar app={app} side="right" />
      </div>
    </AppContext.Provider>
  );
}
