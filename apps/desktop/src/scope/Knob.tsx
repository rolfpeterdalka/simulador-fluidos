/**
 * Botão giratório do painel do osciloscópio (9.4): arrastar na vertical,
 * a roda do mouse e as setas do teclado mudam um passo por vez; Page Up e
 * Page Down, dez. Duplo clique (ou Home) volta ao padrão, quando há um.
 */
import { makeStyles, tokens } from '@fluentui/react-components';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from 'react';

/** Pixels de arrasto por passo. */
const PX_PER_STEP = 6;

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', alignItems: 'center', rowGap: '1px', userSelect: 'none', minWidth: '62px' },
  label: { fontSize: tokens.fontSizeBase100, lineHeight: tokens.lineHeightBase100, color: tokens.colorNeutralForeground2, whiteSpace: 'nowrap' },
  value: { fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
  knob: {
    cursor: 'ns-resize',
    outlineStyle: 'none',
    borderRadius: '50%',
    touchAction: 'none',
    ':focus-visible': { boxShadow: `0 0 0 2px ${tokens.colorStrokeFocus2}` },
  },
  disabled: { opacity: 0.45, cursor: 'default' },
});

export interface KnobProps {
  label: string;
  /** Valor como texto, abaixo do botão. */
  text: string;
  /** Ângulo do indicador em graus, horário a partir de cima. */
  angle: number;
  onStep: (steps: number) => void;
  onReset?: () => void;
  disabled?: boolean;
  size?: number;
}

export function Knob({ label, text, angle, onStep, onReset, disabled = false, size = 34 }: KnobProps) {
  const styles = useStyles();
  const ref = useRef<SVGSVGElement>(null);
  const drag = useRef<number | undefined>(undefined);
  const step = useRef(onStep);
  step.current = onStep;

  // A roda tem de ser ouvida sem "passive" para não rolar o painel junto.
  useEffect(() => {
    const el = ref.current;
    if (!el || disabled) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.deltaY) step.current(e.deltaY < 0 ? 1 : -1);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [disabled]);

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    drag.current = e.clientY;
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (drag.current === undefined) return;
    const n = Math.trunc((drag.current - e.clientY) / PX_PER_STEP);
    if (!n) return;
    drag.current -= n * PX_PER_STEP;
    onStep(n);
  };
  const up = () => {
    drag.current = undefined;
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    if (disabled) return;
    const steps: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 };
    const n = steps[e.key];
    if (n === undefined && !(e.key === 'Home' && onReset)) return;
    e.preventDefault();
    e.stopPropagation();
    if (n === undefined) onReset?.();
    else onStep(n);
  };

  return (
    <div className={styles.root}>
      <span className={styles.label}>{label}</span>
      <svg
        ref={ref}
        className={disabled ? `${styles.knob} ${styles.disabled}` : styles.knob}
        width={size}
        height={size}
        viewBox="-20 -20 40 40"
        role="slider"
        aria-label={label}
        aria-valuetext={text}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        onDoubleClick={() => !disabled && onReset?.()}
      >
        <circle r="18" fill={tokens.colorNeutralBackground3} stroke={tokens.colorNeutralStroke1} strokeWidth="1.5" />
        <circle r="12.5" fill={tokens.colorNeutralBackground1} stroke={tokens.colorNeutralStroke2} />
        <line x1="0" y1="-5" x2="0" y2="-16" stroke={tokens.colorBrandForeground1} strokeWidth="3" strokeLinecap="round" transform={`rotate(${angle})`} />
      </svg>
      <span className={styles.value}>{text}</span>
    </div>
  );
}
