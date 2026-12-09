/**
 * Propriedades do projeto ou de uma pasta (4.4, 6.1): descrição do projeto
 * ou nome da pasta; quadro de desenho (6.2), herdado pelas páginas e pastas
 * de baixo (a pasta pode herdar o de cima; o projeto não herda); tamanho
 * do desenho e módulo, aplicados às páginas abaixo; atributos (os das
 * pastas de cima acinzentados) e os grupos herdáveis, cada um herdando de
 * cima (pastas ou opções globais) ou com valores próprios. Mudanças na
 * árvore não entram no desfazer (D109); as das páginas, sim.
 */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, makeStyles, Tab, TabList, tokens } from '@fluentui/react-components';
import { ancestorsOf, applyGroupChanges, createPage, type DrawingFrame, folderAttributes, folderFrameOf, frameSize, type InheritableGroup, mergeAttributes, setFolderAttributes, type TreeFolder, withFrameAttributes } from '@sf/document';
import { type Attribute, textScope } from '@sf/editor';
import { type FormEvent, useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { PropertyTabsPanel } from '../profile/CustomizePanel.tsx';
import { useStore } from '../../app/store.ts';
import { groupChanges, groupStates, invalidGroups } from '../../settings/group-fields.ts';
import { AttributesTab } from '../component/AttributesTab.tsx';
import { useFormStyles } from '../component/fields.tsx';
import { showNumber } from '../frame/fields.tsx';
import { FrameTab } from '../frame/FrameTab.tsx';
import { ModuleForm, parseModule, parseSize, type SheetSize, sizeDraft, SizeForm, type SizeDraft } from '../frame/SizeForm.tsx';
import { GROUP_TABS, GroupStateForm } from '../options/PropertyGroupForm.tsx';

const useStyles = makeStyles({
  surface: { width: '860px', maxWidth: '96vw' },
  body: { display: 'flex', gap: tokens.spacingHorizontalL, alignItems: 'flex-start' },
  page: { flexGrow: 1, minWidth: 0, minHeight: '380px', maxHeight: '64vh', overflowY: 'auto', paddingRight: tokens.spacingHorizontalS },
});

type TabId = 'properties' | 'frame' | 'size' | 'module' | 'attributes' | InheritableGroup;

export function NodeDialog({ app, folder, tab: first, onClose }: { app: App; folder: TreeFolder; tab?: 'frame'; onClose: () => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  const project = app.project.project;
  const root = project?.tree.root;
  const isRoot = !root || folder === root;
  const [tab, setTab] = useState<TabId>(first ?? 'properties');
  const [customizing, setCustomizing] = useState(false);
  const [name, setName] = useState(folder.name);
  const [attributes, setAttributes] = useState<Attribute[]>(() => folderAttributes(folder).map((a) => ({ name: a.name, value: a.value })));
  const inherited = useMemo(() => (root && !isRoot ? mergeAttributes(...ancestorsOf(root, folder).map((f) => folderAttributes(f))) : []), [root, folder, isRoot]);
  const [groups, setGroups] = useState(() => groupStates(folder.properties, app.project.inheritedFor(folder)));
  const [initial] = useState(() => ({ frame: folderFrameOf(folder), ...app.project.pageDefaults(folder) }));
  const [frame, setFrame] = useState<DrawingFrame>(initial.frame);
  const [frameSheet, setFrameSheet] = useState<SheetSize>();
  const [size, setSize] = useState<SizeDraft>(() => sizeDraft(initial.size));
  const [sizeEdited, setSizeEdited] = useState(false);
  const [module, setModule] = useState(() => showNumber(initial.module));
  const above = isRoot ? undefined : app.project.frameAbove(folder);
  // Prévia com os atributos do projeto e das pastas até este nó, numa página vazia.
  const scope = useMemo(
    () =>
      textScope(createPage(), {
        project: { description: root?.name ?? '', attributes: root ? folderAttributes(root) : [] },
        folders: root && !isRoot ? [...ancestorsOf(root, folder).slice(1), folder].map((f) => folderAttributes(f)) : [],
      }),
    [root, folder, isRoot],
  );
  const from = isRoot ? 'das opções globais' : 'de cima (pastas ou opções globais)';
  const nameError = !isRoot && !name.trim() ? 'Digite um nome.' : undefined;
  const sheet = parseSize(size) ?? initial.size;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const wrong = invalidGroups(groups)[0];
    const next = parseSize(size);
    const m = parseModule(module);
    const stop: TabId | undefined = nameError ? 'properties' : (wrong ?? (!next ? 'size' : m === undefined ? 'module' : undefined));
    if (stop || !next || m === undefined) {
      setTab(stop ?? 'properties');
      return;
    }
    folder.name = name.trim();
    setFolderAttributes(folder, attributes);
    applyGroupChanges(folder.properties, groupChanges(groups));
    if (frame !== initial.frame) app.project.setFolderFrame(folder, frame, frameSheet);
    else app.project.changed();
    if (sizeEdited && (Math.abs(next.width - initial.size.width) > 1e-6 || Math.abs(next.height - initial.size.height) > 1e-6)) app.project.applyToPages(folder, { size: next });
    if (Math.abs(m - initial.module) > 1e-9) app.project.applyToPages(folder, { module: m });
    onClose();
  };

  // Abas que o perfil mostra (7.1, 7.2).
  const tabDefs: { id: TabId; label: string }[] = [
    { id: 'properties', label: 'Propriedades' },
    { id: 'frame', label: 'Quadro de desenho' },
    { id: 'size', label: 'Tamanho do desenho' },
    { id: 'module', label: 'Módulo de desenho' },
    { id: 'attributes', label: 'Atributos' },
    ...GROUP_TABS.map((t) => ({ id: t.group as TabId, label: t.label })),
  ];
  const configMode = useStore(app.profiles.configMode);
  useStore(app.profiles.active);
  const shownTabs = tabDefs.filter((t) => app.profiles.propertyTabVisible(`node:${t.id}`));
  if (shownTabs.length && !shownTabs.some((t) => t.id === tab)) queueMicrotask(() => setTab((shownTabs[0] as (typeof shownTabs)[number]).id));

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface className={styles.surface}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{isRoot ? 'Propriedades do projeto' : 'Propriedades da pasta'}</DialogTitle>
            <DialogContent>
              <div className={styles.body}>
                <TabList vertical selectedValue={tab} onTabSelect={(_, d) => setTab(d.value as TabId)}>
                  {shownTabs.map((t) => (
                    <Tab key={t.id} value={t.id}>
                      {t.label}
                    </Tab>
                  ))}
                </TabList>
                {customizing && <PropertyTabsPanel app={app} prefix="node" tabs={tabDefs} />}
                <div className={styles.page} style={customizing ? { display: 'none' } : undefined}>
                  {tab === 'properties' && (
                    <div className={form.form}>
                      {isRoot && (
                        <Field label="Arquivo">
                          <Input value={project?.file?.name ?? '(projeto ainda não gravado)'} readOnly />
                        </Field>
                      )}
                      <Field label={isRoot ? 'Descrição do projeto' : 'Nome da pasta'} {...(nameError ? { validationMessage: nameError } : {})}>
                        <Input value={name} onChange={(_, d) => setName(d.value)} />
                      </Field>
                    </div>
                  )}
                  {tab === 'frame' && (
                    <FrameTab
                      app={app}
                      value={frame}
                      onChange={(f, s) => {
                        setFrame(f);
                        setFrameSheet(s ?? frameSize(f));
                        if (s) setSize(sizeDraft(s));
                      }}
                      onAttributes={(f) => setAttributes((list) => withFrameAttributes(list, f, inherited))}
                      {...(isRoot ? {} : { above: { frame: above, from: 'de cima (pasta ou projeto)' } })}
                      sheet={sheet}
                      scope={scope}
                    />
                  )}
                  {tab === 'size' && (
                    <div className={form.form}>
                      <span className={form.note}>Aplicado a todas as páginas abaixo deste nó ao confirmar. Um quadro novo leva o tamanho dele às páginas que o usam.</span>
                      <SizeForm
                        value={size}
                        onChange={(d) => {
                          setSize(d);
                          setSizeEdited(true);
                        }}
                        {...(frame.spec ? { frame: { width: frame.spec.width, height: frame.spec.height } } : {})}
                      />
                    </div>
                  )}
                  {tab === 'module' && (
                    <div className={form.form}>
                      <span className={form.note}>Aplicado a todas as páginas abaixo deste nó ao confirmar.</span>
                      <ModuleForm value={module} onChange={setModule} before={initial.module} />
                    </div>
                  )}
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
