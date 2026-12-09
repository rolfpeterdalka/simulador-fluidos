/** Controles de zoom da barra de status (4.1): botões, controle deslizante e valor. */
import { Button, Input, makeStyles, Slider, Tooltip } from '@fluentui/react-components';
import { type PageEditor, percentOf, MAX_PERCENT, MIN_PERCENT } from '@sf/editor';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';

const useStyles = makeStyles({
  zoom: { display: 'flex', alignItems: 'center', gap: '2px' },
  slider: { width: '140px' },
  value: { width: '64px' },
});

/** Posição do controle deslizante, em escala logarítmica de MIN_PERCENT a MAX_PERCENT. */
const STEPS = 1000;
const toSlider = (percent: number) => Math.round((Math.log(percent / MIN_PERCENT) / Math.log(MAX_PERCENT / MIN_PERCENT)) * STEPS);
const fromSlider = (v: number) => MIN_PERCENT * (MAX_PERCENT / MIN_PERCENT) ** (v / STEPS);

function ZoomButton({ app, id }: { app: App; id: string }) {
  const c: Command | undefined = app.commands.get(id);
  if (!c) return null;
  const Icon = c.icon;
  return (
    <Tooltip content={app.commands.shortcut(c) ? `${c.label} (${app.commands.shortcut(c)})` : c.label} relationship="label">
      <Button size="small" appearance="subtle" icon={Icon ? <Icon /> : undefined} disabled={!app.isEnabled(c)} onClick={() => app.execute(id)} />
    </Tooltip>
  );
}

export function ZoomControls({ app, editor }: { app: App; editor: PageEditor }) {
  const styles = useStyles();
  const view = useSyncExternalStore(editor.subscribe, () => editor.state.view);
  const percent = percentOf(view);
  const [text, setText] = useState('');
  useEffect(() => setText(`${Math.round(percent)} %`), [percent]);
  const apply = () => {
    const p = Number(text.replace('%', '').replace(',', '.').trim());
    if (Number.isFinite(p) && p > 0) editor.zoomPercent(Math.min(Math.max(p, MIN_PERCENT), MAX_PERCENT));
    else setText(`${Math.round(percent)} %`);
  };
  return (
    <div className={styles.zoom}>
      {['view.zoomAll', 'view.zoom100', 'view.zoomArea', 'view.lastView'].map((id) => (
        <ZoomButton key={id} app={app} id={id} />
      ))}
      <Slider
        className={styles.slider}
        size="small"
        min={0}
        max={STEPS}
        value={toSlider(percent)}
        aria-label="Zoom"
        onChange={(_, d) => editor.zoomBy(fromSlider(d.value) / percent)}
      />
      <Input
        className={styles.value}
        size="small"
        aria-label="Valor do zoom"
        value={text}
        onChange={(_, d) => setText(d.value)}
        onBlur={apply}
        onKeyDown={(e) => {
          if (e.key === 'Enter') apply();
        }}
      />
    </div>
  );
}
