/**
 * Atribuições do controle de jogo (8.5): a lista, à esquerda, e a
 * atribuição escolhida, à direita: variável predefinida (identificação +
 * "." + parâmetro), apelido (aviso se repetido), entrada (clicar no campo e
 * mexer o eixo ou apertar o botão), zona morta e a reta da faixa, com o
 * gráfico da posição do eixo contra o valor e a posição atual do eixo.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Select, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular } from '@fluentui/react-icons';
import { type PageEditor, type ParamField, parameterFields, shownToSI, siToShown } from '@sf/editor';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { App } from '../app/app.ts';
import { useFormStyles } from '../dialogs/component/fields.tsx';
import { NumberField, showNumber } from '../dialogs/frame/fields.tsx';
import { applyDeadZone, axisToValue, firstPad, type GamepadBinding, type GamepadVariable, inputLabel, inputPosition, movedInput, newBinding, type PadReading, pageVariables, repeatedAliases } from './gamepad.ts';

const useStyles = makeStyles({
  surface: { width: '860px', maxWidth: '95vw' },
  body: { display: 'grid', gridTemplateColumns: '240px minmax(0, 1fr)', gap: tokens.spacingHorizontalL, minHeight: '420px' },
  list: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS, overflowY: 'auto', maxHeight: '380px', border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium, padding: tokens.spacingVerticalXS },
  item: { textAlign: 'left', justifyContent: 'flex-start', minWidth: 0 },
  itemText: { display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden', '& span': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
  sub: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  buttons: { display: 'flex', gap: tokens.spacingHorizontalS, marginTop: tokens.spacingVerticalS },
  plot: { border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium, background: tokens.colorNeutralBackground1 },
  empty: { color: tokens.colorNeutralForeground3, padding: tokens.spacingVerticalM },
});

/** Leitura do controle a cada quadro de tela, enquanto o diálogo está aberto. */
function usePad(): PadReading | undefined {
  const [pad, setPad] = useState<PadReading>();
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const p = firstPad();
      setPad(p ? { axes: [...p.axes], buttons: p.buttons.map((b) => ({ pressed: b.pressed, value: b.value })) } : undefined);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return pad;
}

/** Gráfico da reta: eixo de −1 a 1 na horizontal, valor na vertical; zona morta sombreada e a posição atual. */
function RangePlot({ binding, field, position }: { binding: GamepadBinding; field?: ParamField | undefined; position?: number | undefined }) {
  const styles = useStyles();
  const W = 260;
  const H = 130;
  const pad = 14;
  const { y1, y2 } = binding.line;
  const lo = Math.min(y1, y2);
  const hi = Math.max(y1, y2);
  const span = hi - lo || 1;
  const X = (x: number) => pad + ((x + 1) / 2) * (W - 2 * pad);
  const Y = (y: number) => H - pad - ((y - lo) / span) * (H - 2 * pad);
  const steps = 64;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const a = -1 + (2 * i) / steps;
    return `${X(a).toFixed(1)},${Y(axisToValue(a, binding)).toFixed(1)}`;
  }).join(' ');
  const d = binding.deadZone;
  const shown = (v: number) => `${showNumber(field ? siToShown(field, v) : v)}${field?.unit ? ` ${field.unit}` : ''}`;
  const now = position === undefined ? undefined : { x: X(Math.max(-1, Math.min(1, position))), y: Y(axisToValue(position, binding)) };
  return (
    <svg className={styles.plot} width={W} height={H} role="img" aria-label="Reta da faixa: posição do eixo e valor">
      <rect x={X(-d)} y={pad} width={X(d) - X(-d)} height={H - 2 * pad} fill={tokens.colorNeutralBackground3} />
      <line x1={X(-1)} y1={H - pad} x2={X(1)} y2={H - pad} stroke={tokens.colorNeutralStroke1} />
      <line x1={X(0)} y1={pad} x2={X(0)} y2={H - pad} stroke={tokens.colorNeutralStroke2} strokeDasharray="3 3" />
      <polyline points={points} fill="none" stroke={tokens.colorBrandForeground1} strokeWidth={2} />
      <text x={pad} y={H - 2} fontSize={10} fill={tokens.colorNeutralForeground3}>
        −1
      </text>
      <text x={W - pad} y={H - 2} fontSize={10} fill={tokens.colorNeutralForeground3} textAnchor="end">
        1
      </text>
      <text x={pad + 2} y={pad - 3} fontSize={10} fill={tokens.colorNeutralForeground3}>
        {shown(hi)}
      </text>
      <text x={pad + 2} y={H - pad - 3} fontSize={10} fill={tokens.colorNeutralForeground3}>
        {shown(lo)}
      </text>
      {now && <circle cx={now.x} cy={now.y} r={4} fill={tokens.colorPaletteRedForeground1} />}
    </svg>
  );
}

export function GamepadDialog({ app, editor, preset, onClose }: { app: App; editor?: PageEditor | undefined; preset?: readonly string[] | undefined; onClose: () => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  const variables = useMemo<GamepadVariable[]>(() => (editor ? pageVariables(editor.state.scene) : []), [editor]);
  const [list, setList] = useState<GamepadBinding[]>(() => {
    const saved = app.settings.value.gamepad;
    const first = preset?.[0];
    if (!first || saved.some((b) => b.variable === first)) return saved;
    const v = variables.find((x) => x.variable === first);
    return v ? [...saved, newBinding(v, saved.map((b) => b.alias))] : saved;
  });
  const [selected, setSelected] = useState(() => {
    const i = preset?.[0] ? list.findIndex((b) => b.variable === preset[0]) : -1;
    return i >= 0 ? i : 0;
  });
  const [capturing, setCapturing] = useState(false);
  const base = useRef<PadReading | undefined>(undefined);
  const pad = usePad();
  const b = list[selected];
  const variable = b ? variables.find((v) => v.variable === b.variable) : undefined;
  const repeated = repeatedAliases(list);
  const field = useMemo(() => {
    if (!b || !editor) return undefined;
    const [ident, ...rest] = b.variable.split('.');
    const item = editor.state.scene.components.get(ident ?? '');
    return item ? parameterFields([item.object], app.display.state.units).find((f) => f.ident === rest.join('.')) : undefined;
  }, [b, editor, app]);

  // Captura: a primeira entrada mexida desde que o campo recebeu o foco.
  useEffect(() => {
    if (!capturing || !pad || !b) return;
    if (!base.current) {
      base.current = pad;
      return;
    }
    const input = movedInput(base.current, pad);
    if (!input) return;
    setList((old) => old.map((x, i) => (i === selected ? { ...x, input } : x)));
    setCapturing(false);
    base.current = undefined;
  }, [capturing, pad, b, selected]);

  const change = (v: Partial<GamepadBinding>) => setList((old) => old.map((x, i) => (i === selected ? { ...x, ...v } : x)));
  const add = () => {
    const v = variables.find((x) => !list.some((y) => y.variable === x.variable)) ?? variables[0];
    if (!v) return;
    setList((old) => [...old, newBinding(v, old.map((x) => x.alias))]);
    setSelected(list.length);
  };
  const remove = () => {
    setList((old) => old.filter((_, i) => i !== selected));
    setSelected((i) => Math.max(0, i - 1));
  };
  const position = b?.input && pad ? inputPosition(pad, b.input) : undefined;
  const isValue = !variable || variable.kind === 'value';
  const y = (v: number) => (field ? siToShown(field, v) : v);
  const fromShown = (v: number) => (field ? shownToSI(field, v) : v);
  const unit = field?.unit ? ` (${field.unit})` : '';

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>Controle de jogo</DialogTitle>
          <DialogContent>
            <div className={styles.body}>
              <div>
                <div className={styles.list} role="listbox" aria-label="Atribuições">
                  {list.length === 0 && <div className={styles.empty}>Nenhuma atribuição.</div>}
                  {list.map((x, i) => (
                    <Button key={`${x.alias}${i}`} className={styles.item} appearance={i === selected ? 'primary' : 'subtle'} role="option" aria-selected={i === selected} onClick={() => setSelected(i)}>
                      <span className={styles.itemText}>
                        <span>{x.alias}</span>
                        <span className={i === selected ? undefined : styles.sub}>
                          {x.variable} · {inputLabel(x.input)}
                        </span>
                      </span>
                    </Button>
                  ))}
                </div>
                <div className={styles.buttons}>
                  <Button icon={<AddRegular />} disabled={!variables.length} onClick={add}>
                    Acrescentar
                  </Button>
                  <Button icon={<DeleteRegular />} disabled={!b} onClick={remove}>
                    Remover
                  </Button>
                </div>
              </div>
              {b ? (
                <div className={form.form}>
                  <Field label="Variável" hint={variable ? variable.label : 'Não encontrada na página ativa.'}>
                    <Select
                      value={b.variable}
                      onChange={(_, d) => {
                        const v = variables.find((x) => x.variable === d.value);
                        if (!v) return;
                        const fresh = newBinding(v);
                        change({ variable: v.variable, line: fresh.line, ...(b.alias === b.variable ? { alias: v.variable } : {}) });
                      }}
                    >
                      {!variable && <option value={b.variable}>{b.variable}</option>}
                      {variables.map((v) => (
                        <option key={v.variable} value={v.variable}>
                          {v.variable} — {v.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Apelido" {...(repeated.has(b.alias.trim().toLowerCase()) ? { validationState: 'warning' as const, validationMessage: 'Outro controle já tem este apelido.' } : {})}>
                    <Input value={b.alias} onChange={(_, d) => change({ alias: d.value })} />
                  </Field>
                  <Field label="Entrada" hint={pad ? (capturing ? 'Mexa o eixo ou aperte o botão desejado.' : 'Clique no campo e mexa o eixo ou aperte o botão.') : 'Nenhum controle encontrado: ligue o controle e aperte um botão dele.'}>
                    <Input
                      readOnly
                      value={capturing ? 'Aguardando…' : inputLabel(b.input)}
                      onFocus={() => {
                        base.current = undefined;
                        setCapturing(true);
                      }}
                      onBlur={() => setCapturing(false)}
                    />
                  </Field>
                  {isValue ? (
                    <>
                      <div className={form.row}>
                        <NumberField label="Zona morta (%)" value={Math.round(b.deadZone * 100)} min={0} max={90} integer onChange={(v) => change({ deadZone: v / 100 })} />
                        {position !== undefined && b.input?.kind === 'axis' && <Field label="Eixo agora">{showNumber(applyDeadZone(position, b.deadZone))}</Field>}
                      </div>
                      <div className={form.row}>
                        <NumberField label="Eixo em" value={b.line.x1} min={-1} max={1} width={70} onChange={(x1) => change({ line: { ...b.line, x1 } })} />
                        <NumberField label={`vale${unit}`} value={y(b.line.y1)} min={-1e12} max={1e12} width={100} onChange={(v) => change({ line: { ...b.line, y1: fromShown(v) } })} />
                        <NumberField label="Eixo em" value={b.line.x2} min={-1} max={1} width={70} onChange={(x2) => change({ line: { ...b.line, x2 } })} />
                        <NumberField label={`vale${unit}`} value={y(b.line.y2)} min={-1e12} max={1e12} width={100} onChange={(v) => change({ line: { ...b.line, y2: fromShown(v) } })} />
                      </div>
                      <RangePlot binding={b} field={field} position={b.input?.kind === 'axis' ? position : undefined} />
                    </>
                  ) : (
                    <div className={styles.sub}>Acionamento: o botão (ou o eixo além da metade) aciona {variable?.kind === 'momentary' ? 'enquanto apertado' : variable?.kind === 'selector' ? 'a próxima posição a cada aperto' : 'e solta a cada aperto'}.</div>
                  )}
                </div>
              ) : (
                <div className={styles.empty}>{variables.length ? 'Acrescente uma atribuição.' : 'A página ativa não tem parâmetros ajustáveis.'}</div>
              )}
            </div>
          </DialogContent>
          <DialogActions>
            <Button
              appearance="primary"
              onClick={() => {
                app.settings.update((s) => ({ ...s, gamepad: list.map((x) => ({ ...x, alias: x.alias.trim() || x.variable })) }));
                onClose();
              }}
            >
              OK
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
