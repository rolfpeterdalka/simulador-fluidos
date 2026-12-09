/** Desenha o diálogo pedido em `app.dialog`. */
import type { App } from '../app/app.ts';
import { useStore } from '../app/store.ts';
import { CheckDialog } from './check/CheckDialog.tsx';
import { CablesDialog } from './cad/CablesDialog.tsx';
import { ContactImageDialog } from './cad/ContactImageDialog.tsx';
import { ConductionDialog } from './cad/ConductionDialog.tsx';
import { CrossRefDialog } from './cad/CrossRefDialog.tsx';
import { InsertInterruptionDialog } from './cad/InsertInterruptionDialog.tsx';
import { InsertTerminalsDialog } from './cad/InsertTerminalsDialog.tsx';
import { MechanicalLinkDialog } from './cad/MechanicalLinkDialog.tsx';
import { DxfImportDialog } from './cad/DxfImportDialog.tsx';
import { FunctionDiagramDialog } from './cad/FunctionDiagramDialog.tsx';
import { ReportDialog } from './cad/ReportDialog.tsx';
import { TableDialog } from './cad/TableDialog.tsx';
import { TranslationsDialog } from './cad/TranslationsDialog.tsx';
import { ReferencesDialog } from './cad/ReferencesDialog.tsx';
import { StripsDialog } from './cad/StripsDialog.tsx';
import { ComponentDialog } from './component/ComponentDialog.tsx';
import { ConfirmDialog } from './confirm/ConfirmDialog.tsx';
import { ProfileDialog, ProfilesDialog } from './profile/ProfileDialogs.tsx';
import { RibbonDialog } from './profile/RibbonDialog.tsx';
import { AboutDialog } from '../help/AboutDialog.tsx';
import { TechnologiesDialog } from './TechnologiesDialog.tsx';
import { ExercisesDialog } from '../didactic/ExercisesDialog.tsx';
import { OpcLinksDialog } from '../opc/OpcLinksDialog.tsx';
import { PresentationDialog } from '../didactic/PresentationDialog.tsx';
import { TemplatesDialog } from '../templates/TemplatesDialog.tsx';
import { ConnectorDialog } from './connector/ConnectorDialog.tsx';
import { GraphicDialog } from './graphic/GraphicDialog.tsx';
import { DiagramDialog } from './diagram/DiagramDialog.tsx';
import { DiagramTracesDialog } from './diagram/DiagramTracesDialog.tsx';
import { FailuresDialog } from './failures/FailuresDialog.tsx';
import { PasswordDialog } from './failures/PasswordDialog.tsx';
import { InstrumentDialog } from './instrument/InstrumentDialog.tsx';
import { PageDialog } from './page/PageDialog.tsx';
import { QuantitiesDialog } from './quantities/QuantitiesDialog.tsx';
import { LineDialog } from './line/LineDialog.tsx';
import { UnitsDialog } from './units/UnitsDialog.tsx';
import { LinkLabelDialog } from './link/LinkLabelDialog.tsx';
import { TextDialog } from './text/TextDialog.tsx';
import { OptionsDialog } from './options/OptionsDialog.tsx';
import { NodeDialog } from './project/NodeDialog.tsx';
import { RenameDialog } from './project/RenameDialog.tsx';
import { RenumberDialog } from './project/RenumberDialog.tsx';
import { LayersDialog } from './layers/LayersDialog.tsx';
import { SelectionFilterDialog } from './layers/SelectionFilterDialog.tsx';
import { PromptDialog } from './prompt/PromptDialog.tsx';
import { FindSymbolDialog } from '../library/FindSymbolDialog.tsx';
import { ExportDialog } from '../export/ExportDialog.tsx';
import { PrintDialog } from '../print/PrintDialog.tsx';
import { GamepadDialog } from '../gamepad/GamepadDialog.tsx';

export function DialogHost({ app }: { app: App }) {
  const request = useStore(app.dialog);
  const close = () => app.dialog.set(undefined);
  if (request?.kind === 'component')
    return (
      <ComponentDialog
        key={[...request.idents, ...(request.texts ?? []), ...(request.graphics ?? [])].join(' ')}
        app={app}
        editor={request.editor}
        idents={request.idents}
        {...(request.texts ? { texts: request.texts } : {})}
        {...(request.graphics ? { graphics: request.graphics } : {})}
        onClose={close}
      />
    );
  if (request?.kind === 'export') return <ExportDialog app={app} editor={request.editor} onClose={close} />;
  if (request?.kind === 'print') return <PrintDialog app={app} editor={request.editor} onClose={close} />;
  if (request?.kind === 'gamepad') return <GamepadDialog app={app} editor={request.editor} preset={request.preset} onClose={close} />;
  if (request?.kind === 'connector') return <ConnectorDialog key={`${request.ident}.${request.key}`} editor={request.editor} ident={request.ident} connectorKey={request.key} onClose={close} />;
  if (request?.kind === 'link-label') return <LinkLabelDialog key={`${request.ident}.${request.key}`} editor={request.editor} ident={request.ident} connectorKey={request.key} onClose={close} />;
  if (request?.kind === 'graphic') return <GraphicDialog key={request.ident} editor={request.editor} ident={request.ident} onClose={close} />;
  if (request?.kind === 'text') return <TextDialog key={request.ident} editor={request.editor} ident={request.ident} fresh={request.fresh} onClose={close} />;
  if (request?.kind === 'line') return <LineDialog key={request.ident} editor={request.editor} ident={request.ident} units={app.display.state.units} onClose={close} />;
  if (request?.kind === 'instrument') return <InstrumentDialog key={request.ident} editor={request.editor} ident={request.ident} onClose={close} />;
  if (request?.kind === 'diagram') {
    const data = app.simulation.diagramData(request.editor);
    return <DiagramDialog key={request.ident} editor={request.editor} ident={request.ident} {...(data ? { data } : {})} onClose={close} />;
  }
  if (request?.kind === 'diagram-traces')
    return <DiagramTracesDialog key={`${request.diagram}.${request.component}`} editor={request.editor} diagram={request.diagram} component={request.component} onClose={close} />;
  if (request?.kind === 'page')
    return <PageDialog app={app} editor={request.editor} inherited={app.project.inheritedForPage(request.editor)} from={app.project.pageOf(request.editor) ? 'do projeto' : 'das opções globais'} {...(request.tab ? { tab: request.tab } : {})} onClose={close} />;
  if (request?.kind === 'check') {
    const signalOut = app.core.signalOut;
    return <CheckDialog editor={request.editor} project={app.references.projectOf(request.editor)} enabled={app.enabledChecks()} units={app.display.state.units} {...(signalOut ? { signalOut } : {})} {...(request.onContinue ? { onContinue: request.onContinue } : {})} onClose={close} />;
  }
  if (request?.kind === 'quantities') return <QuantitiesDialog app={app} onClose={close} />;
  if (request?.kind === 'units') return <UnitsDialog app={app} onClose={close} />;
  if (request?.kind === 'cross-ref') return <CrossRefDialog key={request.ident ?? 'new'} app={app} editor={request.editor} {...(request.ident ? { ident: request.ident } : {})} onClose={close} />;
  if (request?.kind === 'mechanical-link') return <MechanicalLinkDialog editor={request.editor} contacts={request.contacts} onClose={close} />;
  if (request?.kind === 'contact-image') return <ContactImageDialog app={app} editor={request.editor} coil={request.coil} onClose={close} />;
  if (request?.kind === 'dxf') return <DxfImportDialog editor={request.editor} onClose={close} />;
  if (request?.kind === 'function-diagram') return <FunctionDiagramDialog key={request.ident ?? 'new'} editor={request.editor} {...(request.ident ? { ident: request.ident } : {})} {...(request.at ? { at: request.at } : {})} onClose={close} />;
  if (request?.kind === 'report') return <ReportDialog key={request.ident ?? 'new'} app={app} editor={request.editor} {...(request.ident ? { ident: request.ident } : {})} {...(request.at ? { at: request.at } : {})} {...(request.model ? { model: request.model } : {})} onClose={close} />;
  if (request?.kind === 'table') return <TableDialog key={request.ident ?? 'new'} editor={request.editor} {...(request.ident ? { ident: request.ident } : {})} {...(request.at ? { at: request.at } : {})} {...(request.model ? { model: request.model } : {})} onClose={close} />;
  if (request?.kind === 'templates') return <TemplatesDialog app={app} onClose={close} />;
  if (request?.kind === 'translations') return <TranslationsDialog app={app} editor={request.editor} onClose={close} />;
  if (request?.kind === 'cables') return <CablesDialog app={app} editor={request.editor} onClose={close} />;
  if (request?.kind === 'insert-terminals') return <InsertTerminalsDialog app={app} editor={request.editor} onClose={close} />;
  if (request?.kind === 'strips') return <StripsDialog app={app} editor={request.editor} onClose={close} />;
  if (request?.kind === 'conduction') return <ConductionDialog editor={request.editor} potential={request.potential} onClose={close} />;
  if (request?.kind === 'references') return <ReferencesDialog app={app} editor={request.editor} onClose={close} />;
  if (request?.kind === 'insert-interruption') return <InsertInterruptionDialog app={app} editor={request.editor} onClose={close} />;
  if (request?.kind === 'failures') return <FailuresDialog editor={request.editor} onClose={close} />;
  if (request?.kind === 'password') return <PasswordDialog title={request.title} check={request.check} onOk={request.onOk} onClose={close} />;
  if (request?.kind === 'confirm')
    return (
      <ConfirmDialog
        title={request.title}
        message={request.message}
        {...(request.yes ? { yes: request.yes } : {})}
        {...(request.onYes ? { onYes: request.onYes } : {})}
        {...(request.no ? { no: request.no } : {})}
        {...(request.onNo ? { onNo: request.onNo } : {})}
        onClose={close}
      />
    );
  if (request?.kind === 'options') return <OptionsDialog app={app} onClose={close} />;
  if (request?.kind === 'node') return <NodeDialog app={app} folder={request.folder} {...(request.tab ? { tab: request.tab } : {})} onClose={close} />;
  if (request?.kind === 'renumber') return <RenumberDialog app={app} folder={request.folder} onClose={close} />;
  if (request?.kind === 'selection-filter') return <SelectionFilterDialog app={app} onClose={close} />;
  if (request?.kind === 'layers') return <LayersDialog app={app} target={'editor' in request ? { editor: request.editor } : { folder: request.folder }} onClose={close} />;
  if (request?.kind === 'rename') return <RenameDialog app={app} item={request.item} onClose={close} />;
  if (request?.kind === 'profiles') return <ProfilesDialog app={app} {...(request.only ? { only: request.only } : {})} onClose={close} />;
  if (request?.kind === 'profile-choice') return <ProfilesDialog app={app} only={request.ids} onClose={close} />;
  if (request?.kind === 'profile') return <ProfileDialog app={app} mode={request.mode} {...(request.id ? { id: request.id } : {})} onClose={close} />;
  if (request?.kind === 'about') return <AboutDialog onClose={close} />;
  if (request?.kind === 'opc-links') return <OpcLinksDialog app={app} onClose={close} />;
  if (request?.kind === 'exercises') return <ExercisesDialog app={app} onClose={close} />;
  if (request?.kind === 'presentation') return <PresentationDialog app={app} onClose={close} />;
  if (request?.kind === 'technologies') return <TechnologiesDialog app={app} startup={request.startup === true} onClose={close} />;
  if (request?.kind === 'ribbon') return <RibbonDialog app={app} onClose={close} />;
  if (request?.kind === 'prompt') return <PromptDialog title={request.title} label={request.label} value={request.value} {...(request.password ? { password: true } : {})} onOk={request.onOk} onClose={close} />;
  if (request?.kind === 'find-symbol') return <FindSymbolDialog app={app} onClose={close} />;
  return null;
}
