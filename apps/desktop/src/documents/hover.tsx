/**
 * Dicas sobre a área de desenho (4.7): os avisos da verificação em segundo
 * plano, que também marcam os objetos com problema, e as principais
 * propriedades do componente sob o mouse.
 */
import { makeStyles, tokens } from '@fluentui/react-components';
import { getClass } from '@sf/catalog';
import { findObject } from '@sf/document';
import { type PageEditor, parameterFields } from '@sf/editor';
import { useEffect, useMemo, useState } from 'react';
import type { App } from '../app/app.ts';

/** Espera depois da última edição antes de verificar de novo. */
const CHECK_DELAY_MS = 400;
/** Espera com o mouse parado antes de mostrar a dica. */
export const TIP_DELAY_MS = 600;
/** Parâmetros mostrados na dica de propriedades. */
const TIP_PARAMS = 5;

export interface Warnings {
  /** Textos dos avisos por objeto envolvido. */
  byObject: ReadonlyMap<string, readonly string[]>;
  idents: ReadonlySet<string>;
}

/** Verificação em segundo plano (4.7): roda as verificações ligadas (5.14) depois de cada mudança da página. */
export function useBackgroundCheck(app: App, editor: PageEditor, page: unknown, on: boolean): Warnings | undefined {
  const [found, setFound] = useState<Warnings>();
  useEffect(() => {
    if (!on) {
      setFound(undefined);
      return;
    }
    const timer = setTimeout(() => {
      const byObject = new Map<string, string[]>();
      for (const m of editor.check({ enabled: app.enabledChecks(), project: app.references.projectOf(editor) })) for (const id of m.objects) byObject.set(id, [...(byObject.get(id) ?? []), m.text]);
      setFound({ byObject, idents: new Set(byObject.keys()) });
    }, CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [app, editor, page, on]);
  return found;
}

export interface Tip {
  x: number;
  y: number;
  title?: string;
  lines: readonly string[];
  warnings: readonly string[];
}

/** O que a dica mostra para o ponto da janela; nada quando não há objeto ou nada a dizer. */
export function tipAt(app: App, editor: PageEditor, screen: { x: number; y: number }, warnings: Warnings | undefined, properties: boolean): Omit<Tip, 'x' | 'y'> | undefined {
  const ident = editor.propertiesTarget(screen) ?? editor.lineUnder(screen);
  if (!ident) return undefined;
  const warned = warnings?.byObject.get(ident) ?? [];
  const o = properties ? findObject(editor.state.page.objects, ident) : undefined;
  const cls = o?.kind === 'component' && !o.graphic && o.objectRef ? getClass(o.objectRef) : undefined;
  if (!cls && !warned.length) return undefined;
  if (!cls || o?.kind !== 'component') return { lines: [], warnings: warned };
  const designation = o.dki?.designation?.value;
  const lines = parameterFields([o], app.display.state.units)
    .filter((f) => f.value !== undefined && f.value !== '')
    .slice(0, TIP_PARAMS)
    .map((f) => `${f.label}: ${f.value}${f.unit ? ` ${f.unit}` : ''}`);
  return { title: designation ? `${designation} – ${cls.title}` : cls.title, lines, warnings: warned };
}

const useStyles = makeStyles({
  tip: {
    position: 'fixed',
    zIndex: 1000,
    pointerEvents: 'none',
    maxWidth: '320px',
    padding: '6px 8px',
    background: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow8,
    fontSize: tokens.fontSizeBase200,
    lineHeight: 1.35,
  },
  title: { fontWeight: tokens.fontWeightSemibold },
  warning: { color: tokens.colorPaletteDarkOrangeForeground1 },
});

export function HoverTip({ tip }: { tip: Tip }) {
  const styles = useStyles();
  const style = useMemo(() => ({ left: tip.x + 14, top: tip.y + 18 }), [tip.x, tip.y]);
  return (
    <div className={styles.tip} style={style} role="tooltip">
      {tip.title && <div className={styles.title}>{tip.title}</div>}
      {tip.lines.map((l) => (
        <div key={l}>{l}</div>
      ))}
      {tip.warnings.map((w) => (
        <div key={w} className={styles.warning}>
          ⚠ {w}
        </div>
      ))}
    </div>
  );
}
