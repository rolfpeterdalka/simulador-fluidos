/**
 * Páginas e grupos da faixa de opções (4.2) e a barra de acesso rápido
 * (4.1), por id de comando. Comandos ainda não registrados não aparecem;
 * grupos e páginas vazios também não.
 */

export interface RibbonGroup {
  label: string;
  commands: string[];
}

export interface RibbonPage {
  id: string;
  label: string;
  groups: RibbonGroup[];
}

export const QUICK_ACCESS = ['file.save', 'edit.undo', 'edit.redo', 'page.check', 'edit.autoConnect', 'view.layers'];

export const RIBBON: RibbonPage[] = [
  {
    id: 'file',
    label: 'Arquivo',
    groups: [
      { label: 'Arquivos', commands: ['file.new', 'file.open', 'file.exercises', 'file.save', 'file.saveAll', 'file.saveAs', 'file.print'] },
      { label: 'Fechar', commands: ['file.close', 'file.closeProject'] },
      { label: 'Importar e exportar', commands: ['file.importDxf', 'file.export', 'file.saveAsLibrary', 'file.exportSymbol'] },
    ],
  },
  {
    id: 'home',
    label: 'Início',
    groups: [
      { label: 'Área de transferência', commands: ['edit.paste', 'edit.copy', 'edit.cut'] },
      { label: 'Seleção', commands: ['edit.properties', 'edit.selectAll', 'edit.delete'] },
      { label: 'Agrupamento', commands: ['edit.group', 'edit.macro', 'edit.ungroup', 'edit.crossReference'] },
      { label: 'Girar', commands: ['edit.rotateLeft', 'edit.rotateRight', 'edit.rotateMode', 'edit.scaleMode'] },
      { label: 'Espelhar', commands: ['edit.mirrorH', 'edit.mirrorV'] },
      { label: 'Alinhamento', commands: ['edit.alignLeft', 'edit.alignCenterH', 'edit.alignRight', 'edit.alignTop', 'edit.alignCenterV', 'edit.alignBottom'] },
      { label: 'Camadas', commands: ['view.layers'] },
      { label: 'Zoom', commands: ['view.zoomAll', 'view.zoom100', 'view.zoomArea', 'view.lastView'] },
    ],
  },
  {
    id: 'simulation',
    label: 'Simulação',
    groups: [
      { label: 'Execução', commands: ['sim.stop', 'sim.start', 'sim.pause', 'sim.reset', 'sim.rewind', 'sim.step', 'sim.untilChange', 'sim.forward'] },
      { label: 'Instrumentos virtuais', commands: ['instrument.universal', 'instrument.voltage', 'instrument.current', 'instrument.pressure', 'instrument.flow'] },
      { label: 'Reparo', commands: ['repair.mode', 'repair.log'] },
      { label: 'Falhas', commands: ['failure.select', 'failure.manage'] },
      { label: 'Entradas', commands: ['sim.gamepad', 'io.module'] },
      { label: 'OPC UA', commands: ['opc.server', 'opc.variables'] },
    ],
  },
  {
    id: 'insert',
    label: 'Inserir',
    groups: [
      { label: 'Geral', commands: ['insert.text', 'insert.image', 'insert.functionDiagram', 'insert.symbolFile'] },
      { label: 'Listas', commands: ['insert.table', 'insert.report'] },
      { label: 'Desenho', commands: ['insert.line', 'insert.rect', 'insert.circle', 'insert.ellipse', 'insert.polyline'] },
      { label: 'Símbolo', commands: ['insert.findSymbol'] },
      { label: 'Ligação', commands: ['insert.conductionLine', 'insert.setConnector', 'insert.potential', 'insert.interruption', 'insert.terminals', 'insert.cable', 'insert.harness'] },
      { label: 'Contatos', commands: ['insert.mechanicalLink', 'insert.removeMechanicalLink'] },
      { label: 'Cotas', commands: ['insert.dimH', 'insert.dimV', 'insert.dimAligned', 'insert.dimAngle', 'insert.dimFlag'] },
    ],
  },
  {
    id: 'selection',
    label: 'Seleção',
    groups: [
      { label: 'Geral', commands: ['select.activeLayerOnly', 'select.protectConnectorTexts'] },
      { label: 'Tipos de objeto', commands: ['select.filter'] },
      { label: 'Camadas', commands: ['select.activeLayer'] },
    ],
  },
  {
    id: 'edit',
    label: 'Editar',
    groups: [
      { label: 'Propriedades', commands: ['edit.rotateMode', 'edit.scaleMode', 'edit.polyline', 'edit.autoConnect'] },
      { label: 'Encaixe', commands: ['snap.end', 'snap.middle', 'snap.intersection', 'snap.center', 'snap.grid', 'snap.connector'] },
      { label: 'Cor e estilo', commands: ['style.color', 'style.line', 'style.width', 'style.start', 'style.end'] },
      { label: 'Derivação em T', commands: ['edit.junctionStyle'] },
    ],
  },
  {
    id: 'display',
    label: 'Exibir',
    groups: [
      { label: 'Descrições de conectores', commands: ['display.connectorsNone', 'display.connectorsSelected', 'display.connectorsAll', 'display.designations', 'display.linkFrames'] },
      { label: 'GRAFCET', commands: ['display.grafcetPerElement', 'display.grafcetDesignation', 'display.grafcetFormula'] },
      { label: 'Opções de exibição', commands: ['display.values', 'display.flowDirection', 'display.flowAnimation', 'display.referenceArrows', 'display.pathNumbers', 'display.contactImages'] },
    ],
  },
  {
    id: 'view',
    label: 'Vista',
    groups: [
      { label: 'Auxílios', commands: ['view.pageBorders', 'view.grid', 'view.rulers', 'view.divisions'] },
      { label: 'Dispositivos', commands: ['view.mouse3d'] },
      { label: 'Janelas', commands: ['view.newWindow', 'view.overview', 'view.cascade', 'view.tileVertical', 'view.tileHorizontal', 'view.windows', 'view.closeAll', 'view.library', 'view.project'] },
    ],
  },
  {
    id: 'page',
    label: 'Página',
    groups: [
      { label: 'Desenho', commands: ['page.check'] },
      { label: 'Propriedades', commands: ['page.frame', 'page.size', 'page.layers', 'page.properties'] },
    ],
  },
  {
    id: 'project',
    label: 'Projeto',
    groups: [
      { label: 'Páginas', commands: ['project.newPage', 'project.addPage', 'project.newFolder', 'project.removePage', 'project.renumber'] },
      { label: 'Propriedades', commands: ['project.frame', 'project.layers', 'project.properties'] },
      { label: 'CAD elétrico', commands: ['project.references', 'project.strips', 'project.cables', 'project.translations'] },
    ],
  },
  {
    id: 'library',
    label: 'Biblioteca',
    groups: [
      { label: 'Adicionar', commands: ['library.new', 'library.open', 'library.addFolder'] },
      { label: 'Biblioteca ativa', commands: ['library.sort', 'library.rename', 'library.close'] },
      { label: 'Unidades', commands: ['library.units'] },
    ],
  },
  {
    id: 'manage',
    label: 'Gerenciar',
    groups: [
      { label: 'Modelos', commands: ['manage.templates'] },
      { label: 'Opções', commands: ['manage.options', 'manage.resetOptions', 'ribbon.customize', 'manage.technologies'] },
      { label: 'Perfis', commands: ['profile.list', 'profile.new', 'profile.saveAs', 'profile.edit', 'profile.configMode', 'profile.showAll'] },
    ],
  },
  {
    id: 'help',
    label: 'Ajuda',
    groups: [
      { label: 'Ajuda', commands: ['help.contents', 'help.description'] },
      { label: 'Material didático', commands: ['file.exercises', 'didactic.presentation'] },
      { label: 'Versão', commands: ['help.versions', 'help.about'] },
    ],
  },
];
