/**
 * Painel de um osciloscópio (9.4), flutuante e arrastável pela barra de
 * título: a tela com a grade e os traços, e os controles giratórios de um
 * aparelho real (base de tempo, posições, escala por canal, disparo), com
 * as chaves de cada canal, os modos soma, XY e XYZ e as cores. A tela
 * redesenha a cada quadro da simulação.
 */
import { Button, Checkbox, makeStyles, Select, tokens } from '@fluentui/react-components';
import { DismissRegular } from '@fluentui/react-icons';
import { objectName } from '@sf/editor';
import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Knob } from './Knob.tsx';
import { channelColumns, type ScopeController, scopeSources, type ScopeWindow } from './scopes.ts';
import { drawScreen, formatSI, type SweepState } from './screen.ts';
import { type ChannelSettings, DIV_X, nearestStep, type ScopeSettings, TIME_STEPS, VOLT_STEPS } from './settings.ts';

const SCREEN_W = 400;
const SCREEN_H = 320;
/** Limite das posições e do nível, como a faixa dos parâmetros no Anexo A. */
const LIMIT = 200;

const useStyles = makeStyles({
  panel: {
    position: 'fixed',
    zIndex: 20,
    display: 'flex',
    flexDirection: 'column',
    maxHeight: 'calc(100vh - 16px)',
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow28,
    overflow: 'hidden',
  },
  title: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    padding: `2px 2px 2px ${tokens.spacingHorizontalM}`,
    backgroundColor: tokens.colorNeutralBackground3,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    fontWeight: tokens.fontWeightSemibold,
    cursor: 'move',
    userSelect: 'none',
    touchAction: 'none',
  },
  grow: { flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  body: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, padding: tokens.spacingHorizontalM, overflow: 'auto' },
  top: { display: 'flex', gap: tokens.spacingHorizontalL },
  screen: { display: 'flex', flexDirection: 'column', gap: '4px' },
  canvas: { display: 'block', borderRadius: tokens.borderRadiusSmall, border: `1px solid ${tokens.colorNeutralStroke1}` },
  status: { display: 'flex', justifyContent: 'space-between', fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2, fontVariantNumeric: 'tabular-nums' },
  side: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: '230px' },
  group: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  heading: { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground2 },
  row: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, flexWrap: 'wrap' },
  channels: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: tokens.spacingHorizontalS },
  color: { width: '26px', height: '20px', padding: 0, border: 'none', background: 'none', cursor: 'pointer', flexShrink: 0 },
  small: { minWidth: 0 },
});

const round = (v: number) => Number(v.toPrecision(10));
const clamp = (v: number) => Math.min(LIMIT, Math.max(-LIMIT, round(v)));
/** O valor `n` passos adiante na lista (dentro dela). */
const stepFrom = (list: readonly number[], v: number, n: number) => list[Math.min(list.length - 1, Math.max(0, nearestStep(list, v) + n))] as number;
/** Ângulo do botão de uma lista de passos: de -135° a +135°. */
const stepAngle = (list: readonly number[], i: number) => -135 + (270 * i) / Math.max(1, list.length - 1);
/** Ângulo de um botão sem fim: uma volta a cada 10 divisões. */
const turnAngle = (divs: number) => (divs * 36) % 360;

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const styles = useStyles();
  return <input type="color" className={styles.color} aria-label={label} title={label} value={value} onChange={(e) => onChange(e.target.value)} />;
}

const STATE_TEXT: Record<SweepState, string> = {
  waiting: 'Aguardando pontos',
  triggered: 'Disparado',
  searching: 'Sem disparo (rolando)',
  roll: 'Rolando',
};

export function ScopePanel({ scopes, win }: { scopes: ScopeController; win: ScopeWindow }) {
  const styles = useStyles();
  const { session, editor, ident, settings: s, key } = win;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<SweepState>('waiting');
  const object = editor.state.scene.components.get(ident)?.object;
  const sources = useMemo(() => scopeSources(session).filter((x) => !(x.editor === editor && x.ident === ident)), [session, editor, ident]);
  // As colunas só mudam com as fontes dos canais; mover o painel não redesenha.
  const sourceKey = s.channels.map((c) => c.source).join('\n');
  const columns = useMemo(() => channelColumns(session, { editor, ident, settings: s }), [session, editor, ident, sourceKey]);

  // Mudanças sobre os ajustes atuais do painel, não os do último desenho: passos seguidos se somam.
  type Patch<T, A extends unknown[] = []> = Partial<T> | ((cur: T, ...more: A) => Partial<T>);
  const set = (patch: Patch<ScopeSettings>) => scopes.update(key, (cur) => ({ ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) }));
  const setChannel = (k: number, patch: Patch<ChannelSettings, [ScopeSettings]>) =>
    set((cur) => ({ channels: cur.channels.map((c, j) => (j === k ? { ...c, ...(typeof patch === 'function' ? patch(c, cur) : patch) } : c)) }));

  // Redesenha a cada quadro da simulação e quando os ajustes mudam.
  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext('2d');
    if (!el || !g) return;
    const dpr = window.devicePixelRatio || 1;
    el.width = SCREEN_W * dpr;
    el.height = SCREEN_H * dpr;
    let frame = 0;
    const draw = () => {
      frame = 0;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      setState(drawScreen(g, SCREEN_W, SCREEN_H, { settings: s, ...(session.probe ? { ring: session.probe } : {}), columns }));
    };
    draw();
    const unsubscribe = session.frames.subscribe(() => {
      if (!frame) frame = requestAnimationFrame(draw);
    });
    return () => {
      unsubscribe();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [session, s, columns]);

  // Arrasto pela barra de título.
  const drag = useRef<{ dx: number; dy: number } | undefined>(undefined);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - win.x, dy: e.clientY - win.y };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const x = Math.min(window.innerWidth - 80, Math.max(-200, e.clientX - d.dx));
    const y = Math.min(window.innerHeight - 32, Math.max(0, e.clientY - d.dy));
    scopes.move(key, x, y);
  };
  const up = () => {
    drag.current = undefined;
  };

  const ti = nearestStep(TIME_STEPS, s.timebase / DIV_X);
  const c1 = s.channels[0] as ChannelSettings;
  const name = object ? objectName(object, ident) : ident;

  return (
    <div className={styles.panel} style={{ left: win.x, top: win.y }} role="dialog" aria-label={`Osciloscópio ${name}`} onPointerDownCapture={() => scopes.front(key)}>
      <div className={styles.title} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span className={styles.grow}>{name}</span>
        <Button appearance="subtle" size="small" icon={<DismissRegular />} aria-label="Fechar" title="Fechar" onClick={() => scopes.close(key)} />
      </div>
      <div className={styles.body}>
        <div className={styles.top}>
          <div className={styles.screen}>
            <canvas ref={canvas} className={styles.canvas} style={{ width: SCREEN_W, height: SCREEN_H }} />
            <div className={styles.status}>
              <span>
                {formatSI(s.timebase / DIV_X, 's')}/div · CH1 {formatSI(c1.perDiv, 'V')}/div
              </span>
              <span>{STATE_TEXT[state]}</span>
            </div>
          </div>
          <div className={styles.side}>
            <div className={styles.group}>
              <span className={styles.heading}>Horizontal</span>
              <div className={styles.row}>
                <Knob
                  label="Tempo/div"
                  text={`${formatSI(s.timebase / DIV_X, 's')}`}
                  angle={stepAngle(TIME_STEPS, ti)}
                  onStep={(n) => set((cur) => ({ timebase: round(DIV_X * stepFrom(TIME_STEPS, cur.timebase / DIV_X, n)) }))}
                />
                <Knob
                  label="Posição"
                  text={formatSI(s.offset, 's')}
                  angle={turnAngle(s.offset / (s.timebase / DIV_X))}
                  onStep={(n) => set((cur) => ({ offset: clamp(cur.offset + (n * cur.timebase) / (10 * DIV_X)) }))}
                  onReset={() => set({ offset: 0 })}
                />
              </div>
            </div>
            <div className={styles.group}>
              <span className={styles.heading}>Disparo (canal 1)</span>
              <div className={styles.row}>
                <Knob
                  label="Nível"
                  text={formatSI(s.level, 'V')}
                  angle={turnAngle(s.level / c1.perDiv)}
                  onStep={(n) => set((cur) => ({ level: clamp(cur.level + n * 0.1 * (cur.channels[0] as ChannelSettings).perDiv) }))}
                  onReset={() => set({ level: 0 })}
                  disabled={!s.trigger}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Checkbox label="Ligado" checked={s.trigger} onChange={(_, d) => set({ trigger: d.checked === true })} />
                  <Select size="small" aria-label="Borda do disparo" value={s.rising ? 'r' : 'f'} onChange={(_, d) => set({ rising: d.value === 'r' })} disabled={!s.trigger}>
                    <option value="r">Subida</option>
                    <option value="f">Descida</option>
                  </Select>
                </div>
              </div>
            </div>
            <div className={styles.group}>
              <span className={styles.heading}>Exibição</span>
              <div className={styles.row}>
                <Checkbox label="Soma" checked={s.sum} onChange={(_, d) => set({ sum: d.checked === true })} />
                <ColorInput label="Cor da soma" value={s.sumColor} onChange={(v) => set({ sumColor: v })} />
                <Checkbox label="XY" checked={s.xy} onChange={(_, d) => set({ xy: d.checked === true })} />
                <ColorInput label="Cor de XY" value={s.xyColor} onChange={(v) => set({ xyColor: v })} />
              </div>
              <div className={styles.row}>
                <Checkbox label="XYZ" checked={s.xyz} onChange={(_, d) => set({ xyz: d.checked === true })} />
                <ColorInput label="Cor de XYZ" value={s.xyzColor} onChange={(v) => set({ xyzColor: v })} />
                <span>Fundo</span>
                <ColorInput label="Cor do fundo" value={s.background} onChange={(v) => set({ background: v })} />
              </div>
            </div>
          </div>
        </div>
        <div className={styles.channels}>
          {s.channels.map((c, k) => {
            const vi = nearestStep(VOLT_STEPS, c.perDiv);
            const missing = columns[k] === undefined;
            return (
              <div key={k} className={styles.group}>
                <div className={styles.row}>
                  <Checkbox label={`CH${k + 1}`} checked={c.shown} onChange={(_, d) => setChannel(k, { shown: d.checked === true })} />
                  <ColorInput label={`Cor do canal ${k + 1}`} value={c.color} onChange={(v) => setChannel(k, { color: v })} />
                </div>
                {k > 0 && (
                  <Select
                    size="small"
                    className={styles.small}
                    aria-label={`Fonte do canal ${k + 1}`}
                    title="Osciloscópio cuja tensão o canal mostra"
                    value={c.source}
                    onChange={(_, d) => setChannel(k, { source: d.value })}
                  >
                    <option value="">(nenhum)</option>
                    {c.source && !sources.some((x) => x.name === c.source) && <option value={c.source}>{c.source}</option>}
                    {sources.map((x) => (
                      <option key={`${x.ident}`} value={x.name}>
                        {x.name}
                      </option>
                    ))}
                  </Select>
                )}
                <div className={styles.row} style={{ justifyContent: 'center', opacity: missing ? 0.6 : 1 }}>
                  <Knob
                    label="V/div"
                    text={formatSI(c.perDiv, 'V')}
                    angle={stepAngle(VOLT_STEPS, vi)}
                    onStep={(n) => setChannel(k, (cur) => ({ perDiv: stepFrom(VOLT_STEPS, cur.perDiv, n) }))}
                  />
                  <Knob
                    label="Posição"
                    text={formatSI(c.offset, 'V')}
                    angle={turnAngle(c.offset / c.perDiv)}
                    onStep={(n) => setChannel(k, (cur) => ({ offset: clamp(cur.offset + n * 0.1 * cur.perDiv) }))}
                    onReset={() => setChannel(k, { offset: 0 })}
                  />
                </div>
                <div className={styles.row}>
                  <Checkbox label="Inv." title="Inverter o canal" checked={c.invert} onChange={(_, d) => setChannel(k, { invert: d.checked === true })} />
                  <Checkbox label="CA" title="Acoplamento CA: tira o valor médio" checked={c.ac} onChange={(_, d) => setChannel(k, { ac: d.checked === true })} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
