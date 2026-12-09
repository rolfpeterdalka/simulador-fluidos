/**
 * Barra de status (4.1): dois campos de informação e os controles de zoom.
 * Em simulação, o estado, o tempo simulado, a porcentagem do tempo real e
 * os avisos (8.3, 8.8); o fator de câmera lenta fica sempre à mão.
 */
import { Button, Input, makeStyles, ProgressBar, tokens } from '@fluentui/react-components';
import { WarningRegular } from '@fluentui/react-icons';
import { formatValue, type PageEditor, parseNumber } from '@sf/editor';
import { useState, useSyncExternalStore } from 'react';
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import type { SimulationSession } from '../sim/session.ts';
import type { BuildStage } from '../sim/sim-protocol.ts';
import { ZoomControls } from './ZoomControls.tsx';

const useStyles = makeStyles({
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    height: '28px',
    padding: '0 8px',
    minWidth: 0,
    overflow: 'hidden',
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    background: tokens.colorNeutralBackground2,
    fontSize: tokens.fontSizeBase200,
  },
  // Os campos encolhem numa janela estreita em vez de alargar a página.
  field: { flex: '0 1 220px', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' },
  grow: { flexGrow: 1 },
  // Numa janela estreita, a mensagem e as coordenadas encolhem antes dos campos da simulação.
  sim: { flexShrink: 0, whiteSpace: 'nowrap' },
  warnings: { flexShrink: 0, whiteSpace: 'nowrap', minWidth: 'auto' },
  error: { color: tokens.colorPaletteRedForeground1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', maxWidth: '360px' },
  slow: { display: 'flex', alignItems: 'center', gap: '2px', whiteSpace: 'nowrap', flexShrink: 0 },
  progress: { width: '90px', flexShrink: 0 },
  factor: { width: '64px', minWidth: '64px' },
});

const STATUS: Record<string, string> = { building: 'Construindo o modelo…', running: 'Simulação em execução', paused: 'Simulação pausada' };

/** Etapas da construção do modelo (8.1). */
const STAGE: Record<BuildStage, string> = {
  loading: 'Construindo o modelo: carregando o núcleo…',
  assembling: 'Construindo o modelo: montando as equações e o estado inicial…',
  initial: 'Construindo o modelo: iniciando…',
};

/** Indicação de progresso da construção, com Cancelar (8.1). */
function Building({ app, session, stage }: { app: App; session: SimulationSession; stage?: BuildStage | undefined }) {
  const styles = useStyles();
  return (
    <>
      <span className={styles.sim}>{stage ? STAGE[stage] : STATUS.building}</span>
      <ProgressBar className={styles.progress} thickness="large" aria-label="Construção do modelo" />
      <Button size="small" appearance="subtle" onClick={() => app.simulation.stop(session.pages[0], false)}>
        Cancelar
      </Button>
    </>
  );
}

/** Tempo simulado com três casas. */
const seconds = (t: number) => t.toFixed(3).replace('.', ',');

function SimulationStatus({ app, session }: { app: App; session: SimulationSession }) {
  const styles = useStyles();
  const s = useStore(session.state);
  const warnings = s.warnings.length;
  if (s.status === 'building') return <Building app={app} session={session} stage={s.stage} />;
  return (
    <>
      <span className={styles.sim}>{STATUS[s.status]}</span>
      <span className={styles.sim}>t = {seconds(s.time)} s</span>
      {s.realtime !== undefined && (
        <span className={styles.sim} title="Porcentagem do tempo real atingida (média de cerca de 1 s)">
          {Math.round(s.realtime)} % do tempo real
        </span>
      )}
      {s.error && (
        <span className={styles.error} title={s.error}>
          {s.error}
        </span>
      )}
      {warnings > 0 && (
        <Button
          className={styles.warnings}
          size="small"
          appearance="transparent"
          icon={<WarningRegular />}
          onClick={() => app.dialog.set({ kind: 'confirm', title: 'Avisos da simulação', message: s.warnings.join('\n') })}
        >
          {warnings} {warnings > 1 ? 'avisos' : 'aviso'}
        </Button>
      )}
    </>
  );
}

/** Fator de câmera lenta f (8.3): o campo mostra "1:" e f. */
function SlowMotion({ app }: { app: App }) {
  const styles = useStyles();
  const factor = useStore(app.simulation.slowMotion);
  const [text, setText] = useState<string>();
  const commit = () => {
    if (text === undefined) return;
    const n = parseNumber(text);
    if (n !== undefined && n > 0) app.simulation.slowMotion.set(n);
    setText(undefined);
  };
  return (
    <label className={styles.slow} title="Câmera lenta: um segundo simulado leva f segundos">
      1:
      <Input
        className={styles.factor}
        size="small"
        aria-label="Fator de câmera lenta"
        value={text ?? formatValue(factor)}
        onChange={(_, d) => setText(d.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          else if (e.key === 'Escape') setText(undefined);
        }}
      />
    </label>
  );
}

/** Unidades da página (0,25 mm) em milímetros, com uma casa. */
const mm = (units: number) => (units / 4).toFixed(1).replace('.', ',');

function Coordinates({ editor }: { editor: PageEditor }) {
  const pointer = useSyncExternalStore(editor.subscribe, () => editor.state.pointer);
  return <>{pointer ? `x ${mm(pointer.x)} mm   y ${mm(pointer.y)} mm` : ''}</>;
}

export function StatusBar({ app }: { app: App }) {
  const styles = useStyles();
  const ui = useStore(app.ui);
  const core = useStore(app.core.state);
  const editor = useStore(app.documents.active);
  useStore(app.revision);
  const session = useStore(app.simulation.sessions, (m) => (editor ? m.get(editor) : undefined));
  const coreText = core.status === 'ready' ? `Núcleo pronto (${core.classes.size} classes)` : core.status === 'loading' ? 'Carregando o núcleo' : 'Núcleo indisponível';
  return (
    <div className={styles.bar} role="status">
      <span className={styles.field}>{ui.message}</span>
      <span className={styles.field}>{editor ? <Coordinates editor={editor} /> : coreText}</span>
      {session && <SimulationStatus app={app} session={session} />}
      <span className={styles.grow} />
      {editor && <SlowMotion app={app} />}
      {editor && <ZoomControls app={app} editor={editor} />}
    </div>
  );
}
