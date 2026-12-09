/**
 * Rótulos de acionamento (10.3): no diálogo do cilindro ou da própria
 * régua, as seis marcas com rótulo, posição inicial e final em mm a partir
 * da posição recuada. Início vazio deixa a marca sem uso; fim vazio é igual
 * ao início (acionamento só na passagem pelo ponto). Ao gravar, a régua
 * aparece sobre o cilindro se ainda não houver uma encaixada.
 */
import { Input, makeStyles, tokens } from '@fluentui/react-components';
import { cleanNumber } from '@sf/document';
import { labelsInUse, type PageEditor, RULER_MARKS, type RulerMark, rulerMarks } from '@sf/editor';
import { LabelInput } from '../link/fields.tsx';

/** Rascunho: textos como digitados. */
export type MarksDraft = readonly { text: string; start: string; end: string }[];

const useStyles = makeStyles({
  grid: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr)', gap: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`, alignItems: 'center' },
  head: { color: tokens.colorNeutralForeground3 },
  note: { color: tokens.colorNeutralForeground3 },
});

/** A régua do componente: ele mesmo, ou a encaixada no cilindro. */
export function rulerOf(editor: PageEditor, ident: string): string | undefined {
  const { scene } = editor.state;
  if (scene.rulers.has(ident)) return ident;
  return [...scene.rulers].find(([, r]) => r.cylinder === ident)?.[0];
}

/** Marcas gravadas como rascunho (sem régua, vazias). */
export function marksDraft(editor: PageEditor, ident: string): MarksDraft {
  const ruler = rulerOf(editor, ident);
  const o = ruler ? editor.state.scene.components.get(ruler)?.object : undefined;
  const marks = o ? rulerMarks(o) : [];
  const mm = (v: number | undefined) => (v === undefined || v < 0 ? '' : cleanNumber(v));
  return Array.from({ length: RULER_MARKS }, (_, i) => ({ text: marks[i]?.text ?? '', start: mm(marks[i]?.start), end: marks[i] && marks[i].end !== marks[i].start ? mm(marks[i].end) : '' }));
}

/** Marcas do rascunho, ou a primeira linha com número ilegível. */
export function readMarks(draft: MarksDraft): { marks: RulerMark[] } | { error: string } {
  const marks: RulerMark[] = [];
  for (const [i, d] of draft.entries()) {
    const num = (s: string) => (s.trim() === '' ? undefined : Number(s.trim().replace(',', '.')));
    const start = num(d.start);
    const end = num(d.end);
    if ((start !== undefined && !(Number.isFinite(start) && start >= 0)) || (end !== undefined && !(Number.isFinite(end) && end >= 0))) return { error: `Marca ${i + 1}: posição inválida (mm, a partir de 0).` };
    if (start === undefined && end !== undefined) return { error: `Marca ${i + 1}: falta a posição inicial.` };
    if (start !== undefined && end !== undefined && end < start) return { error: `Marca ${i + 1}: a posição final é menor que a inicial.` };
    if (d.text.trim() && start === undefined) return { error: `Marca ${i + 1}: falta a posição do rótulo ${d.text.trim()}.` };
    marks.push({ text: d.text.trim(), start: start ?? -1, end: end ?? start ?? -1 });
  }
  return { marks };
}

export function MarksTab({ editor, ident, draft, onChange }: { editor: PageEditor; ident: string; draft: MarksDraft; onChange: (d: MarksDraft) => void }) {
  const styles = useStyles();
  const options = labelsInUse(editor.state.scene, 'mechanical-label');
  const attached = rulerOf(editor, ident);
  const set = (i: number, patch: Partial<MarksDraft[number]>) => onChange(draft.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  return (
    <>
      <span className={styles.note}>
        {attached || editor.state.scene.rulers.has(ident)
          ? 'Uma chave ou um sensor com o mesmo rótulo fica acionado enquanto o êmbolo está entre o início e o fim.'
          : 'Ao gravar, a régua com estas marcas aparece sobre o cilindro.'}
      </span>
      <div className={styles.grid}>
        <span className={styles.head}>Marca</span>
        <span className={styles.head}>Rótulo</span>
        <span className={styles.head}>Início (mm)</span>
        <span className={styles.head}>Fim (mm)</span>
        {draft.map((d, i) => (
          <div key={i} style={{ display: 'contents' }}>
            <span>{`S${i + 1}`}</span>
            <LabelInput value={d.text} options={options} label={`Rótulo da marca ${i + 1}`} onChange={(text) => set(i, { text })} />
            <Input value={d.start} aria-label={`Início da marca ${i + 1}`} onChange={(_, v) => set(i, { start: v.value })} />
            <Input value={d.end} aria-label={`Fim da marca ${i + 1}`} placeholder={d.start} onChange={(_, v) => set(i, { end: v.value })} />
          </div>
        ))}
      </div>
    </>
  );
}
