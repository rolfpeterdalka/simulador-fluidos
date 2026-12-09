/**
 * Opções (4.8): as páginas obrigatórias, cada uma com Redefinir. As
 * mudanças valem no OK; Cancelar descarta. Os grupos de Simulação,
 * Ambiente, Fluido e GRAFCET valem para as páginas e nós que herdam (6.1).
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Radio, RadioGroup, Select, Tab, TabList, tokens } from '@fluentui/react-components';
import { INHERITABLE_GROUPS, type InheritableGroup } from '@sf/document';
import { CHECKS } from '@sf/editor';
import { type FormEvent, useState } from 'react';
import type { App } from '../../app/app.ts';
import { useStore } from '../../app/store.ts';
import { flip } from '../../profile/controller.ts';
import { fromDraft, groupErrors, type GroupDraft, matchFluid, parseDecimal, toDraft } from '../../settings/group-fields.ts';
import { type GrafcetColors, type LineColorSettings, type RenameLinked, resetSettingsPage, type Settings, type SettingsPage, TECHNOLOGIES } from '../../settings/settings.ts';
import { SoundPage } from './SoundPage.tsx';
import { OpcPage } from './OpcPage.tsx';
import { desktopApi } from '../../desktop/api.ts';
import { LayersPage } from './LayersPage.tsx';
import { FoldersPage } from './FoldersPage.tsx';
import { AppearancePage, ProjectAppearancePage } from './AppearancePage.tsx';
import { CrossRefsPage } from './CrossRefsPage.tsx';
import { TextsPage } from './TextsPage.tsx';
import { DimensionsPage } from './DimensionsPage.tsx';
import { layersOf } from '../../settings/layers.ts';
import { useFormStyles } from '../component/fields.tsx';
import { PropertyGroupForm } from './PropertyGroupForm.tsx';

const useStyles = makeStyles({
  surface: { width: '820px', maxWidth: '95vw' },
  layout: { display: 'grid', gridTemplateColumns: '190px 1fr', gap: tokens.spacingHorizontalL, height: '460px' },
  page: { overflowY: 'auto', paddingRight: tokens.spacingHorizontalS },
  table: { borderCollapse: 'collapse', '& th, & td': { textAlign: 'left', padding: `2px ${tokens.spacingHorizontalS}` } },
  checks: { display: 'flex', flexDirection: 'column', maxHeight: '300px', overflowY: 'auto' },
  colors: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: tokens.spacingVerticalS, alignItems: 'center' },
  color: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS },
  heading: { fontWeight: tokens.fontWeightSemibold, marginTop: tokens.spacingVerticalS },
});

type Page = 'general' | 'save' | 'connections' | 'warnings' | 'simulation' | 'environment' | 'fluid' | 'lineColors' | 'grafcet' | 'sound' | 'opc' | 'layers' | 'folders' | 'appearance' | 'projectAppearance' | 'crossRefs' | 'texts' | 'dimensions';

const PAGES: readonly { id: Page; label: string; resets: readonly SettingsPage[]; group?: InheritableGroup }[] = [
  { id: 'general', label: 'Geral', resets: ['general'] },
  { id: 'folders', label: 'Pastas', resets: ['folders'] },
  { id: 'appearance', label: 'Aparência', resets: ['appearance'] },
  { id: 'projectAppearance', label: 'Aparência do projeto', resets: ['projectAppearance'] },
  { id: 'crossRefs', label: 'Referências cruzadas', resets: ['crossRefs'] },
  { id: 'texts', label: 'Textos', resets: ['texts'] },
  { id: 'dimensions', label: 'Cotas', resets: ['dimensions'] },
  { id: 'save', label: 'Salvar', resets: ['save'] },
  { id: 'connections', label: 'Ligações de conectores', resets: ['connections'] },
  { id: 'warnings', label: 'Avisos', resets: ['warnings'] },
  { id: 'simulation', label: 'Simulação', resets: ['simulation-properties'], group: 'simulation-properties' },
  { id: 'environment', label: 'Ambiente', resets: ['physical-env-properties'], group: 'physical-env-properties' },
  { id: 'fluid', label: 'Fluido', resets: ['physical-fluid-properties'], group: 'physical-fluid-properties' },
  { id: 'lineColors', label: 'Cores das linhas', resets: ['lineColors'] },
  { id: 'grafcet', label: 'GRAFCET', resets: ['grafcet-properties', 'grafcetColors'], group: 'grafcet-properties' },
  { id: 'sound', label: 'Som', resets: ['sound'] },
  { id: 'opc', label: 'OPC UA', resets: ['opc'] },
  { id: 'layers', label: 'Camadas', resets: ['layers'] },
];

type LineType = 'pneumatic' | 'hydraulic' | 'electric' | 'digital';
const LINE_STATES: readonly { type: LineType; label: string; states: readonly { key: string; label: string }[] }[] = [
  {
    type: 'pneumatic',
    label: 'Pneumática',
    states: [
      { key: 'idle', label: 'Sem pressão' },
      { key: 'pressure', label: 'Com pressão' },
      { key: 'vacuum', label: 'Com vácuo' },
    ],
  },
  {
    type: 'hydraulic',
    label: 'Hidráulica',
    states: [
      { key: 'idle', label: 'Sem pressão' },
      { key: 'pressure', label: 'Com pressão' },
      { key: 'vapour', label: 'Com pressão de vapor' },
    ],
  },
  {
    type: 'electric',
    label: 'Elétrica',
    states: [
      { key: 'idle', label: 'Sem corrente' },
      { key: 'current', label: 'Com corrente' },
    ],
  },
  {
    type: 'digital',
    label: 'Digital',
    states: [
      { key: 'idle', label: 'Nível baixo' },
      { key: 'high', label: 'Nível alto' },
    ],
  },
];

const GRAFCET_COLOR_LABELS: Readonly<Record<keyof GrafcetColors, string>> = {
  stepActive: 'Etapa ativa',
  transitionEnabled: 'Transição habilitada',
  actionActive: 'Ação ativa',
  actionWaiting: 'Ação aguardando',
  actionFalse: 'Ação com condição falsa',
};

type ObjectKey = 'general' | 'save' | 'connections' | 'warnings' | 'lineColors' | 'grafcetColors' | 'sound' | 'opc' | 'layers' | 'folders' | 'appearance' | 'projectAppearance' | 'crossRefs' | 'texts' | 'dimensions';

const drafts = (s: Settings) => Object.fromEntries(INHERITABLE_GROUPS.map((g) => [g, toDraft(g, s.groups[g])])) as Record<InheritableGroup, GroupDraft>;

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const styles = useStyles();
  return (
    <label className={styles.color}>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
      {label}
    </label>
  );
}

export function OptionsDialog({ app, onClose }: { app: App; onClose: () => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  // Páginas que o perfil mostra; no modo de configuração, todas com a caixa de visibilidade (7.1).
  const profile = useStore(app.profiles.active);
  const configMode = useStore(app.profiles.configMode);
  useStore(app.profiles.showAll);
  const pages = PAGES.filter((p) => app.profiles.optionVisible(p.id));
  const hideOption = (id: string, hide: boolean) =>
    app.profiles.toggle((q) => ({ ...q, categories: { ...q.categories, options: { ...q.categories.options, saved: true } }, options: { ...q.options, hidden: flip(q.options.hidden, id, hide) } }));
  const [page, setPage] = useState<Page>(() => pages[0]?.id ?? 'general');
  const [s, setS] = useState<Settings>(() => app.settings.value);
  const [groups, setGroups] = useState(() => drafts(app.settings.value));
  const [reference, setReference] = useState(() => String(app.settings.value.lineColors.potential.reference).replace('.', ','));
  const referenceValue = parseDecimal(reference);
  const referenceError = referenceValue === undefined || referenceValue <= 0 ? 'Digite uma tensão maior que zero.' : undefined;

  const patch = <K extends ObjectKey>(key: K, value: Partial<Settings[K]>) => setS((old) => ({ ...old, [key]: { ...(old[key] as object), ...value } }) as Settings);
  const setLine = (type: LineType, key: string, color: string) => setS((old) => ({ ...old, lineColors: { ...old.lineColors, [type]: { ...old.lineColors[type], [key]: color } } }));
  const setPotential = (value: Partial<LineColorSettings['potential']>) => setS((old) => ({ ...old, lineColors: { ...old.lineColors, potential: { ...old.lineColors.potential, ...value } } }));
  const groupForm = (g: InheritableGroup) => <PropertyGroupForm group={g} draft={groups[g]} onChange={(d) => setGroups((old) => ({ ...old, [g]: d }))} />;

  const reset = () => {
    const resets = PAGES.find((p) => p.id === page)?.resets ?? [];
    const next = resets.reduce((acc: Settings, p) => resetSettingsPage(acc, p), s);
    setS(next);
    const d = drafts(next);
    setGroups((old) => ({ ...old, ...Object.fromEntries(resets.filter((r): r is InheritableGroup => (INHERITABLE_GROUPS as readonly string[]).includes(r)).map((g) => [g, d[g]])) }));
    if (page === 'lineColors') setReference(String(next.lineColors.potential.reference).replace('.', ','));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Com erro, mostra a primeira página com problema.
    const wrong = PAGES.find((p) => (p.group && Object.keys(groupErrors(p.group, groups[p.group])).length > 0) || (p.id === 'lineColors' && referenceError));
    if (wrong) {
      setPage(wrong.id);
      return;
    }
    const stored = Object.fromEntries(INHERITABLE_GROUPS.map((g) => [g, fromDraft(g, groups[g])])) as Settings['groups'];
    if (s.internal.projectPreview !== app.display.state.projectPreview) app.display.update({ projectPreview: s.internal.projectPreview });
    app.settings.set({
      ...s,
      internal: app.display.state,
      groups: stored,
      fluid: matchFluid(groups['physical-fluid-properties']) ?? '',
      lineColors: { ...s.lineColors, potential: { ...s.lineColors.potential, reference: referenceValue ?? s.lineColors.potential.reference } },
    });
    onClose();
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={styles.surface}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Opções</DialogTitle>
            <DialogContent>
              <div className={styles.layout}>
                <TabList vertical selectedValue={page} onTabSelect={(_, d) => setPage(d.value as Page)}>
                  {pages.map((p) => (
                    <Tab key={p.id} value={p.id}>
                      {configMode && (
                        <Checkbox
                          size="medium"
                          aria-label={`Mostrar a página ${p.label} no perfil`}
                          checked={!profile.options.hidden.includes(p.id)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(_, d) => hideOption(p.id, !d.checked)}
                        />
                      )}
                      {p.label}
                    </Tab>
                  ))}
                </TabList>
                <div className={styles.page}>
                  {page === 'general' && (
                    <div className={form.form}>
                      <Field label="Idioma do programa" hint="Esta versão tem só português.">
                        <Select value="pt-BR" disabled>
                          <option value="pt-BR">Português (Brasil)</option>
                        </Select>
                      </Field>
                      <Checkbox label="Desfazer comum a todas as páginas do projeto" checked={s.general.projectUndo} onChange={(_, d) => patch('general', { projectUndo: d.checked === true })} />
                      <Checkbox label="Abrir páginas avulsas como projeto" checked={s.general.openPagesAsProject} onChange={(_, d) => patch('general', { openPagesAsProject: d.checked === true })} />
                      <Checkbox label="Perguntar as tecnologias ativas ao iniciar" checked={s.general.askTechnologies} onChange={(_, d) => patch('general', { askTechnologies: d.checked === true })} />
                      <Checkbox label="Módulo de E/S: numerar módulos e portas a partir de 1" checked={s.general.ioFromOne} onChange={(_, d) => patch('general', { ioFromOne: d.checked === true })} />
                    </div>
                  )}
                  {page === 'save' && (
                    <div className={form.form}>
                      <Field hint="Desligado, grava XML legível, útil para controle de versão.">
                        <Checkbox label="Compactar arquivos" checked={s.save.compress} onChange={(_, d) => patch('save', { compress: d.checked === true })} />
                      </Field>
                      <Field hint={app.files.host.capabilities.backup ? 'Guarda a versão anterior com a extensão .bak.' : 'Só no aplicativo de desktop.'}>
                        <Checkbox label="Criar cópia de segurança" checked={s.save.backup} onChange={(_, d) => patch('save', { backup: d.checked === true })} />
                      </Field>
                      <Checkbox label="Verificar a gravação relendo o arquivo" checked={s.save.verify} onChange={(_, d) => patch('save', { verify: d.checked === true })} />
                      <Field hint={app.files.host.capabilities.folders ? 'Ao salvar um projeto novo, grava-o numa pasta com o nome dele.' : 'Só no aplicativo de desktop.'}>
                        <Checkbox label="Criar pasta para cada projeto novo" checked={s.save.projectFolder} onChange={(_, d) => patch('save', { projectFolder: d.checked === true })} />
                      </Field>
                    </div>
                  )}
                  {page === 'connections' && (
                    <div className={form.form}>
                      <table className={styles.table}>
                        <thead>
                          <tr>
                            <th>Conectar automaticamente</th>
                            <th>Na horizontal</th>
                            <th>Na vertical</th>
                          </tr>
                        </thead>
                        <tbody>
                          {TECHNOLOGIES.map((t) => {
                            const auto = s.connections.autoConnect[t.id];
                            const set = (v: Partial<typeof auto>) => patch('connections', { autoConnect: { ...s.connections.autoConnect, [t.id]: { ...auto, ...v } } });
                            return (
                              <tr key={t.id}>
                                <td>{t.label}</td>
                                <td>
                                  <Checkbox aria-label={`${t.label}, na horizontal`} checked={auto.horizontal} onChange={(_, d) => set({ horizontal: d.checked === true })} />
                                </td>
                                <td>
                                  <Checkbox aria-label={`${t.label}, na vertical`} checked={auto.vertical} onChange={(_, d) => set({ vertical: d.checked === true })} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <Checkbox label="Permitir ligação somente entre conectores do mesmo tipo" checked={s.connections.sameTypesOnly} onChange={(_, d) => patch('connections', { sameTypesOnly: d.checked === true })} />
                      <Field label="Renomear automaticamente interrupções e potenciais ligados">
                        <RadioGroup layout="horizontal" value={s.connections.renameLinked} onChange={(_, d) => patch('connections', { renameLinked: d.value as RenameLinked })}>
                          <Radio value="always" label="Sempre" />
                          <Radio value="ask" label="Perguntar" />
                          <Radio value="never" label="Nunca" />
                        </RadioGroup>
                      </Field>
                    </div>
                  )}
                  {page === 'warnings' && (
                    <div className={form.form}>
                      <Checkbox label="Verificação em segundo plano" checked={s.warnings.background} onChange={(_, d) => patch('warnings', { background: d.checked === true })} />
                      <Checkbox label="Dica de aviso" checked={s.warnings.tooltip} onChange={(_, d) => patch('warnings', { tooltip: d.checked === true })} />
                      <div className={styles.heading}>Mensagens da verificação</div>
                      <div className={styles.checks}>
                        {CHECKS.map((c) => (
                          <Checkbox
                            key={c.code}
                            label={`${c.number}. ${c.label}`}
                            checked={!s.warnings.off.includes(c.code)}
                            onChange={(_, d) => patch('warnings', { off: d.checked === true ? s.warnings.off.filter((x) => x !== c.code) : [...s.warnings.off, c.code] })}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  {page === 'simulation' && groupForm('simulation-properties')}
                  {page === 'environment' && groupForm('physical-env-properties')}
                  {page === 'fluid' && groupForm('physical-fluid-properties')}
                  {page === 'lineColors' && (
                    <div className={form.form}>
                      {LINE_STATES.map((t) => (
                        <div key={t.type}>
                          <div className={styles.heading}>{t.label}</div>
                          <div className={styles.colors}>
                            {t.states.map((st) => (
                              <ColorInput key={st.key} label={st.label} value={(s.lineColors[t.type] as Record<string, string>)[st.key] ?? '#000000'} onChange={(v) => setLine(t.type, st.key, v)} />
                            ))}
                          </div>
                        </div>
                      ))}
                      <Checkbox label="Colorir as linhas elétricas pelo potencial" checked={s.lineColors.byPotential} onChange={(_, d) => patch('lineColors', { byPotential: d.checked === true })} />
                      {s.lineColors.byPotential && (
                        <div className={form.row}>
                          <ColorInput label="0 V" value={s.lineColors.potential.low} onChange={(v) => setPotential({ low: v })} />
                          <ColorInput label="Tensão de referência" value={s.lineColors.potential.high} onChange={(v) => setPotential({ high: v })} />
                          <Field label="Tensão de referência (V)" {...(referenceError ? { validationMessage: referenceError } : {})}>
                            <Input value={reference} style={{ width: 100 }} onChange={(_, d) => setReference(d.value)} />
                          </Field>
                        </div>
                      )}
                    </div>
                  )}
                  {page === 'sound' && <SoundPage app={app} value={s.sound} onChange={(sound) => patch('sound', sound)} />}
                  {page === 'opc' && <OpcPage value={s.opc} desktop={desktopApi() !== undefined} onChange={(v) => patch('opc', v)} />}
                  {page === 'layers' && <LayersPage value={s.layers} onChange={(layers) => patch('layers', layers)} />}
                  {page === 'folders' && <FoldersPage value={s.folders} onChange={(v) => patch('folders', v)} />}
                  {page === 'appearance' && <AppearancePage value={s.appearance} onChange={(v) => patch('appearance', v)} preview={s.internal.projectPreview} onPreview={(on) => setS((old) => ({ ...old, internal: { ...old.internal, projectPreview: on } }))} />}
                  {page === 'projectAppearance' && <ProjectAppearancePage value={s.projectAppearance} onChange={(v) => patch('projectAppearance', v)} />}
                  {page === 'crossRefs' && <CrossRefsPage value={s.crossRefs} onChange={(v) => patch('crossRefs', v)} />}
                  {page === 'texts' && <TextsPage value={s.texts} defaultFont={s.appearance.font} onChange={(v) => patch('texts', v)} />}
                  {page === 'dimensions' && <DimensionsPage value={s.dimensions} layers={layersOf(s.layers)} onChange={(v) => patch('dimensions', v)} />}
                  {page === 'grafcet' && (
                    <>
                      {groupForm('grafcet-properties')}
                      <div className={styles.heading}>Cores</div>
                      <div className={styles.colors}>
                        {(Object.keys(GRAFCET_COLOR_LABELS) as (keyof GrafcetColors)[]).map((k) => (
                          <ColorInput key={k} label={GRAFCET_COLOR_LABELS[k]} value={s.grafcetColors[k]} onChange={(v) => patch('grafcetColors', { [k]: v })} />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </DialogContent>
            <DialogActions position="start">
              <Button onClick={reset}>Redefinir</Button>
            </DialogActions>
            <DialogActions position="end">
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
