/**
 * Propriedades da página (5.12, 6.1): nome do arquivo (somente leitura),
 * descrição (título da janela, %PageDescription), número da página (texto
 * livre, %PageNumber); quadro de desenho (6.2), tamanho do desenho,
 * divisões de página (6.3) e módulo M; atributos, com os herdados do
 * projeto acinzentados; Simulação, GRAFCET, Ambiente e Fluido herdam de
 * cima ou têm valores próprios da página (6.1, 19.2).
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Tab, TabList, tokens } from '@fluentui/react-components';
import { type DrawingFrame, drawingFrameOf, drawingModule, drawingSizeMm, type InheritableGroup, type PageDivisions, pageAttributes, pageDescription, pageDivisions, pageNumber, type PageProperties, withFrameAttributes } from '@sf/document';
import { type Attribute, inheritedAttributes, layoutFrame, type PageEditor, textScope, UNITS_PER_MM } from '@sf/editor';
import { type FormEvent, useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { PropertyTabsPanel } from '../profile/CustomizePanel.tsx';
import { useStore } from '../../app/store.ts';
import { groupChanges, groupStates, invalidGroups } from '../../settings/group-fields.ts';
import type { PageTab } from '../dialogs.ts';
import { AttributesTab } from '../component/AttributesTab.tsx';
import { useFormStyles } from '../component/fields.tsx';
import { axisDraft, axisError, axisFrom, type DivisionsDraft, DivisionsForm } from '../frame/DivisionsForm.tsx';
import { FrameTab } from '../frame/FrameTab.tsx';
import { ModuleForm, parseModule, parseSize, sizeDraft, SizeForm, type SizeDraft } from '../frame/SizeForm.tsx';
import { showNumber } from '../frame/fields.tsx';
import { GROUP_TABS, GroupStateForm } from '../options/PropertyGroupForm.tsx';

const useStyles = makeStyles({
  surface: { width: '860px', maxWidth: '96vw' },
  body: { display: 'flex', gap: tokens.spacingHorizontalL, alignItems: 'flex-start' },
  page: { flexGrow: 1, minWidth: 0, minHeight: '380px', maxHeight: '64vh', overflowY: 'auto', paddingRight: tokens.spacingHorizontalS },
});

interface Props {
  app: App;
  editor: PageEditor;
  /** O que a página herda de cima (pastas do projeto ou opções globais). */
  inherited: PageProperties;
  /** De onde herda, para a chave Herdar ("do projeto", "das opções globais"). */
  from: string;
  /** Aba aberta de início (Quadro de desenho, Tamanho do desenho). */
  tab?: PageTab;
  onClose: () => void;
}

type TabId = 'properties' | 'frame' | 'size' | 'divisions' | 'module' | 'attributes' | InheritableGroup;

const sameSize = (a: { width: number; height: number }, b: { width: number; height: number }) => Math.abs(a.width - b.width) < 1e-6 && Math.abs(a.height - b.height) < 1e-6;

export function PageDialog({ app, editor, inherited: above, from, tab: first, onClose }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const page = editor.state.page;
  const props = page.properties;
  const env = editor.environment;
  const inherited = useMemo(() => inheritedAttributes(env), [env]);
  const scope = useMemo(() => textScope(page, env), [page, env]);
  const [tab, setTab] = useState<TabId>(first ?? 'properties');
  const [customizing, setCustomizing] = useState(false);
  const [groups, setGroups] = useState(() => groupStates(props.groups, above));
  const [description, setDescription] = useState(() => pageDescription(props));
  const [number, setNumber] = useState(() => pageNumber(props));
  const [attributes, setAttributes] = useState<Attribute[]>(() => pageAttributes(props).map((a) => ({ name: a.name, value: a.value })));
  const [initial] = useState(() => ({ frame: drawingFrameOf(props), size: drawingSizeMm(props), module: drawingModule(props), divisions: pageDivisions(props) }));
  const [frame, setFrame] = useState<DrawingFrame>(initial.frame);
  const [size, setSize] = useState<SizeDraft>(() => sizeDraft(initial.size));
  const [module, setModule] = useState(() => showNumber(initial.module));
  const [divisions, setDivisions] = useState<DivisionsDraft>(() => ({ rows: axisDraft(initial.divisions.rows, 'upper'), cols: axisDraft(initial.divisions.cols, 'numbers') }));
  const file = env.file;
  const sheet = parseSize(size) ?? initial.size;
  const effective = frame.inherit ? env.frame : frame;
  const fixed = useMemo(() => (effective?.spec ? layoutFrame(effective.spec, { x: 0, y: 0, w: sheet.width * UNITS_PER_MM, h: sheet.height * UNITS_PER_MM }, scope).divisions : {}), [effective, sheet.width, sheet.height, scope]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const wrong = invalidGroups(groups)[0];
    const next = parseSize(size);
    const m = parseModule(module);
    const badDivision = (!fixed.cols && !!axisError(divisions.cols)) || (!fixed.rows && !!axisError(divisions.rows));
    const stop: TabId | undefined = wrong ?? (!next ? 'size' : m === undefined ? 'module' : badDivision ? 'divisions' : undefined);
    if (stop || !next || m === undefined) {
      setTab(stop ?? 'properties');
      return;
    }
    const resized = !sameSize(next, initial.size);
    const w = next.width * UNITS_PER_MM;
    const h = next.height * UNITS_PER_MM;
    const d: PageDivisions = {
      cols: axisFrom(divisions.cols, initial.divisions.cols, w, initial.size.width * UNITS_PER_MM),
      rows: axisFrom(divisions.rows, initial.divisions.rows, h, initial.size.height * UNITS_PER_MM),
    };
    const touched = resized || divisions.cols.changed || divisions.rows.changed;
    editor.setPageProperties({
      description,
      pageNumber: number,
      attributes,
      groups: groupChanges(groups),
      ...(frame !== initial.frame ? { frame } : {}),
      ...(resized ? { size: next } : {}),
      ...(Math.abs(m - initial.module) > 1e-9 ? { module: m } : {}),
      ...(touched ? { divisions: d } : {}),
    });
    onClose();
  };

  // Abas que o perfil mostra (7.1, 7.2).
  const tabDefs: { id: TabId; label: string }[] = [
    { id: 'properties', label: 'Propriedades' },
    { id: 'frame', label: 'Quadro de desenho' },
    { id: 'size', label: 'Tamanho do desenho' },
    { id: 'divisions', label: 'Divisões de página' },
    { id: 'module', label: 'Módulo de desenho' },
    { id: 'attributes', label: 'Atributos' },
    ...GROUP_TABS.map((t) => ({ id: t.group as TabId, label: t.label })),
  ];
  const configMode = useStore(app.profiles.configMode);
  useStore(app.profiles.active);
  const shownTabs = tabDefs.filter((t) => app.profiles.propertyTabVisible(`page:${t.id}`));
  if (shownTabs.length && !shownTabs.some((t) => t.id === tab)) queueMicrotask(() => setTab((shownTabs[0] as (typeof shownTabs)[number]).id));

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={styles.surface}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Propriedades da página</DialogTitle>
            <DialogContent>
              <div className={styles.body}>
                <TabList vertical selectedValue={tab} onTabSelect={(_, d) => setTab(d.value as TabId)}>
                  {shownTabs.map((t) => (
                    <Tab key={t.id} value={t.id}>
                      {t.label}
                    </Tab>
                  ))}
                </TabList>
                {customizing && <PropertyTabsPanel app={app} prefix="page" tabs={tabDefs} />}
                <div className={styles.page} style={customizing ? { display: 'none' } : undefined}>
                  {tab === 'properties' && (
                    <div className={form.form}>
                      <Field label="Nome do arquivo">
                        <Input value={file?.name ?? '(página ainda não gravada)'} readOnly />
                      </Field>
                      <Field label="Descrição" hint="Aparece no título da janela e na árvore do projeto.">
                        <Input value={description} onChange={(_, d) => setDescription(d.value)} />
                      </Field>
                      <Field label="Número da página" hint="Texto livre, mostrado por %PageNumber.">
                        <Input value={number} onChange={(_, d) => setNumber(d.value)} style={{ maxWidth: 160 }} />
                      </Field>
                    </div>
                  )}
                  {tab === 'frame' && (
                    <FrameTab
                      app={app}
                      value={frame}
                      onChange={(f, s) => {
                        setFrame(f);
                        if (s) setSize(sizeDraft(s));
                      }}
                      onAttributes={(f) => setAttributes((list) => withFrameAttributes(list, f, inherited))}
                      above={{ frame: env.frame, from: 'do projeto' }}
                      sheet={sheet}
                      scope={scope}
                    />
                  )}
                  {tab === 'size' && <SizeForm value={size} onChange={setSize} {...(effective?.spec ? { frame: { width: effective.spec.width, height: effective.spec.height } } : {})} />}
                  {tab === 'divisions' && <DivisionsForm value={divisions} onChange={setDivisions} fixed={fixed} />}
                  {tab === 'module' && <ModuleForm value={module} onChange={setModule} before={initial.module} />}
                  {tab === 'attributes' && <AttributesTab list={attributes} inherited={inherited} onChange={setAttributes} />}
                  {GROUP_TABS.map((t) =>
                    tab === t.group ? <GroupStateForm key={t.group} group={t.group} state={groups[t.group]} from={from} onChange={(s) => setGroups((old) => ({ ...old, [t.group]: s }))} /> : null,
                  )}
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              {configMode && <Button onClick={() => setCustomizing(!customizing)}>{customizing ? 'Voltar às propriedades' : 'Personalizar'}</Button>}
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
