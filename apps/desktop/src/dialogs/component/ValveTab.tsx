/**
 * Aba Configurar válvula (5.7): corpos das posições, acionamentos de cada
 * lado, posição inicial e sinal dominante, com o símbolo redesenhado na hora.
 */
import { Checkbox, Field, makeStyles, MessageBar, MessageBarBody, Select, tokens } from '@fluentui/react-components';
import { valveEditor } from '@sf/editor';
import { pinCount, type ValveConfigDesc, type ValveSide, valveSymbol } from '@sf/symbols';
import { useMemo } from 'react';
import { useFormStyles } from './fields.tsx';
import { SymbolPreview } from './SymbolPreview.tsx';

const useStyles = makeStyles({
  positions: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(110px, calc(25% - 8px)), 1fr))', gap: tokens.spacingHorizontalS },
  sides: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: tokens.spacingHorizontalL },
  side: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS },
  title: { fontWeight: tokens.fontWeightSemibold },
});

interface Props {
  classId: string;
  config: ValveConfigDesc;
  onChange: (c: ValveConfigDesc) => void;
}

const EMPTY = '';

export function ValveTab({ classId, config, onChange }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const domain = valveEditor.valveDomain(classId);
  const n = pinCount(classId);
  const bodies = useMemo(() => valveEditor.valveBodies(domain, n), [domain, n]);
  const symbol = useMemo(() => valveSymbol(classId, config), [classId, config]);
  const issues = valveEditor.valveIssues(domain, n, config);
  const springs = !!config.left?.spring || !!config.right?.spring;

  const slots = Array.from({ length: valveEditor.MAX_POSITIONS }, (_, i) => config.boxes[i]);
  const setSlot = (i: number, key: string) => {
    const next = slots.map((b, j) => (j === i ? (key === EMPTY ? undefined : bodies.find((x) => valveEditor.bodyKey(x.pairs) === key)?.pairs) : b));
    const boxes = next.filter((b): b is [string, string][] => b !== undefined);
    const posNoInit = config.posNoInit !== undefined && config.posNoInit > boxes.length ? undefined : config.posNoInit;
    const { posNoInit: _, ...rest } = config;
    onChange({ ...rest, boxes, ...(posNoInit === undefined ? {} : { posNoInit }) });
  };
  const setSide = (which: 'left' | 'right', side: ValveSide) => onChange({ ...config, [which]: side });

  return (
    <div className={form.form}>
      <SymbolPreview symbol={symbol} width={560} height={150} />
      <div className={styles.positions}>
        {slots.map((b, i) => {
          const key = b ? valveEditor.bodyKey(b) : EMPTY;
          const known = bodies.some((x) => valveEditor.bodyKey(x.pairs) === key);
          return (
            <Field key={i} label={`Posição ${i + 1}`}>
              <Select value={key} onChange={(_, d) => setSlot(i, d.value)}>
                <option value={EMPTY}>(vazia)</option>
                {b && !known && <option value={key}>{valveEditor.bodyLabel(domain, b)}</option>}
                {bodies.map((x) => (
                  <option key={valveEditor.bodyKey(x.pairs)} value={valveEditor.bodyKey(x.pairs)}>
                    {x.label}
                  </option>
                ))}
              </Select>
            </Field>
          );
        })}
      </div>
      <div className={styles.sides}>
        {(['left', 'right'] as const).map((which) => (
          <SideEditor key={which} which={which} domain={domain} n={n} side={config[which] ?? {}} onChange={(s) => setSide(which, s)} titleClass={styles.title} sideClass={styles.side} />
        ))}
      </div>
      <div className={styles.sides}>
        <Field label="Posição inicial" {...(springs ? { hint: 'Definida pelas molas.' } : {})}>
          <Select
            disabled={springs}
            value={String(springs ? valveEditor.restPosition(config) : (config.posNoInit ?? valveEditor.restPosition(config)))}
            onChange={(_, d) => onChange({ ...config, posNoInit: Number(d.value) })}
          >
            {config.boxes.map((_, i) => (
              <option key={i} value={String(i + 1)}>
                Posição {i + 1}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sinal dominante">
          <Select
            value={config.dominant ?? ''}
            onChange={(_, d) => {
              const { dominant: _d, ...rest } = config;
              onChange(d.value ? { ...rest, dominant: d.value as 'left' | 'right' } : rest);
            }}
          >
            <option value="">Nenhum</option>
            <option value="left">Lado esquerdo</option>
            <option value="right">Lado direito</option>
          </Select>
        </Field>
      </div>
      {issues.error && (
        <MessageBar intent="error">
          <MessageBarBody>{issues.error}</MessageBarBody>
        </MessageBar>
      )}
      {issues.warnings.map((w) => (
        <MessageBar key={w} intent="warning">
          <MessageBarBody>{w}</MessageBarBody>
        </MessageBar>
      ))}
    </div>
  );
}

interface SideProps {
  which: 'left' | 'right';
  domain: valveEditor.ValveDomain;
  n: number;
  side: ValveSide;
  onChange: (s: ValveSide) => void;
  titleClass: string;
  sideClass: string;
}

function SideEditor({ which, domain, n, side, onChange, titleClass, sideClass }: SideProps) {
  const toggle = (key: 'solenoid' | 'pneumatic' | 'spring', on: boolean) => {
    const { [key]: _, ...rest } = side;
    onChange(on ? { ...rest, [key]: true } : rest);
  };
  const pick = <K extends 'pilot' | 'pilotExhaust'>(key: K, value: string) => {
    const { [key]: _, ...rest } = side;
    onChange(value ? ({ ...rest, [key]: value } as ValveSide) : rest);
  };
  return (
    <div className={sideClass}>
      <span className={titleClass}>{which === 'left' ? 'Lado esquerdo' : 'Lado direito'}</span>
      <Field label="Manual">
        <Select value={valveEditor.manualOf(side)} onChange={(_, d) => onChange(valveEditor.withManual(side, d.value))}>
          {valveEditor.MANUAL_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Mecânico">
        <Select value={valveEditor.mechanicalOf(side)} onChange={(_, d) => onChange(valveEditor.withMechanical(side, d.value))}>
          {valveEditor.MECHANICAL_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Checkbox label="Solenoide" checked={!!side.solenoid} onChange={(_, d) => toggle('solenoid', d.checked === true)} />
      <Checkbox label={domain === 'pneumatic' ? 'Piloto pneumático direto' : 'Piloto hidráulico direto'} checked={!!side.pneumatic} onChange={(_, d) => toggle('pneumatic', d.checked === true)} />
      <Field label="Pilotagem">
        <Select value={side.pilot ?? ''} onChange={(_, d) => pick('pilot', d.value)}>
          {valveEditor.pilotOptions(domain, n).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Escape do piloto" {...(valveEditor.hasServo(side) ? {} : { hint: 'Só com servocomando.' })}>
        <Select disabled={!valveEditor.hasServo(side)} value={valveEditor.hasServo(side) ? (side.pilotExhaust ?? '') : ''} onChange={(_, d) => pick('pilotExhaust', d.value)}>
          {valveEditor.EXHAUST_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Checkbox label="Retorno por mola" checked={!!side.spring} onChange={(_, d) => toggle('spring', d.checked === true)} />
    </div>
  );
}
