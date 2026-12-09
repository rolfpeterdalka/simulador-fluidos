/**
 * Tabela das 256 camadas de desenho (5.10): número, descrição, cor, estilo,
 * espessura, "exibir" e "editar". Serve ao diálogo de camadas da página e
 * do nó do projeto e à página Camadas das opções. As linhas que diferem do
 * que vem de cima ficam marcadas e podem voltar ao herdado.
 */
import { Button, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowUndoRegular } from '@fluentui/react-icons';
import { FRAME_LAYER } from '@sf/document';
import type { LayerDef } from '@sf/editor';
import { COLOR_OPTIONS, DASH_OPTIONS, WIDTH_OPTIONS, widthLabel } from '../graphic/stroke-options.ts';

const useStyles = makeStyles({
  scroll: { overflowY: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: {
    borderCollapse: 'collapse',
    width: '100%',
    fontSize: tokens.fontSizeBase200,
    '& th': { position: 'sticky', top: 0, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '3px 6px', zIndex: 1 },
    '& td': { padding: '1px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
    '& input[type=text], & select': { fontSize: tokens.fontSizeBase200, width: '100%', boxSizing: 'border-box' },
  },
  changed: { fontWeight: tokens.fontWeightSemibold },
  swatch: { display: 'inline-block', width: '12px', height: '12px', border: `1px solid ${tokens.colorNeutralStroke1}`, verticalAlign: 'middle', marginRight: '4px' },
  colorCell: { display: 'flex', alignItems: 'center' },
});

const same = (a: LayerDef, b: LayerDef | undefined): boolean =>
  !!b && a.name === b.name && a.visible === b.visible && a.editable === b.editable && (a.color ?? '') === (b.color ?? '') && (a.dash ?? '') === (b.dash ?? '') && (a.width ?? 0) === (b.width ?? 0);

/** Camada com um campo trocado; vazio tira a cor, o estilo ou a espessura da camada. */
function withField(l: LayerDef, key: 'color' | 'dash' | 'width', value: string): LayerDef {
  const next: LayerDef = { ...l };
  delete next[key];
  if (key === 'color' && value) next.color = value;
  if (key === 'dash' && (value === 'dash' || value === 'dot' || value === 'dashdot')) next.dash = value;
  if (key === 'width' && Number(value) > 0) next.width = Number(value);
  return next;
}

export function LayerTable({ value, inherited, onChange, height = 360, from }: { value: readonly LayerDef[]; inherited: readonly LayerDef[]; onChange: (list: LayerDef[]) => void; height?: number; from: string }) {
  const styles = useStyles();
  const set = (i: number, l: LayerDef) => onChange(value.map((x, j) => (j === i ? l : x)));
  const changed = value.filter((l, i) => !same(l, inherited[i])).length;
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <span style={{ flex: 1 }}>{changed ? `${changed} camada(s) diferente(s) ${from} (em negrito).` : `Todas as camadas como ${from}.`}</span>
        <Button size="small" icon={<ArrowUndoRegular />} disabled={!changed} onClick={() => onChange([...inherited])}>
          Restaurar tudo
        </Button>
      </div>
      <div className={styles.scroll} style={{ height }}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th style={{ width: 34 }}>Nº</th>
              <th>Descrição</th>
              <th style={{ width: 130 }}>Cor</th>
              <th style={{ width: 110 }}>Estilo</th>
              <th style={{ width: 80 }}>Espessura</th>
              <th style={{ width: 44 }}>Exibir</th>
              <th style={{ width: 44 }}>Editar</th>
              <th style={{ width: 28 }} />
            </tr>
          </thead>
          <tbody>
            {value.map((l, i) => {
              const diff = !same(l, inherited[i]);
              const custom = l.color && !COLOR_OPTIONS.some((c) => c.value === l.color);
              return (
                <tr key={l.ident} className={diff ? styles.changed : undefined}>
                  <td>{l.ident}</td>
                  <td>
                    <input type="text" aria-label={`Descrição da camada ${l.ident}`} value={l.name} onChange={(e) => set(i, { ...l, name: e.target.value })} />
                  </td>
                  <td>
                    <span className={styles.colorCell}>
                      <span className={styles.swatch} style={{ background: l.color ?? 'transparent' }} />
                      <select aria-label={`Cor da camada ${l.ident}`} value={l.color ?? ''} onChange={(e) => set(i, withField(l, 'color', e.target.value))}>
                        {custom && <option value={l.color}>Personalizada</option>}
                        {COLOR_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.value ? c.label : 'Do objeto'}
                          </option>
                        ))}
                      </select>
                    </span>
                  </td>
                  <td>
                    <select aria-label={`Estilo da camada ${l.ident}`} value={l.dash ?? ''} onChange={(e) => set(i, withField(l, 'dash', e.target.value))}>
                      {DASH_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.value ? c.label : 'Do objeto'}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select aria-label={`Espessura da camada ${l.ident}`} value={l.width ? String(l.width) : ''} onChange={(e) => set(i, withField(l, 'width', e.target.value))}>
                      <option value="">Do objeto</option>
                      {l.width && !WIDTH_OPTIONS.some((c) => c.value === String(l.width)) && <option value={String(l.width)}>{widthLabel(l.width)}</option>}
                      {WIDTH_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input type="checkbox" aria-label={`Exibir a camada ${l.ident}`} checked={l.visible} onChange={(e) => set(i, { ...l, visible: e.target.checked })} />
                  </td>
                  <td>
                    <input type="checkbox" aria-label={`Editar a camada ${l.ident}`} checked={l.editable} disabled={l.ident === FRAME_LAYER} onChange={(e) => set(i, { ...l, editable: e.target.checked })} />
                  </td>
                  <td>
                    {diff && inherited[i] && (
                      <Button size="small" appearance="subtle" icon={<ArrowUndoRegular />} title="Voltar ao herdado" aria-label={`Voltar a camada ${l.ident} ao herdado`} onClick={() => set(i, inherited[i] as LayerDef)} />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
