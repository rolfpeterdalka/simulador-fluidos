/**
 * Propriedades de uma linha (5.5), para o trecho até o próximo conector ou
 * derivação: Geral (identificação, descrição, camada), Desenho (cor,
 * estilo, espessura, pontas, ligação reta), Modelo (linhas fluídicas:
 * ideal, tubo, mangueira ou linha longa, 14.9 e 15.10), Dados de catálogo e
 * Atributos do usuário.
 */
import { LayerOptions } from '../layers/LayerOptions.tsx';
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
  makeStyles,
  MessageBar,
  MessageBarBody,
  Select,
  Tab,
  TabList,
  tokens,
} from '@fluentui/react-components';
import type { LineLook, TerminalBridge } from '@sf/document';
import { holderFor, type LineChanges, type LineModel, type PageEditor, parameterFields, type DisplayUnits } from '@sf/editor';
import { argbToCss, type Cap, capFromXml, capToXml, cssToArgb } from '@sf/symbols';
import { type FormEvent, useMemo, useState } from 'react';
import { AttributesTab } from '../component/AttributesTab.tsx';
import { CatalogTab } from '../component/CatalogTab.tsx';
import { changeUnit, type DialogDraft, EMPTY_DRAFT, editParam, finish, type GeneralChanges } from '../component/draft.ts';
import { useFormStyles } from '../component/fields.tsx';
import { ParametersTab } from '../component/ParametersTab.tsx';
import { ChoiceSelect, ColorField } from '../graphic/controls.tsx';
import { CAP_OPTIONS, DASH_OPTIONS, WIDTH_OPTIONS } from '../graphic/stroke-options.ts';

const useStyles = makeStyles({
  surface: { width: '620px', maxWidth: '95vw' },
  tabs: { flexWrap: 'wrap' },
  page: { minHeight: '300px', paddingTop: tokens.spacingVerticalS },
});

const DOMAIN_LABEL: Readonly<Record<string, string>> = {
  pneumatic: 'pneumática',
  hydraulic: 'hidráulica',
  electric: 'elétrica',
  digital: 'digital',
  mechanical: 'mecânica',
  grafcet: 'GRAFCET',
};

type TabId = 'general' | 'drawing' | 'model' | 'catalog' | 'attributes';

interface Props {
  editor: PageEditor;
  ident: string;
  /** Unidades de exibição (4.9). */
  units?: DisplayUnits;
  onClose: () => void;
}

export function LineDialog({ editor, ident, units, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const page = editor.state.page;
  const fields = useMemo(() => editor.lineFields(ident), [editor, ident]);
  const [tab, setTab] = useState<TabId>('general');
  const [changes, setChanges] = useState<GeneralChanges>({});
  const [look, setLook] = useState<LineLook>();
  const [model, setModel] = useState<LineModel>();
  /** Ponte entre bornes (6.6), só em linhas elétricas: '' nenhuma. */
  const storedBridge = editor.lineItem(ident)?.object.bridge;
  const [bridge, setBridge] = useState<string>(storedBridge?.kind ?? '');
  const [bridgeLevel, setBridgeLevel] = useState(String(storedBridge?.level ?? 1));
  const [draft, setDraft] = useState<DialogDraft>(EMPTY_DRAFT);
  const [advanced, setAdvanced] = useState(false);
  const [error, setError] = useState<string>();
  const chosen = model ?? fields?.model;
  const params = useMemo(() => {
    const holder = fields && chosen ? holderFor(fields, chosen) : undefined;
    if (!holder || !chosen) return [];
    return parameterFields([holder], units)
      .filter((f) => chosen.params.includes(f.ident))
      .sort((a, b) => chosen.params.indexOf(a.ident) - chosen.params.indexOf(b.ident));
  }, [fields, chosen, units]);
  if (!fields || !chosen) return null;

  const current = look ?? fields.look;
  const setLookPart = (p: Partial<LineLook>) => {
    const next: LineLook = { ...current, ...p };
    for (const k of Object.keys(next) as (keyof LineLook)[]) if (next[k] === undefined) delete next[k];
    setLook(next);
  };
  const attributes = changes.attributes ?? fields.doc.attributes ?? [];
  const kind = fields.domain ? DOMAIN_LABEL[fields.domain] : undefined;
  const name = fields.doc.designation;

  const bridgeChange = (): Pick<LineChanges, 'bridge'> => {
    const level = Math.max(1, Math.min(9, Math.round(Number(bridgeLevel)) || 1));
    const next: TerminalBridge | undefined = bridge === 'bridge' || bridge === 'wire' ? { kind: bridge } : bridge === 'plug' ? { kind: 'plug', level } : undefined;
    if (next?.kind === storedBridge?.kind && next?.level === storedBridge?.level) return {};
    return { bridge: next ?? null };
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = finish(draft, params);
    if (!r.ok) {
      setTab('model');
      setError(`${params.find((p) => p.ident === r.ident)?.label ?? r.ident}: ${r.error}`);
      return;
    }
    const { designation, description, layer, partNumber, type, supplier } = changes;
    const out: LineChanges = {
      ...Object.fromEntries(Object.entries({ designation, description, layer, partNumber, type, supplier }).filter(([, v]) => v !== undefined)),
      ...(changes.attributes ? { attributes: changes.attributes } : {}),
      ...(look ? { look } : {}),
      ...bridgeChange(),
      ...(model && model.id !== fields.model.id ? { model } : {}),
      ...(r.changes.params ? { params: r.changes.params } : {}),
    };
    editor.applyLineProperties(ident, out);
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={styles.surface}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{name ? `Propriedades da linha ${name}` : kind ? `Propriedades da linha ${kind}` : 'Propriedades da linha'}</DialogTitle>
            <DialogContent>
              <TabList className={styles.tabs} selectedValue={tab} onTabSelect={(_, d) => setTab(d.value as TabId)}>
                <Tab value="general">Geral</Tab>
                <Tab value="drawing">Desenho</Tab>
                {fields.models.length > 0 && <Tab value="model">Modelo</Tab>}
                <Tab value="catalog">Dados de catálogo</Tab>
                <Tab value="attributes">Atributos do usuário</Tab>
              </TabList>
              <div className={styles.page}>
                {error && (
                  <MessageBar intent="error">
                    <MessageBarBody>{error}</MessageBarBody>
                  </MessageBar>
                )}
                {tab === 'general' && (
                  <div className={form.form}>
                    <span className={form.note}>As propriedades valem para o trecho da linha até o próximo conector ou derivação.</span>
                    <Field label="Identificação">
                      <Input value={changes.designation ?? fields.doc.designation ?? ''} onChange={(_, d) => setChanges({ ...changes, designation: d.value })} />
                    </Field>
                    <Field label="Descrição">
                      <Input value={changes.description ?? fields.doc.description ?? ''} onChange={(_, d) => setChanges({ ...changes, description: d.value })} />
                    </Field>
                    <Field label="Camada">
                      <Select value={changes.layer ?? fields.doc.layer ?? ''} onChange={(_, d) => setChanges({ ...changes, layer: d.value })}>
                        <LayerOptions layers={editor.layers} current={fields.doc.layer} />
                      </Select>
                    </Field>
                    {fields.domain === 'electric' && (
                      <div className={form.row}>
                        <Field label="Ponte entre bornes" className={form.grow} hint="A busca da ponte atravessa no máximo uma derivação.">
                          <Select value={bridge} onChange={(_, d) => setBridge(d.value)}>
                            <option value="">Nenhuma</option>
                            <option value="bridge">Ponte</option>
                            <option value="plug">Ponte de encaixe</option>
                            <option value="wire">Ponte de fio</option>
                          </Select>
                        </Field>
                        {bridge === 'plug' && (
                          <Field label="Nível">
                            <Input type="number" min={1} max={9} value={bridgeLevel} style={{ width: 80 }} onChange={(_, d) => setBridgeLevel(d.value)} />
                          </Field>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {tab === 'drawing' && (
                  <div className={form.form}>
                    <ColorField
                      label="Cor"
                      value={current.color ? argbToCss(current.color) : undefined}
                      none="Automática (a do domínio)"
                      onChange={(c) => setLookPart({ color: c ? cssToArgb(c) : undefined })}
                    />
                    <div className={form.row}>
                      <ChoiceSelect label="Estilo" options={DASH_OPTIONS} value={current.dash ?? ''} onChange={(v) => setLookPart({ dash: (v || undefined) as LineLook['dash'] })} />
                      <ChoiceSelect
                        label="Espessura"
                        options={WIDTH_OPTIONS}
                        value={String(current.width ?? 1)}
                        onChange={(v) => setLookPart({ width: Number(v) === 1 ? undefined : Number(v) })}
                      />
                    </div>
                    <div className={form.row}>
                      <ChoiceSelect
                        label="Início"
                        options={CAP_OPTIONS}
                        value={capFromXml(current.startCap) ?? ''}
                        onChange={(v) => setLookPart({ startCap: capToXml((v || undefined) as Cap | undefined) })}
                      />
                      <ChoiceSelect
                        label="Fim"
                        options={CAP_OPTIONS}
                        value={capFromXml(current.endCap) ?? ''}
                        onChange={(v) => setLookPart({ endCap: capToXml((v || undefined) as Cap | undefined) })}
                      />
                    </div>
                    <Checkbox
                      label="Ligação reta (um segmento em qualquer ângulo)"
                      checked={!!current.straight}
                      onChange={(_, d) => setLookPart({ straight: d.checked === true ? true : undefined })}
                    />
                    <span className={form.note}>Costume: contínua nas linhas de trabalho, tracejada nas de comando.</span>
                  </div>
                )}
                {tab === 'model' && (
                  <div className={form.form}>
                    <Field label="Modelo físico" hint="A linha ideal não tem perda, volume nem massa: a mesma pressão nas duas pontas.">
                      <Select
                        value={chosen.id}
                        onChange={(_, d) => {
                          const m = fields.models.find((x) => x.id === d.value);
                          if (!m) return;
                          setModel(m);
                          setDraft(EMPTY_DRAFT);
                          setError(undefined);
                        }}
                      >
                        {fields.models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    {params.length > 0 && (
                      <ParametersTab
                        fields={params}
                        draft={draft}
                        advanced={advanced}
                        onAdvanced={setAdvanced}
                        onText={(id, text) => {
                          setError(undefined);
                          setDraft(editParam(draft, params, id, text));
                        }}
                        onUnit={(id, unit) => setDraft(changeUnit(draft, params, id, unit))}
                      />
                    )}
                  </div>
                )}
                {tab === 'catalog' && <CatalogTab fields={fields.doc} changes={changes} onChange={setChanges} />}
                {tab === 'attributes' && <AttributesTab list={attributes} onChange={(list) => setChanges({ ...changes, attributes: list })} />}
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
