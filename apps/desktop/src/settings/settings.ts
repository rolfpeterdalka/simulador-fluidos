/**
 * Opções do usuário (4.8): gravadas por usuário e lidas na partida (no
 * navegador, no armazenamento local; no aplicativo de desktop, num arquivo
 * da pasta do usuário, pelo `SettingsBackend`). Cada página do diálogo tem
 * o seu grupo, que o Redefinir volta ao padrão. Os grupos herdáveis das
 * páginas (Simulação, GRAFCET, Ambiente, Fluido) ficam com os nomes e
 * valores de 19.2 e valem para as páginas e nós que herdam (6.1). As
 * opções internas (exibição, grade, grandezas) também ficam aqui.
 */
import { groupValues, INHERITABLE_GROUPS, type InheritableGroup, propertyGroup, type PropertyValue, type XmlElement } from '@sf/document';
import { type CheckCode, type ConnectorLabels, DEFAULT_QUANTITIES, DEFAULT_SNAPS, SELECT_KINDS, type SelectKind, LINE_COLORS, type LineColors, type QuantitySettings, type SnapSettings } from '@sf/editor';
import { defaultLayerSettings, type LayerSettings } from './layers.ts';
import { type AppearanceSettings, defaultAppearance } from './appearance.ts';
import { defaultDimensions, type DimensionSettings } from './dimensions.ts';
import { defaultFolders, type FolderSettings } from './folders.ts';
import { defaultProjectAppearance, type ProjectAppearance } from './project-appearance.ts';
import { type CrossRefSettings, defaultCrossRefs } from './cross-references.ts';
import { defaultTexts, type TextSettings } from './texts.ts';
import { GrafcetText } from '@sf/grafcet';
import { GRAFCET_COLORS, GRAFCET_DEFAULT_COLORS } from '@sf/symbols';
import { DEFAULT_UNITS, type UnitChoices } from './units.ts';
import { allTechs, type TechChoice } from '../app/edition.ts';
import { type GamepadBinding, readBindings } from '../gamepad/gamepad.ts';
import { Store } from '../app/store.ts';

export type Technology = 'pneumatic' | 'hydraulic' | 'electric' | 'digital' | 'grafcet';

export const TECHNOLOGIES: readonly { id: Technology; label: string }[] = [
  { id: 'pneumatic', label: 'Pneumática' },
  { id: 'hydraulic', label: 'Hidráulica' },
  { id: 'electric', label: 'Elétrica' },
  { id: 'digital', label: 'Digital' },
  { id: 'grafcet', label: 'GRAFCET' },
];

export type RenameLinked = 'always' | 'ask' | 'never';

/** Estados de linha com cor (8.7, 4.8 Cores das linhas), por tipo de conector. */
export interface LineColorSettings {
  pneumatic: { idle: string; pressure: string; vacuum: string };
  hydraulic: { idle: string; pressure: string; vapour: string };
  electric: { idle: string; current: string };
  digital: { idle: string; high: string };
  /** Linhas elétricas pela tensão do nó: de `low` (0 V) a `high` (|U| ≥ `reference`). */
  byPotential: boolean;
  potential: { low: string; high: string; reference: number };
}

/** Cores do GRAFCET na simulação (12.2, 4.8). */
export interface GrafcetColors {
  stepActive: string;
  transitionEnabled: string;
  actionActive: string;
  actionWaiting: string;
  actionFalse: string;
}

/** Opções internas, sem página no diálogo (4.8, último parágrafo). */
export interface InternalSettings {
  grid: boolean;
  connectorLabels: ConnectorLabels;
  designations: boolean;
  linkFrames: boolean;
  quantities: QuantitySettings;
  grafcetText: GrafcetText;
  /** Pré-visualização da página escolhida na janela do projeto (4.4). */
  projectPreview: boolean;
  /** Unidades de exibição por grandeza (4.9); vazia, a do Anexo A. */
  units: UnitChoices;
  /** Janela da biblioteca (4.3). */
  library: LibraryView;
  /** Réguas na borda esquerda e superior da janela (5.10). */
  rulers: boolean;
  /** Divisões de página nas bordas da janela (6.3). */
  divisions: boolean;
  /** Contorno da folha (Bordas de página). */
  pageBorders: boolean;
  /** Modo especialista: ajustes finos, como as divisões de página com o mouse (6.3). */
  expert: boolean;
  /** Seta do sentido do fluxo no meio de cada segmento (8.7). */
  flowDirection: boolean;
  /** Esteira: traços andando ao longo das linhas com fluxo (8.7). */
  flowAnimation: boolean;
  /** Setas de referência nos instrumentos elétricos (8.7). */
  referenceArrows: boolean;
  /** Numeração dos caminhos de corrente (tecla N, 6.6). */
  pathNumbers: boolean;
  /** Encaixes de objeto do desenho (5.10). */
  snaps: SnapSettings;
  /** Conexão automática ao soltar símbolos (5.4, Shift+A). */
  autoConnect: boolean;
  /** Seleção: só objetos da camada ativa (5.10). */
  activeLayerOnly: boolean;
  /** Seleção: o texto de identificação não se move sozinho; clicar nele seleciona o símbolo (5.10). */
  protectConnectorTexts: boolean;
  /** Filtro de seleção "antes de selecionar" (5.10): ligado, só os tipos marcados se selecionam. */
  selectionFilter: { on: boolean; types: Record<SelectKind, boolean> };
}

/** Vista da janela da biblioteca (4.3, D114). */
export interface LibraryView {
  /** Árvore com os nomes, ou ícones em grade sob cada pasta. */
  mode: 'tree' | 'icons';
  iconSize: 'small' | 'medium' | 'large';
  /** Mostrar todos os símbolos: uma lista só, em ordem alfabética, sem as pastas. */
  flat: boolean;
  /** Busca aproximada (tolerância a erros de digitação). */
  fuzzy: boolean;
}

export interface Settings {
  general: {
    /** Desfazer comum a todas as páginas do projeto (5.15). */
    projectUndo: boolean;
    /** Abrir páginas avulsas como projeto (4.4). */
    openPagesAsProject: boolean;
    /** Módulo de E/S: módulos e portas contados a partir de 1 (13.4). */
    ioFromOne: boolean;
    /** Tecnologias ativas da última sessão (1.4). */
    technologies: TechChoice;
    /** Perguntar as tecnologias na partida (1.4). */
    askTechnologies: boolean;
  };
  save: {
    /** GZIP (19.7, regra 6); desligado grava XML legível. */
    compress: boolean;
    /** Guarda a versão anterior (`.bak`); só no aplicativo de desktop. */
    backup: boolean;
    /** Relê e interpreta o arquivo antes de substituir o anterior (19.7, regra 1). */
    verify: boolean;
    /** Pasta própria para cada projeto novo; só no aplicativo de desktop. */
    projectFolder: boolean;
  };
  connections: {
    /** Direções da conexão automática (5.4) por tipo de conector. */
    autoConnect: Record<Technology, { horizontal: boolean; vertical: boolean }>;
    /** Ligar só conectores do mesmo tipo (5.2). */
    sameTypesOnly: boolean;
    /** Renomear interrupções e potenciais ligados (6.4). */
    renameLinked: RenameLinked;
  };
  warnings: {
    /** Verificação em segundo plano (4.7). */
    background: boolean;
    tooltip: boolean;
    /** Mensagens de 5.14 desligadas. */
    off: CheckCode[];
  };
  /** Grupos herdáveis de 19.2, como texto do arquivo e unidade. */
  groups: Record<InheritableGroup, Record<string, PropertyValue>>;
  /** Óleo pronto escolhido na página Fluido (só o nome; os valores ficam no grupo). */
  fluid: string;
  lineColors: LineColorSettings;
  grafcetColors: GrafcetColors;
  /** Impressão (6.10): o papel, a orientação, as margens adicionais e a impressora da última vez. */
  print: PrintSettings;
  /** Sons da simulação (8.7, 4.8 Som). */
  sound: SoundSettings;
  /** OPC UA (13.1, 4.8 OPC). */
  opc: OpcSettings;
  /** Atribuições do controle de jogo (8.5). */
  gamepad: GamepadBinding[];
  /** Aparência (4.8). */
  appearance: AppearanceSettings;
  /** Cotas novas (4.8 Cotas, 5.13). */
  dimensions: DimensionSettings;
  /** Pastas iniciais dos diálogos de arquivo (4.8 Pastas). */
  folders: FolderSettings;
  /** Aparência do projeto (4.8). */
  projectAppearance: ProjectAppearance;
  /** Componentes do texto das referências cruzadas (4.8, 6.4). */
  crossRefs: CrossRefSettings;
  /** Fonte e tamanho por tipo de texto (4.8 Textos). */
  texts: TextSettings;
  /** Camadas de desenho (5.10, 4.8 Camadas). */
  layers: LayerSettings;
  internal: InternalSettings;
}

/** Categorias de som da simulação (8.7, 4.8 Som). */
export type SoundCategory = 'switch' | 'relay' | 'valve' | 'cylinder' | 'horn';

export const SOUND_CATEGORIES: readonly { id: SoundCategory; label: string }[] = [
  { id: 'switch', label: 'Chave ou contato' },
  { id: 'relay', label: 'Relé' },
  { id: 'valve', label: 'Válvula' },
  { id: 'cylinder', label: 'Cilindro' },
  { id: 'horn', label: 'Campainha' },
];

/** Página Som (4.8): som ligado e, por categoria, ligada ou não e o arquivo próprio. */
/** Servidor OPC UA (13.1): só no aplicativo de desktop. */
export interface OpcSettings {
  /** Servidor ligado (Simulação > OPC UA); desligado por padrão. */
  server: boolean;
  port: number;
  /** Identificadores numéricos (`i=`) em vez de textuais (`s=`). */
  numericIds: boolean;
  /** Identificadores detalhados, começando pela descrição do projeto. */
  detailedIds: boolean;
  /** Gravar a lista de nós a cada simulação. */
  writeNodeList: boolean;
}

export interface SoundSettings {
  enabled: boolean;
  categories: Record<SoundCategory, SoundChoice>;
}

export interface SoundChoice {
  on: boolean;
  /** Arquivo próprio como URL de dados; vazio, o som do programa. */
  file: string;
  /** Nome do arquivo escolhido, para mostrar. */
  name: string;
}

export interface PrintSettings {
  /** Nome do formato do papel (A4, Carta…). */
  paper: string;
  /** Automática: a da página. */
  orientation: 'auto' | 'portrait' | 'landscape';
  /** Margens adicionais, em mm. */
  margins: { left: number; top: number; right: number; bottom: number };
  /** Impressora escolhida (aplicativo de desktop); vazia, a padrão do sistema. */
  printer: string;
}

/** Óleos prontos (4.8, Fluido): valores típicos de óleo mineral por grau ISO VG. Modelo proposto (D110). */
export const FLUIDS: readonly { id: string; label: string; values: Record<string, string> }[] = [
  { id: 'vg22', label: 'Óleo mineral ISO VG 22', values: { density40: '865', density100: '865', kin_visco40: '22', kin_visco100: '4.4' } },
  { id: 'vg32', label: 'Óleo mineral ISO VG 32', values: { density40: '870', density100: '870', kin_visco40: '32', kin_visco100: '5.4' } },
  { id: 'vg46', label: 'Óleo mineral ISO VG 46', values: { density40: '875', density100: '875', kin_visco40: '46', kin_visco100: '6.8' } },
  { id: 'vg68', label: 'Óleo mineral ISO VG 68', values: { density40: '880', density100: '880', kin_visco40: '68', kin_visco100: '8.7' } },
];

const defaultGroups = (): Settings['groups'] => {
  const out = {} as Settings['groups'];
  for (const g of INHERITABLE_GROUPS) out[g] = groupValues(g, undefined);
  // 4.8: "tratar linhas de conexão como ideais (padrão ligado)"; a página nova grava `false` e herda (D110).
  out['simulation-properties']['ideal-lines'] = { value: 'true' };
  return out;
};

/** Cores com nome dos símbolos do GRAFCET com as cores das opções. */
export function grafcetPalette(c: GrafcetColors): Record<string, string> {
  return Object.fromEntries((Object.keys(GRAFCET_COLORS) as (keyof GrafcetColors)[]).map((k) => [GRAFCET_COLORS[k], c[k]]));
}

/** Tabela de cores por tipo e estado de linha (8.7) a partir das opções. */
export function lineColorTable(c: LineColorSettings): LineColors {
  return { pneumatic: c.pneumatic, hydraulic: c.hydraulic, electric: c.electric, digital: c.digital };
}

const rgb = (hex: string): [number, number, number] | undefined => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return undefined;
  const n = Number.parseInt(m[1] as string, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Cor de uma linha elétrica pela tensão do nó (4.8): de `low` em 0 V a `high` em |U| ≥ `reference`. */
export function potentialColor(p: LineColorSettings['potential'], volts: number): string {
  const a = rgb(p.low);
  const b = rgb(p.high);
  if (!a || !b) return p.high;
  const t = p.reference > 0 ? Math.min(1, Math.abs(volts) / p.reference) : 1;
  const c = a.map((v, i) => Math.round(v + ((b[i] as number) - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function defaultSettings(): Settings {
  const all = { horizontal: true, vertical: true };
  return {
    general: { projectUndo: false, openPagesAsProject: false, ioFromOne: false, technologies: allTechs(), askTechnologies: true },
    save: { compress: true, backup: false, verify: true, projectFolder: false },
    connections: {
      autoConnect: { pneumatic: { ...all }, hydraulic: { ...all }, electric: { ...all }, digital: { ...all }, grafcet: { horizontal: false, vertical: true } },
      sameTypesOnly: true,
      renameLinked: 'ask',
    },
    warnings: { background: false, tooltip: true, off: [] },
    groups: defaultGroups(),
    fluid: 'vg22',
    lineColors: {
      pneumatic: { idle: LINE_COLORS.pneumatic?.idle ?? '', pressure: LINE_COLORS.pneumatic?.pressure ?? '', vacuum: LINE_COLORS.pneumatic?.vacuum ?? '' },
      hydraulic: { idle: LINE_COLORS.hydraulic?.idle ?? '', pressure: LINE_COLORS.hydraulic?.pressure ?? '', vapour: LINE_COLORS.hydraulic?.vapour ?? '' },
      electric: { idle: LINE_COLORS.electric?.idle ?? '', current: LINE_COLORS.electric?.current ?? '' },
      digital: { idle: LINE_COLORS.digital?.idle ?? '', high: LINE_COLORS.digital?.high ?? '' },
      byPotential: false,
      potential: { low: '#1e56b0', high: '#d32f2f', reference: 24 },
    },
    grafcetColors: { ...GRAFCET_DEFAULT_COLORS },
    print: { paper: 'A4', orientation: 'auto', margins: { left: 10, top: 10, right: 10, bottom: 10 }, printer: '' },
    gamepad: [],
    appearance: defaultAppearance(),
    dimensions: defaultDimensions(),
    folders: defaultFolders(),
    projectAppearance: defaultProjectAppearance(),
    crossRefs: defaultCrossRefs(),
    texts: defaultTexts(),
    layers: defaultLayerSettings(),
    opc: { server: false, port: 4840, numericIds: false, detailedIds: false, writeNodeList: false },
    sound: {
      enabled: true,
      categories: Object.fromEntries(SOUND_CATEGORIES.map((c) => [c.id, { on: true, file: '', name: '' }])) as Record<SoundCategory, SoundChoice>,
    },
    internal: { grid: true, connectorLabels: 'all', designations: true, linkFrames: false, quantities: DEFAULT_QUANTITIES, grafcetText: GrafcetText.PerElement, projectPreview: false, units: { ...DEFAULT_UNITS }, library: { mode: 'tree', iconSize: 'small', flat: false, fuzzy: false }, rulers: false, divisions: false, pageBorders: true, expert: false, flowDirection: false, flowAnimation: false, referenceArrows: true, pathNumbers: false, snaps: { ...DEFAULT_SNAPS }, autoConnect: true, activeLayerOnly: false, protectConnectorTexts: false, selectionFilter: { on: false, types: Object.fromEntries(SELECT_KINDS.map((k) => [k.kind, true])) as Record<SelectKind, boolean> } },
  };
}

/** Páginas do diálogo e o grupo de opções que o Redefinir de cada uma volta ao padrão. */
export type SettingsPage = 'general' | 'save' | 'connections' | 'warnings' | InheritableGroup | 'lineColors' | 'grafcetColors' | 'sound' | 'opc' | 'layers' | 'appearance' | 'dimensions' | 'folders' | 'projectAppearance' | 'crossRefs' | 'texts';

/** O grupo da página do diálogo de volta ao padrão (Redefinir). */
export function resetSettingsPage(s: Settings, page: SettingsPage, d: Settings = defaultSettings()): Settings {
  if (page === 'general' || page === 'save' || page === 'connections' || page === 'warnings' || page === 'lineColors' || page === 'grafcetColors' || page === 'sound' || page === 'opc' || page === 'layers' || page === 'appearance' || page === 'dimensions' || page === 'folders' || page === 'projectAppearance' || page === 'crossRefs' || page === 'texts') return { ...s, [page]: d[page] };
  return { ...s, groups: { ...s.groups, [page]: d.groups[page] }, ...(page === 'physical-fluid-properties' ? { fluid: d.fluid } : {}) };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * O gravado sobre os padrões: só as chaves conhecidas e do mesmo tipo
 * (opções de uma versão mais nova ou estragadas não quebram a partida).
 * Os grupos de 19.2 aceitam os idents conhecidos do grupo.
 */
export function mergeSettings(base: unknown, saved: unknown): unknown {
  if (isObject(base) && isObject(saved)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(base)) out[k] = k in saved ? mergeSettings(v, saved[k]) : v;
    return out;
  }
  if (Array.isArray(base)) return Array.isArray(saved) && saved.every((x) => typeof x === 'string') ? saved : base;
  return typeof saved === typeof base ? saved : base;
}

/** Onde as opções ficam gravadas. */
export interface SettingsBackend {
  load(): unknown;
  save(data: Settings): void;
}

const STORAGE_KEY = 'sfd.options.v1';

/** Armazenamento local do navegador; sem ele (testes), só a memória. */
export function localBackend(): SettingsBackend {
  const storage = typeof localStorage === 'undefined' ? undefined : localStorage;
  return {
    load: () => {
      try {
        const raw = storage?.getItem(STORAGE_KEY);
        return raw ? (JSON.parse(raw) as unknown) : undefined;
      } catch {
        return undefined;
      }
    },
    save: (data) => {
      try {
        storage?.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Sem espaço ou bloqueado: as opções valem até fechar.
      }
    },
  };
}

export class SettingsController {
  readonly state: Store<Settings>;
  readonly #backend: SettingsBackend;

  constructor(backend: SettingsBackend = localBackend()) {
    this.#backend = backend;
    const saved = backend.load();
    const merged = mergeSettings(defaultSettings(), saved) as Settings;
    // Listas de objetos não passam pela mistura genérica: cada atribuição é conferida.
    merged.gamepad = readBindings(isObject(saved) ? saved.gamepad : undefined);
    this.state = new Store(merged);
  }

  get value(): Settings {
    return this.state.state;
  }

  /** Troca as opções e grava. */
  set(next: Settings): void {
    this.state.set(next);
    this.#backend.save(next);
  }

  update(change: (s: Settings) => Settings): void {
    this.set(change(this.value));
  }

  /** Volta ao padrão o grupo da página do diálogo (Redefinir). */
  /** Opções vindas de fora (perfil, 7.2): misturadas sobre os padrões como as gravadas. */
  load(saved: unknown): void {
    const merged = mergeSettings(defaultSettings(), saved) as Settings;
    merged.gamepad = readBindings(isObject(saved) ? saved.gamepad : undefined);
    this.set(merged);
  }

  reset(page: SettingsPage): void {
    this.set(resetSettingsPage(this.value, page));
  }

  /** Restaurar configurações padrão (Gerenciar > Opções): todas. */
  resetAll(): void {
    this.set(defaultSettings());
  }

  /** Grupo das opções globais, para as páginas que herdam (6.1). */
  group(name: InheritableGroup): XmlElement {
    return propertyGroup(name, this.value.groups[name], false);
  }
}
