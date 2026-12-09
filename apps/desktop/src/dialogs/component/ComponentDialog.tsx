/**
 * Diálogo de propriedades (5.12) para um ou vários objetos. Componentes:
 * Geral, Parâmetros (só com todos da mesma classe), Dados de catálogo,
 * Atributos do usuário (só com um), editores de 5.7, GRAFCET (12.2, no
 * lugar de Parâmetros) e Desenho. Com textos ou
 * elementos gráficos na seleção (edição múltipla), uma aba por tipo. OK
 * grava tudo numa edição só, desfazível.
 */
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Tab,
  TabList,
  tokens,
} from '@fluentui/react-components';
import { CABLE, INTERRUPTION } from '@sf/catalog';
import { DISTANCE_RULE } from '@sf/circuit';
import { findObject } from '@sf/document';
import { type Attribute, componentFields, cylinderEditor, editorConfigOf, isDocumented, type PageEditor, parameterFields, PARTIAL, valveEditor } from '@sf/editor';
import { pinCount, type ValveConfigDesc } from '@sf/symbols';
import { type FormEvent, useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useStore } from '../../app/store.ts';
import { CustomizePanel } from '../profile/CustomizePanel.tsx';
import { InterruptionTab } from '../cad/InterruptionTab.tsx';
import { renameLinked } from '../cad/rename.ts';
import { WiresTab } from '../cad/WiresTab.tsx';
import { AttributesTab } from './AttributesTab.tsx';
import { CatalogTab } from './CatalogTab.tsx';
import { CylinderTab } from './CylinderTab.tsx';
import { DrawingTab } from './DrawingTab.tsx';
import { type GraphicDraft, GraphicsTab } from './GraphicsTab.tsx';
import { changeUnit, type DialogDraft, editParam, EMPTY_DRAFT, finish } from './draft.ts';
import { GeneralTab } from './GeneralTab.tsx';
import { GRAFCET_CLASSES, GrafcetTab, partialSizeFields } from './GrafcetTab.tsx';
import { labelChanges, labelConnectors, type LabelsDraft, LabelsTab } from './LabelsTab.tsx';
import { type MarksDraft, marksDraft, MarksTab, readMarks } from './MarksTab.tsx';
import { ParametersTab } from './ParametersTab.tsx';
import { type TextStyleDraft, TextsTab } from './TextsTab.tsx';
import { ValveTab } from './ValveTab.tsx';

const useStyles = makeStyles({
  surface: { width: '660px', maxWidth: '95vw' },
  /** Em janelas estreitas as abas quebram linha em vez de rolar o conteúdo. */
  tabs: { flexWrap: 'wrap' },
  page: { minHeight: '320px', paddingTop: tokens.spacingVerticalS },
});

const POSE_LABEL: Record<string, string> = { rotation: 'Rotação', scaleX: 'Escala horizontal', scaleY: 'Escala vertical' };

type TabId = 'pair' | 'wires' | 'general' | 'grafcet' | 'parameters' | 'catalog' | 'attributes' | 'labels' | 'marks' | 'drawing' | 'valve' | 'cylinder' | 'texts' | 'graphics';

interface Props {
  app: App;
  editor: PageEditor;
  idents: readonly string[];
  /** Caixas de texto da seleção (edição múltipla). */
  texts?: readonly string[];
  /** Elementos gráficos da seleção (edição múltipla). */
  graphics?: readonly string[];
  onClose: () => void;
}

export function ComponentDialog({ app, editor, idents, texts = [], graphics = [], onClose }: Props) {
  const styles = useStyles();
  const page = editor.state.page;
  const objects = useMemo(() => idents.map((id) => findObject(page.objects, id)).filter(isDocumented), [page, idents]);
  const fields = useMemo(() => componentFields(page, objects), [page, objects]);
  const components = useMemo(() => objects.flatMap((o) => (o.kind === 'component' ? [o] : [])), [objects]);
  const macros = components.length < objects.length;
  /** Elemento GRAFCET sozinho: aba própria no lugar de Parâmetros. */
  const grafcetClass = objects.length === 1 && components[0]?.objectRef && GRAFCET_CLASSES.has(components[0].objectRef) ? components[0].objectRef : undefined;
  const params = useMemo(() => {
    const base = fields.classId && !macros ? parameterFields(components, app.display.state.units) : [];
    const c = components[0];
    return grafcetClass === PARTIAL && c ? partialSizeFields(base, Object.fromEntries(c.parameters.map((p) => [p.ident, p.value]))) : base;
  }, [fields, components, macros, grafcetClass, app]);
  const hasComponents = objects.length > 0;
  const [tab, setTab] = useState<TabId>(hasComponents ? (grafcetClass ? 'grafcet' : objects.length === 1 && components[0]?.objectRef === CABLE ? 'wires' : 'general') : texts.length ? 'texts' : 'graphics');
  const textStyles = useMemo(() => texts.flatMap((id) => { const i = editor.state.scene.byIdent.get(id); return i?.kind === 'text' ? [i.style] : []; }), [editor, texts]);
  const graphicItems = useMemo(
    () => graphics.flatMap((id) => { const i = editor.state.scene.components.get(id); return i?.graphic ? [{ shape: i.graphic, background: (i.object.zLocation ?? 0) < 0 }] : []; }),
    [editor, graphics],
  );
  const [textDraft, setTextDraft] = useState<TextStyleDraft>({});
  const configMode = useStore(app.profiles.configMode);
  useStore(app.profiles.active);
  const [customizing, setCustomizing] = useState(false);
  const [graphicDraft, setGraphicDraft] = useState<GraphicDraft>({});
  const [draft, setDraft] = useState<DialogDraft>(EMPTY_DRAFT);
  const [advanced, setAdvanced] = useState(false);
  const [error, setError] = useState<string>();
  const only = objects.length === 1 ? components[0] : undefined;
  const valveClass = only && valveEditor.isConfigurableValve(only.objectRef) ? (only.objectRef as string) : undefined;
  const cylinderClass = only && cylinderEditor.isConfigurableCylinder(only.objectRef) ? (only.objectRef as string) : undefined;
  /** Rascunhos dos editores de 5.7; ausentes enquanto o usuário não mexe. */
  const [valve, setValve] = useState<ValveConfigDesc>();
  const [cylinder, setCylinder] = useState<cylinderEditor.CylinderSetup>();
  const [labels, setLabels] = useState<LabelsDraft>({});
  const hasLabels = useMemo(() => !!only && only.objectRef !== DISTANCE_RULE && labelConnectors(editor, only.ident).length > 0, [editor, only]);
  /** Régua (10.3): a própria, ou a do cilindro (rótulos de acionamento). */
  const hasMarks = !!only && (only.objectRef === DISTANCE_RULE || !!cylinderClass);
  const [marks, setMarks] = useState<MarksDraft>();
  /** Interrupção ou potencial (6.4): aba Par. */
  const interruption = only?.objectRef === INTERRUPTION;
  /** Símbolo de cabo (6.6): aba Fios. */
  const cableSymbol = only?.objectRef === CABLE;
  const storedParams = useMemo(() => Object.fromEntries([...(only?.parameters ?? []), ...(only?.consts ?? [])].map((p) => [p.ident, p.value])), [only]);

  const single = objects.length === 1;
  const name = fields.designation || fields.classTitle || 'componente';
  const total = objects.length + textStyles.length + graphicItems.length;
  const title = total > objects.length ? `Propriedades de ${total} objetos` : single ? `Propriedades de ${name}` : `Propriedades de ${objects.length} componentes`;
  const attributes: readonly Attribute[] = draft.changes.attributes ?? fields.attributes ?? [];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!hasComponents) {
      applyOthers('Propriedades');
      onClose();
      return;
    }
    const r = finish(draft, params);
    if (!r.ok) {
      const f = params.find((p) => p.ident === r.ident);
      if (f?.advanced || f?.kind === 'string') setAdvanced(true);
      setTab(grafcetClass && r.tab === 'parameters' ? 'grafcet' : r.tab);
      setError(`${f?.label ?? POSE_LABEL[r.ident] ?? r.ident}: ${r.error}`);
      return;
    }
    let changes = r.changes;
    if (valve && valveClass) {
      const error = valveEditor.valveIssues(valveEditor.valveDomain(valveClass), pinCount(valveClass), valve).error;
      if (error) {
        setTab('valve');
        setError(error);
        return;
      }
      changes = { ...changes, config: valveEditor.normalizeValve(valve) };
    }
    if (cylinder) {
      const error = cylinderEditor.cylinderIssue(cylinder);
      if (error) {
        setTab('cylinder');
        setError(error);
        return;
      }
      const w = cylinderEditor.cylinderWrite(cylinder);
      changes = { ...changes, config: w.config, params: new Map([...(changes.params ?? []), ...w.params]) };
    }
    const marked = marks ? readMarks(marks) : undefined;
    if (marked && 'error' in marked) {
      setTab('marks');
      setError(marked.error);
      return;
    }
    // O símbolo de cabo mostra o nome do cabo do projeto escolhido (6.6).
    const chosenCable = cableSymbol ? changes.params?.get('cable')?.value : undefined;
    if (chosenCable && draft.changes.designation === undefined) changes = { ...changes, designation: chosenCable };
    editor.batch('Propriedades', () => {
      editor.applyComponentProperties(idents, changes);
      if (only && marked) editor.setRulerMarks(only.ident, marked.marks);
      if (only && hasLabels) editor.applyLinkLabels(labelChanges(editor, only.ident, labels));
      applyOthers('Propriedades');
    });
    onClose();
    if (interruption && only && changes.designation !== undefined && fields.designation && changes.designation !== fields.designation)
      renameLinked(app, editor, only.ident, fields.designation, changes.designation, changes.params?.get('kind')?.value ?? storedParams.kind ?? 'electric');
  };

  /** Textos e elementos gráficos da edição múltipla: só o que o usuário mudou. */
  function applyOthers(label: string) {
    editor.batch(label, () => {
      if (texts.length && Object.keys(textDraft).length) editor.applyTextStyles(texts, textDraft);
      if (graphics.length && (graphicDraft.stroke || graphicDraft.fill !== undefined || graphicDraft.background !== undefined)) editor.applyGraphicStyles(graphics, graphicDraft);
    });
  }

  // Abas existentes para esta seleção; o perfil pode ocultar algumas (7.1, 7.2).
  const tabDefs: { id: TabId; label: string; on: boolean }[] = [
    { id: 'general', label: 'Geral', on: hasComponents },
    { id: 'grafcet', label: 'GRAFCET', on: !!grafcetClass },
    { id: 'parameters', label: 'Parâmetros', on: params.length > 0 && !grafcetClass },
    { id: 'pair', label: 'Par', on: !!interruption },
    { id: 'wires', label: 'Fios', on: !!cableSymbol },
    { id: 'catalog', label: 'Dados de catálogo', on: hasComponents },
    { id: 'attributes', label: 'Atributos do usuário', on: !!single },
    { id: 'labels', label: 'Rótulos de conectores', on: !!hasLabels },
    { id: 'marks', label: only?.objectRef === DISTANCE_RULE ? 'Marcas' : 'Rótulos de acionamento', on: !!hasMarks },
    { id: 'valve', label: 'Configurar válvula', on: !!valveClass },
    { id: 'cylinder', label: 'Configurar cilindro', on: !!cylinderClass },
    { id: 'drawing', label: 'Desenho', on: hasComponents && !macros },
    { id: 'texts', label: 'Textos', on: textStyles.length > 0 },
    { id: 'graphics', label: 'Elementos gráficos', on: graphicItems.length > 0 },
  ];
  const profileClass = fields.classId && !macros ? fields.classId : '*';
  const shownTabs = tabDefs.filter((t) => t.on && app.profiles.tabVisible(profileClass, t.id));
  const shownParams = params.filter((f) => profileClass === '*' || app.profiles.paramVisible(profileClass, f.ident));
  if (shownTabs.length && !shownTabs.some((t) => t.id === tab)) queueMicrotask(() => setTab((shownTabs[0] as (typeof shownTabs)[number]).id));

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={styles.surface}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent>
              <TabList className={styles.tabs} selectedValue={tab} onTabSelect={(_, d) => setTab(d.value as TabId)}>
                {shownTabs.map((t) => (
                  <Tab key={t.id} value={t.id}>
                    {t.label}
                  </Tab>
                ))}
              </TabList>
              {customizing && <CustomizePanel app={app} {...(profileClass !== '*' ? { classId: profileClass } : {})} params={params} tabs={tabDefs.filter((t) => t.on)} />}
              <div className={styles.page} style={customizing ? { display: 'none' } : undefined}>
                {error && (
                  <MessageBar intent="error">
                    <MessageBarBody>{error}</MessageBarBody>
                  </MessageBar>
                )}
                {tab === 'general' && <GeneralTab page={page} layers={editor.layers} idents={idents} fields={fields} changes={draft.changes} onChange={(changes) => setDraft({ ...draft, changes })} />}
                {tab === 'parameters' && (
                  <ParametersTab
                    fields={shownParams}
                    draft={draft}
                    advanced={advanced}
                    onAdvanced={setAdvanced}
                    onText={(ident, text) => {
                      setError(undefined);
                      setDraft(editParam(draft, params, ident, text));
                    }}
                    onUnit={(ident, unit) => setDraft(changeUnit(draft, params, ident, unit))}
                  />
                )}
                {tab === 'grafcet' && grafcetClass && only && (
                  <GrafcetTab
                    editor={editor}
                    ident={only.ident}
                    classId={grafcetClass}
                    fields={params}
                    draft={draft}
                    onText={(ident, text) => {
                      setError(undefined);
                      setDraft(editParam(draft, params, ident, text));
                    }}
                    onUnit={(ident, unit) => setDraft(changeUnit(draft, params, ident, unit))}
                  />
                )}
                {tab === 'catalog' && <CatalogTab fields={fields} changes={draft.changes} onChange={(changes) => setDraft({ ...draft, changes })} />}
                {tab === 'valve' && valveClass && only && (
                  <ValveTab
                    classId={valveClass}
                    config={valve ?? valveEditor.readValve(valveClass, editorConfigOf(only))}
                    onChange={(c) => {
                      setError(undefined);
                      setValve(c);
                    }}
                  />
                )}
                {tab === 'cylinder' && cylinderClass && only && (
                  <CylinderTab
                    classId={cylinderClass}
                    params={storedParams}
                    setup={cylinder ?? cylinderEditor.readCylinder(only)}
                    onChange={(c) => {
                      setError(undefined);
                      setCylinder(c);
                    }}
                  />
                )}
                {tab === 'drawing' && <DrawingTab fields={fields} pose={draft.pose} onChange={(pose) => { setError(undefined); setDraft({ ...draft, pose }); }} />}
                {tab === 'texts' && <TextsTab styles={textStyles} draft={textDraft} onChange={setTextDraft} />}
                {tab === 'graphics' && <GraphicsTab items={graphicItems} draft={graphicDraft} onChange={setGraphicDraft} />}
                {tab === 'marks' && only && (
                  <MarksTab
                    editor={editor}
                    ident={only.ident}
                    draft={marks ?? marksDraft(editor, only.ident)}
                    onChange={(d) => {
                      setError(undefined);
                      setMarks(d);
                    }}
                  />
                )}
                {tab === 'wires' && only && (
                  <WiresTab
                    app={app}
                    editor={editor}
                    ident={only.ident}
                    harness={(draft.params.harness?.text ?? storedParams.harness) === 'true'}
                    cable={draft.params.cable?.text ?? storedParams.cable ?? ''}
                    wires={draft.params.wires?.text ?? storedParams.wires ?? ''}
                    onChange={(cable, wires) => setDraft(editParam(editParam(draft, params, 'cable', cable), params, 'wires', wires))}
                  />
                )}
                {tab === 'pair' && only && (
                  <InterruptionTab
                    app={app}
                    editor={editor}
                    ident={only.ident}
                    label={draft.changes.designation ?? fields.designation ?? ''}
                    type={draft.params.kind?.text ?? storedParams.kind ?? 'electric'}
                    onPair={(label, type) => setDraft({ ...editParam(draft, params, 'kind', type), changes: { ...draft.changes, designation: label } })}
                    onJump={(p, id) => {
                      onClose();
                      app.references.jump(editor, p, id);
                    }}
                  />
                )}
                {tab === 'labels' && only && <LabelsTab editor={editor} ident={only.ident} draft={labels} onChange={setLabels} />}
                {tab === 'attributes' && <AttributesTab list={attributes} onChange={(list) => setDraft({ ...draft, changes: { ...draft.changes, attributes: list } })} />}
              </div>
            </DialogContent>
            <DialogActions>
              {configMode && (
                <Button onClick={() => setCustomizing(!customizing)} appearance={customizing ? 'primary' : 'secondary'}>
                  {customizing ? 'Voltar às propriedades' : 'Personalizar'}
                </Button>
              )}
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
