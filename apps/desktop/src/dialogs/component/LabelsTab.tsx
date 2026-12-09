/**
 * Aba "Rótulos de conectores" (5.12): para cada conector lógico do
 * componente, o rótulo (com os em uso do mesmo tipo como sugestões) e o
 * principal ao qual ele fica vinculado; na válvula, é a escolha da bobina
 * de cada lado. O conector do campo em foco pisca na pré-visualização.
 */
import { makeStyles, tokens } from '@fluentui/react-components';
import { bindingIndex } from '@sf/document';
import { LABEL_TYPES } from '@sf/circuit';
import { type ConnectorRef, labelsInUse, type LinkLabelChange, mainCandidates, type PageEditor } from '@sf/editor';
import { useMemo, useState } from 'react';
import { LABEL_KIND, LabelInput, MainSelect } from '../link/fields.tsx';
import { SymbolPreview } from './SymbolPreview.tsx';

/** Rascunho por conector (chave da cena): texto e vínculo. */
export type LabelsDraft = Readonly<Record<string, { text: string; link: string }>>;

const useStyles = makeStyles({
  grid: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) minmax(0, 1.4fr)', gap: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`, alignItems: 'center' },
  head: { color: tokens.colorNeutralForeground3 },
  name: { whiteSpace: 'nowrap' },
});

/** Conectores lógicos de um componente, como a aba os mostra. */
export function labelConnectors(editor: PageEditor, ident: string): { key: string; name: string; type: string; text: string; link: string }[] {
  const item = editor.state.scene.components.get(ident);
  if (!item) return [];
  const o = item.object;
  return item.connectors
    .filter((c) => LABEL_TYPES.has(c.type))
    .map((c) => {
      const b = o.connectors[bindingIndex(o.connectors, c.key)];
      return { key: c.key, name: c.name, type: c.type, text: b?.label ?? '', link: b?.labelLink ?? '' };
    });
}

/** Mudanças do rascunho para `applyLinkLabels`: só o que mudou. */
export function labelChanges(editor: PageEditor, ident: string, draft: LabelsDraft): (ConnectorRef & LinkLabelChange)[] {
  return labelConnectors(editor, ident).flatMap((c) => {
    const d = draft[c.key];
    if (!d) return [];
    const change: LinkLabelChange = {};
    if (d.text.trim() !== c.text) change.label = d.text;
    if (d.link !== c.link) change.link = d.link || undefined;
    return Object.keys(change).length ? [{ ident, key: c.key, ...change }] : [];
  });
}

export function LabelsTab({ editor, ident, draft, onChange }: { editor: PageEditor; ident: string; draft: LabelsDraft; onChange: (d: LabelsDraft) => void }) {
  const styles = useStyles();
  const scene = editor.state.scene;
  const item = scene.components.get(ident);
  const rows = useMemo(() => labelConnectors(editor, ident), [editor, ident]);
  const [focus, setFocus] = useState<string>();
  if (!item) return null;
  return (
    <>
      <SymbolPreview symbol={item.symbol} width={420} height={140} {...(focus ? { highlight: focus } : {})} />
      <div className={styles.grid}>
        <span className={styles.head}>Conector</span>
        <span className={styles.head}>Rótulo</span>
        <span className={styles.head}>Principal (vincular)</span>
        {rows.map((r) => {
          const d = draft[r.key] ?? { text: r.text, link: r.link };
          const candidates = mainCandidates(scene, { ident, key: r.key });
          const main = d.link ? candidates.find((c) => `${c.ident}.${c.key}` === d.link) : undefined;
          const set = (next: Partial<typeof d>) => onChange({ ...draft, [r.key]: { ...d, ...next } });
          return (
            <div key={r.key} style={{ display: 'contents' }} onFocusCapture={() => setFocus(r.name)} onBlurCapture={() => setFocus(undefined)}>
              <span className={styles.name} title={`Rótulo ${LABEL_KIND[r.type] ?? r.type}`}>
                {r.key}
              </span>
              <LabelInput value={main?.text || d.text} options={labelsInUse(scene, r.type)} disabled={!!main?.text} label={`Rótulo de ${r.key}`} onChange={(text) => set({ text })} />
              <MainSelect
                value={d.link}
                candidates={candidates}
                label={`Principal de ${r.key}`}
                onChange={(link) => {
                  const m = candidates.find((c) => `${c.ident}.${c.key}` === link);
                  set({ link, ...(m?.text ? { text: m.text } : {}) });
                }}
              />
            </div>
          );
        })}
      </div>
    </>
  );
}
