/**
 * Propriedades do instrumento virtual (9.2): descrição, filtro elétrico ou
 * fluídico, grandeza, símbolo e unidade no mostrador, e as pontas
 * (recolocar, apagar, inverter o sentido trocando os cabos). Aberto com
 * duplo clique na edição e com um clique na simulação.
 */
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  Radio,
  RadioGroup,
  Select,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { ArrowSwapRegular } from '@fluentui/react-icons';
import { endpointObject, findObject, type InstrumentObject, type InstrumentProps, type InstrumentQuantity } from '@sf/document';
import { acceptsTip, INSTRUMENT_INFO, INSTRUMENT_QUANTITIES, type InstrumentFilter, objectName, type PageEditor, type TipColor, tipsOf } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';

const FILTER_LABEL: Record<InstrumentFilter, string> = { electric: 'Elétrico', fluid: 'Fluídico' };
const TIP_LABEL: Record<TipColor, string> = { red: 'Ponta vermelha', black: 'Ponta preta' };

const useStyles = makeStyles({
  tips: { display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', alignItems: 'center', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS },
  swatch: { width: '10px', height: '10px', borderRadius: '50%', display: 'inline-block', marginRight: tokens.spacingHorizontalXS },
});

type Draft = Pick<InstrumentObject, 'quantity' | 'red' | 'black' | 'description' | 'showDescription' | 'showSymbol' | 'showUnit'>;

interface Props {
  editor: PageEditor;
  ident: string;
  onClose: () => void;
}

/** Pontas que não servem para a grandeza saem; com uma ponta só, fica a vermelha. */
function normalized(editor: PageEditor, d: Draft): Draft {
  const ends = editor.state.scene.ends;
  const fits = (end: string | undefined) => {
    const e = end === undefined ? undefined : ends.get(end);
    return e !== undefined && acceptsTip(d.quantity, e);
  };
  const out: Draft = { ...d };
  if (!fits(out.red)) delete out.red;
  if (!fits(out.black)) delete out.black;
  if (tipsOf(out.quantity) === 1 && out.red && out.black) delete out.black;
  return out;
}

export function InstrumentDialog({ editor, ident, onClose }: Props) {
  const form = useFormStyles();
  const styles = useStyles();
  const item = editor.instrumentItem(ident);
  const o = item?.object;
  const [draft, setDraft] = useState<Draft>(() => ({
    ...(o?.quantity ? { quantity: o.quantity } : {}),
    ...(o?.red ? { red: o.red } : {}),
    ...(o?.black ? { black: o.black } : {}),
    description: o?.description ?? '',
    showDescription: o?.showDescription ?? false,
    showSymbol: o?.showSymbol ?? true,
    showUnit: o?.showUnit ?? true,
  }));
  if (!item || !o) return null;

  const filter: InstrumentFilter | undefined = draft.quantity ? INSTRUMENT_INFO[draft.quantity].filter : undefined;
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const choose = (q: InstrumentQuantity) => set({ quantity: q });
  const lost = (['red', 'black'] as const).filter((w) => draft[w] !== undefined && normalized(editor, draft)[w] === undefined);

  const where = (end: string | undefined) => {
    if (!end) return 'não colocada';
    const object = endpointObject(end);
    const target = findObject(editor.state.page.objects, object);
    if (target?.kind === 'junction') return `derivação ${object}`;
    return `${objectName(target, object)}, conector ${end.slice(object.length + 1).replace(/#\d+$/, '')}`;
  };

  /** Grava o rascunho numa edição só; devolve se algo mudou. */
  const save = () => {
    const d = normalized(editor, draft);
    const props: InstrumentProps = {
      quantity: d.quantity,
      red: d.red,
      black: d.black,
      description: d.description?.trim() || undefined,
      showDescription: d.showDescription || undefined,
      showSymbol: d.showSymbol === false ? false : undefined,
      showUnit: d.showUnit === false ? false : undefined,
    };
    const changed = (Object.keys(props) as (keyof InstrumentProps)[]).some((k) => props[k] !== o[k]);
    if (changed) editor.applyInstrument(ident, props);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
    onClose();
  };

  const replace = (which: TipColor) => {
    save();
    onClose();
    editor.replaceTip(ident, which);
  };

  const tipsShown: readonly TipColor[] = ['red', 'black'];

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 480, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Instrumento virtual</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <div className={form.row}>
                  <Field label="Descrição" className={form.grow}>
                    <Input value={draft.description ?? ''} onChange={(_, d) => set({ description: d.value })} />
                  </Field>
                  <Checkbox label="Mostrar" checked={draft.showDescription === true} disabled={!draft.description?.trim()} onChange={(_, d) => set({ showDescription: d.checked === true })} />
                </div>
                <Field label="Filtro">
                  <RadioGroup
                    layout="horizontal"
                    value={filter ?? ''}
                    onChange={(_, d) => choose(d.value === 'electric' ? 'voltage' : 'pressure')}
                  >
                    {(Object.keys(FILTER_LABEL) as InstrumentFilter[]).map((f) => (
                      <Radio key={f} value={f} label={FILTER_LABEL[f]} />
                    ))}
                  </RadioGroup>
                </Field>
                <Field label="Grandeza medida" {...(lost.length ? { hint: `${lost.map((w) => TIP_LABEL[w]).join(' e ')}: não serve para esta grandeza e sai ao gravar.` } : {})}>
                  <Select value={draft.quantity ?? ''} onChange={(_, d) => choose(d.value as InstrumentQuantity)}>
                    {!draft.quantity && <option value="">Universal (escolhida pela primeira ponta)</option>}
                    {INSTRUMENT_QUANTITIES.filter((q) => !filter || INSTRUMENT_INFO[q].filter === filter).map((q) => (
                      <option key={q} value={q}>
                        {INSTRUMENT_INFO[q].label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className={form.row}>
                  <Checkbox
                    label={`Mostrar símbolo da grandeza${draft.quantity ? ` (${INSTRUMENT_INFO[draft.quantity].symbol})` : ''}`}
                    checked={draft.showSymbol !== false}
                    onChange={(_, d) => set({ showSymbol: d.checked === true })}
                  />
                  <Checkbox label="Mostrar unidade" checked={draft.showUnit !== false} onChange={(_, d) => set({ showUnit: d.checked === true })} />
                </div>
                <Field label="Pontas" hint={tipsOf(draft.quantity) === 1 ? 'Corrente, vazão e pressão usam uma ponta; positivo entrando no componente pela ponta vermelha.' : 'Positivo com o valor maior na ponta vermelha.'}>
                  <div className={styles.tips}>
                    {tipsShown.map((w) => (
                      <div key={w} style={{ display: 'contents' }}>
                        <span>
                          <span className={styles.swatch} style={{ background: w === 'red' ? '#d13438' : '#242424' }} />
                          {TIP_LABEL[w]}
                        </span>
                        <span className={form.note}>{where(draft[w])}</span>
                        <Button size="small" onClick={() => replace(w)}>
                          Recolocar
                        </Button>
                        <Button size="small" disabled={!draft[w]} onClick={() => set({ [w]: undefined })}>
                          Apagar
                        </Button>
                      </div>
                    ))}
                  </div>
                </Field>
                <div>
                  <Button icon={<ArrowSwapRegular />} disabled={!draft.red && !draft.black} onClick={() => set({ red: draft.black, black: draft.red })}>
                    Inverter sentido da medição
                  </Button>
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              <Button type="submit" appearance="primary">
                OK
              </Button>
              <Button onClick={onClose}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
