/**
 * Aba Fios do símbolo de cabo (6.6): o cabo do projeto para o qual ele
 * aponta e o fio de cada linha cruzada pelo traço (automático: o próximo
 * livre, em ordem ao longo do traço). Chicote é só gráfico: sem cabo.
 */
import { Field, makeStyles, Select, tokens } from '@fluentui/react-components';
import { assignWires, type PageEditor, readWires } from '@sf/editor';
import { useMemo } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';

const useStyles = makeStyles({
  wrap: { maxHeight: '34vh', overflowY: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}` },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: tokens.fontSizeBase200 },
  head: { position: 'sticky', top: 0, background: tokens.colorNeutralBackground3, textAlign: 'left', padding: '4px 6px' },
  cell: { padding: '2px 6px', borderTop: `1px solid ${tokens.colorNeutralStroke3}` },
});

interface Props {
  app: App;
  editor: PageEditor;
  ident: string;
  harness: boolean;
  cable: string;
  wires: string;
  onChange: (cable: string, wires: string) => void;
}

/** Pontas da linha: identificação e conector, ou "derivação". */
function lineLabel(editor: PageEditor, id: string): string {
  const line = editor.lineItem(id);
  if (!line) return id;
  const end = (key: string) => {
    const owner = key.slice(0, key.lastIndexOf('.'));
    const c = editor.state.scene.components.get(owner);
    if (!c) return 'derivação';
    const name = c.connectors.find((k) => `${owner}.${k.key}` === key)?.name ?? '';
    return `${c.object.dki?.designation?.value ?? owner}${name ? `:${name}` : ''}`;
  };
  return `${end(line.ends[0])} – ${end(line.ends[1])}`;
}

export function WiresTab({ app, editor, ident, harness, cable, wires, onChange }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const cables = useMemo(() => app.project.cables(), [app]);
  const scene = editor.state.scene;
  const lines = useMemo(() => (scene ? editor.cableLines(ident) : []), [editor, ident, scene]);
  const project = cables.find((c) => c.name === cable);
  const chosen = readWires(wires);
  const shown = assignWires(lines, chosen, project?.wires ?? 0);
  const count = project?.wires ?? 0;
  const set = (line: string, wire: string) => {
    const next = { ...chosen };
    if (wire) next[line] = wire;
    else delete next[line];
    // Só as linhas ainda cruzadas ficam gravadas.
    const kept = Object.fromEntries(Object.entries(next).filter(([l]) => lines.includes(l)));
    onChange(cable, Object.keys(kept).length ? JSON.stringify(kept) : '');
  };

  if (harness) return <span className={form.note}>Chicote: só gráfico, sem cabo do projeto e fora das listas de cabos. Desligue "Chicote" em Parâmetros para apontar para um cabo.</span>;

  return (
    <div className={form.form}>
      <Field label="Cabo do projeto" hint={cables.length ? 'Vários símbolos podem apontar para o mesmo cabo (cabo que atravessa páginas).' : 'Crie cabos em Projeto > Cabos.'}>
        <Select value={cable} onChange={(_, d) => onChange(d.value, wires)}>
          <option value="">(nenhum)</option>
          {cables.map((c) => (
            <option key={c.name} value={c.name}>
              {`${c.name} — ${c.wires} fios${c.description ? `, ${c.description}` : ''}`}
            </option>
          ))}
          {cable && !project && <option value={cable}>{`${cable} (não existe no projeto)`}</option>}
        </Select>
      </Field>
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {['Nº', 'Linha', 'Fio'].map((h) => (
                <th key={h} className={styles.head}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l}>
                <td className={styles.cell}>{i + 1}</td>
                <td className={styles.cell}>{lineLabel(editor, l)}</td>
                <td className={styles.cell}>
                  <Select size="small" value={chosen[l] ?? ''} onChange={(_, d) => set(l, d.value)}>
                    <option value="">{`Automático (${shown.get(l) ?? 'sem fio'})`}</option>
                    {Array.from({ length: count }, (_, k) => String(k + 1)).map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                    <option value="PE">PE</option>
                  </Select>
                </td>
              </tr>
            ))}
            {!lines.length && (
              <tr>
                <td className={styles.cell} colSpan={3}>
                  O traço do cabo não cruza nenhuma linha.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
