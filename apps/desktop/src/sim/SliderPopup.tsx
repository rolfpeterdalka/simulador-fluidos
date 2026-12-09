/**
 * Janela flutuante de ajuste (8.5): um controle deslizante por parâmetro
 * ajustável do componente, sem botão OK. A mudança vale na hora e o valor
 * também pode ser digitado (na unidade de exibição). Some ao clicar em
 * outro componente ou em área livre, ou com Esc.
 */
import { Input, makeStyles, Slider, tokens } from '@fluentui/react-components';
import { formatValue, objectName, type PageEditor, type ParamField, parameterFields, parseNumber, shownToSI, siToShown, type DisplayUnits } from '@sf/editor';
import { useEffect, useMemo, useState } from 'react';
import type { ParamKey, SimulationSession } from './session.ts';

export interface SliderTarget {
  ident: string;
  params: readonly string[];
  /** Ponto do clique na janela da página, em pixels. */
  at: { x: number; y: number };
}

const WIDTH = 300;
/** Passos do controle deslizante na faixa inteira. */
const STEPS = 1000;

const useStyles = makeStyles({
  popup: {
    position: 'absolute',
    zIndex: 10,
    width: `${WIDTH}px`,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow16,
  },
  title: { fontWeight: tokens.fontWeightSemibold },
  label: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  row: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS },
  slider: { flexGrow: 1, minWidth: 0 },
  value: { width: '96px', flexShrink: 0 },
});

interface Props {
  editor: PageEditor;
  session: SimulationSession;
  /** Índice da página na simulação. */
  page: number;
  target: SliderTarget;
  /** Unidades de exibição (4.9). */
  units?: DisplayUnits;
  onClose: () => void;
}

export function SliderPopup({ editor, session, page, target, units, onClose }: Props) {
  const styles = useStyles();
  const o = editor.state.scene.components.get(target.ident)?.object;
  const fields = useMemo(
    () => (o ? parameterFields([o], units).filter((f) => target.params.includes(f.ident) && f.min !== undefined && f.max !== undefined && f.max > f.min) : []),
    [o, target, units],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!o || fields.length === 0) return null;
  const { width, height } = editor.state.size;
  const left = Math.max(4, Math.min(target.at.x + 12, width - WIDTH - 4));
  const top = Math.max(4, Math.min(target.at.y + 12, height - 40 - 56 * fields.length));
  const name = objectName(o, target.ident);
  return (
    <div className={styles.popup} style={{ left, top }} role="dialog" aria-label={`Ajuste de ${name}`} onPointerDown={(e) => e.stopPropagation()}>
      <span className={styles.title}>{name}</span>
      {fields.map((f) => (
        <SliderField key={f.ident} field={f} session={session} k={{ page, ident: target.ident, param: f.ident }} />
      ))}
    </div>
  );
}

function SliderField({ field: f, session, k }: { field: ParamField; session: SimulationSession; k: ParamKey }) {
  const styles = useStyles();
  const min = f.min ?? 0;
  const max = f.max ?? 1;
  const [value, setValue] = useState(() => siToShown(f, session.value(k)));
  /** Texto em digitação; ausente, o campo mostra o valor. */
  const [text, setText] = useState<string>();
  const unit = f.unit ? ` ${f.unit}` : '';

  const whole = f.kind === 'integer';
  const apply = (n: number) => {
    const v = Math.min(max, Math.max(min, whole ? Math.round(n) : n));
    setValue(v);
    session.adjust(k, shownToSI(f, v));
  };
  const commit = () => {
    if (text === undefined) return;
    const n = parseNumber(text);
    if (n !== undefined) apply(n);
    setText(undefined);
  };

  return (
    <>
      <span className={styles.label}>
        {f.label} ({formatValue(min)} a {formatValue(max)}
        {unit})
      </span>
      <div className={styles.row}>
        <Slider className={styles.slider} size="small" min={min} max={max} step={whole ? 1 : (max - min) / STEPS} value={value} aria-label={f.label} onChange={(_, d) => apply(d.value)} />
        <Input
          className={styles.value}
          size="small"
          aria-label={`${f.label}, valor`}
          value={text ?? formatValue(value)}
          contentAfter={f.unit}
          onChange={(_, d) => setText(d.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            else if (e.key === 'Escape') {
              e.stopPropagation();
              setText(undefined);
            }
          }}
        />
      </div>
    </>
  );
}
