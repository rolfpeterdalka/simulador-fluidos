/**
 * Perfis do usuário (7.2, D150): o que a interface mostra. Um perfil guarda
 * a faixa de opções e os atalhos, a biblioteca visível, os parâmetros e as
 * abas visíveis dos diálogos, as opções e a visibilidade delas e os
 * circuitos de exercício visíveis — só as categorias marcadas como salvas.
 * As outras ficam como no padrão (tudo visível, faixa de fábrica).
 *
 * Chaves do que se oculta:
 * - biblioteca: `pasta:Pneumática/Válvulas` ou o identificador da classe;
 * - parâmetros: classe → idents; abas: classe → abas, `*` → todas as classes;
 * - abas das propriedades: `page:<aba>` e `node:<aba>`;
 * - opções: a página do diálogo.
 */
import type { RibbonPage } from '../ribbon/layout.ts';

export type ProfileCategory = 'ribbon' | 'library' | 'dialogs' | 'options' | 'exercises';

export const PROFILE_CATEGORIES: readonly { id: ProfileCategory; label: string }[] = [
  { id: 'ribbon', label: 'Faixa de opções e atalhos' },
  { id: 'library', label: 'Biblioteca visível' },
  { id: 'dialogs', label: 'Parâmetros e abas dos diálogos' },
  { id: 'options', label: 'Opções e a visibilidade delas' },
  { id: 'exercises', label: 'Circuitos de exercício visíveis' },
];

/** Faixa personalizada (4.2): páginas, barra de acesso rápido e comandos com ícone pequeno. */
export interface RibbonLayout {
  pages: RibbonPage[];
  quick: string[];
  small: string[];
}

export interface Profile {
  /** Nome do arquivo, sem a extensão; único. */
  id: string;
  /** Título mostrado; único. */
  title: string;
  categories: Record<ProfileCategory, { saved: boolean; showAll: boolean }>;
  /** SHA-256 (hexadecimal) da senha para sair do perfil ou editá-lo. */
  password?: string;
  /** Impedir a troca de perfil. */
  lockSwitch: boolean;
  ribbon?: RibbonLayout;
  /** Atalhos mudados: comando → atalho ("" tira o atalho). */
  shortcuts: Record<string, string>;
  library: {
    hidden: string[];
    /** Só estas classes da biblioteca padrão (perfis de fundamentos). */
    only?: string[];
  };
  dialogs: {
    params: Record<string, string[]>;
    tabs: Record<string, string[]>;
    /** Abas das propriedades de página (`page:`) e de nó do projeto (`node:`). */
    pageTabs: string[];
  };
  options: {
    hidden: string[];
    /** Opções gravadas com o perfil (aplicadas ao entrar nele). */
    values?: unknown;
  };
  exercises: { hidden: string[] };
}

export const PROFILE_EXTENSION = '.sfdf';
export const PROFILE_FORMAT = 'sf-perfil';

const all = (saved: boolean, showAll = true): Profile['categories'] =>
  Object.fromEntries(PROFILE_CATEGORIES.map((c) => [c.id, { saved, showAll }])) as Profile['categories'];

export function emptyProfile(id: string, title: string): Profile {
  return { id, title, categories: all(true), lockSwitch: false, shortcuts: {}, library: { hidden: [] }, dialogs: { params: {}, tabs: {}, pageTabs: [] }, options: { hidden: [] }, exercises: { hidden: [] } };
}

/** Classes de um conjunto didático básico de pneumática (cerca de 30), escolhidas pelo início do identificador. */
const PNEUMATIC_BASICS = [
  'Pneu.Supply.AirSupply',
  'Pneu.Supply.Compressor01',
  'Pneu.Supply.AirServiceUnit01',
  'Pneu.Supply.AirFilter',
  'Pneu.Supply.Lubricator',
  'Pneu.Supply.StartupValve',
  'Pneu.Supply.ManifoldC8',
  'Pneu.Supply.Silencer',
  'Pneu.Supply.BlindPlug',
  'Pneu.Actuator.CYL_CONF',
  'Pneu.Actuator.RotaryMotor',
  'Pneu.Actuator.SemiRotaryMotor',
  'Pneu.DirectionalValve.TwoPins',
  'Pneu.DirectionalValve.ThreePins',
  'Pneu.DirectionalValve.FourPins',
  'Pneu.DirectionalValve.FivePins',
  'Pneu.DirectionalValveNC.ThreeTwo01',
  'Pneu.FlowValve.Nozzle01',
  'Pneu.FlowValve.NozzleVariable01',
  'Pneu.FlowValve.ThrottleCheckValve',
  'Pneu.ShutoffValve.CheckValve01',
  'Pneu.ShutoffValve.ShuttleValve',
  'Pneu.ShutoffValve.TwoPressureValve',
  'Pneu.ShutoffValve.QuickExhaust',
  'Pneu.ShutoffValve.Timer1',
  'Pneu.PressureValve.PressureReducingValve01',
  'Pneu.PressureValve.PressureSequenceValve',
  'Pneu.Sensor.Manometer',
  'Pneu.Sensor.PressureSwitch',
  'Pneu.Vacuum.VacuumGenerator_05L',
  'Pneu.Vacuum.VacuumSuctionCup',
];
const HYDRAULIC_BASICS = [
  'Hyd.Supply.Pump01',
  'Hyd.Supply.PumpBlock01',
  'Hyd.Supply.Tank',
  'Hyd.Supply.Filter',
  'Hyd.Supply.Accumulator01',
  'Hyd.Supply.Distributor4x',
  'Hyd.Supply.BlindPlug',
  'Hyd.Supply.HoseLine',
  'Hyd.Actuator.CYL_CONF',
  'Hyd.Actuator.RotaryMotor',
  'Hyd.Actuator.LoadingUnit_1',
  'Hyd.DirectionalValve.TwoPins',
  'Hyd.DirectionalValve.ThreePins',
  'Hyd.DirectionalValve.FourPins',
  'Hyd.FlowValve.ThrottleValve',
  'Hyd.FlowValve.ThrottleCheckValve',
  'Hyd.FlowValve.FlowControlValve2Way01',
  'Hyd.FlowValve.ShutoffValve',
  'Hyd.ShutoffValve.CheckValve01',
  'Hyd.ShutoffValve.CheckValvePilotToOpen01',
  'Hyd.ShutoffValve.ShuttleValve',
  'Hyd.PressureValve.PressureReliefValve01',
  'Hyd.PressureValve.PressureReliefValvePiloted01',
  'Hyd.PressureValve.PressureRegulator3Way',
  'Hyd.PressureValve.PressureSequenceValve01',
  'Hyd.PressureValve.CounterbalanceValve',
  'Hyd.Sensor.Manometer',
  'Hyd.Sensor.Flowmeter',
  'Hyd.Sensor.PressureSwitch',
  'Hyd.Sensor.Thermometer',
];
const DC_BASICS = [
  'ET.Source.ConstantVoltage',
  'ET.Source.Pot24V',
  'ET.Source.Pot0V',
  'ET.Source.Ground',
  'ET.Basic.Resistor',
  'ET.Basic.Potentiometer',
  'ET.Basic.Capacitor',
  'ET.Basic.Inductor',
  'ET.Basic.ResistorLDR',
  'ET.Basic.ResistorNTC',
  'ET.Switch.MakeSwitch',
  'ET.Switch.BreakSwitch',
  'ET.Switch.ChangeoverSwitch',
  'ET.Switch.MakeSwitchManualDetent',
  'ET.Switch.MakeSwitchManualNoDetent',
  'ET.Switch.BreakSwitchManualNoDetent',
  'ET.Relay.Relay',
  'ET.Relay.RelayDelayOn',
  'ET.Relay.RelayDelayOff',
  'ET.Sensor.AmpereMeter',
  'ET.Sensor.Voltmeter',
  'ET.Sensor.OhmMeter',
  'ET.Sensor.IndicatorLight',
  'ET.Sensor.IndicatorBuzzer',
  'ET.Protection.Fuse',
  'ET.Semiconductor.Diode',
  'ET.Semiconductor.LED_red',
  'ET.Semiconductor.LED_green',
  'ET.Actuator.DCMotorSimple',
];

/** Ribbon concentrada na página Início (perfis de fundamentos): o resto da faixa some. */
const BASIC_RIBBON = (): RibbonLayout => ({
  quick: ['file.save', 'edit.undo', 'edit.redo'],
  small: [],
  pages: [
    {
      id: 'home',
      label: 'Início',
      groups: [
        { label: 'Arquivos', commands: ['file.new', 'file.open', 'file.save', 'file.print'] },
        { label: 'Edição', commands: ['edit.paste', 'edit.copy', 'edit.cut', 'edit.delete', 'edit.properties'] },
        { label: 'Girar', commands: ['edit.rotateLeft', 'edit.rotateRight', 'edit.mirrorH', 'edit.mirrorV'] },
        { label: 'Simulação', commands: ['sim.stop', 'sim.start', 'sim.pause', 'sim.reset'] },
        { label: 'Zoom', commands: ['view.zoomAll', 'view.zoom100'] },
        { label: 'Ajuda', commands: ['help.contents', 'help.about'] },
      ],
    },
  ],
});

/**
 * Perfis prontos (7.2): gravados na primeira partida e depois editáveis
 * como os outros. `classes` são todas as classes da biblioteca padrão
 * com o que o Anexo A marca para cada perfil.
 */
export function builtInProfiles(classes: readonly { id: string; profiles: readonly string[] }[]): Profile[] {
  // Lista exata: a classe tem de existir no catálogo.
  const by = (ids: readonly string[]) => [...new Set(classes.filter((c) => ids.includes(c.id)).map((c) => c.id))];
  const fundamentals = (id: string, title: string, only: string[]): Profile => ({
    ...emptyProfile(id, title),
    ribbon: BASIC_RIBBON(),
    library: { hidden: [], only },
    options: { hidden: ['folders', 'projectAppearance', 'crossRefs', 'texts', 'dimensions', 'layers', 'grafcet'] },
    categories: { ...all(true, false), options: { saved: false, showAll: false } },
  });
  return [
    { ...emptyProfile('especialista', 'Especialista'), categories: all(false) },
    { ...emptyProfile('padrao', 'Padrão'), categories: all(true) },
    fundamentals('fundamentos-pneumatica', 'Fundamentos de pneumática', by(PNEUMATIC_BASICS)),
    fundamentals('fundamentos-hidraulica', 'Fundamentos de hidráulica', by(HYDRAULIC_BASICS)),
    fundamentals('fundamentos-cc', 'Fundamentos de corrente contínua', by(DC_BASICS)),
    { ...fundamentals('mecatronica-basica', 'Mecatrônica básica', classes.filter((c) => c.profiles.includes('mecatrônica básica')).map((c) => c.id)), ribbon: undefined, categories: { ...all(true, false), ribbon: { saved: false, showAll: false }, options: { saved: false, showAll: false } } },
  ];
}

/** Arquivo do perfil: JSON com a marca do formato. Só as categorias salvas vão para o arquivo. */
export function profileToFile(p: Profile): Uint8Array {
  const out: Partial<Profile> & { format: string; version: number } = { format: PROFILE_FORMAT, version: 1, id: p.id, title: p.title, categories: p.categories, lockSwitch: p.lockSwitch, ...(p.password ? { password: p.password } : {}) };
  if (p.categories.ribbon.saved) Object.assign(out, { shortcuts: p.shortcuts, ...(p.ribbon ? { ribbon: p.ribbon } : {}) });
  if (p.categories.library.saved) out.library = p.library;
  if (p.categories.dialogs.saved) out.dialogs = p.dialogs;
  if (p.categories.options.saved) out.options = p.options;
  if (p.categories.exercises.saved) out.exercises = p.exercises;
  return new TextEncoder().encode(JSON.stringify(out, null, 2));
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const record = (v: unknown): Record<string, string[]> => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, strings(x)])) : {});
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function readRibbon(v: unknown): RibbonLayout | undefined {
  if (!isObj(v) || !Array.isArray(v.pages)) return undefined;
  const pages = v.pages.filter(isObj).map((p, i) => ({
    id: typeof p.id === 'string' ? p.id : `pagina${i}`,
    label: typeof p.label === 'string' ? p.label : 'Página',
    groups: (Array.isArray(p.groups) ? p.groups : []).filter(isObj).map((g) => ({ label: typeof g.label === 'string' ? g.label : 'Grupo', commands: strings(g.commands) })),
  }));
  return { pages, quick: strings(v.quick), small: strings(v.small) };
}

/** Lê um perfil gravado (arquivo ou armazenamento); `undefined` se não for um perfil. */
export function readProfile(v: unknown): Profile | undefined {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.title !== 'string') return undefined;
  const base = emptyProfile(v.id.replace(/[^\w.-]+/g, '-').slice(0, 60) || 'perfil', v.title.slice(0, 80));
  const cats = isObj(v.categories) ? v.categories : {};
  for (const c of PROFILE_CATEGORIES) {
    const x = cats[c.id];
    if (isObj(x)) base.categories[c.id] = { saved: x.saved === true, showAll: x.showAll !== false };
  }
  const lib = isObj(v.library) ? v.library : {};
  const dlg = isObj(v.dialogs) ? v.dialogs : {};
  const opt = isObj(v.options) ? v.options : {};
  const ex = isObj(v.exercises) ? v.exercises : {};
  const ribbon = readRibbon(v.ribbon);
  return {
    ...base,
    ...(typeof v.password === 'string' && /^[0-9a-f]{64}$/.test(v.password) ? { password: v.password } : {}),
    lockSwitch: v.lockSwitch === true,
    ...(ribbon ? { ribbon } : {}),
    shortcuts: isObj(v.shortcuts) ? Object.fromEntries(Object.entries(v.shortcuts).filter((e): e is [string, string] => typeof e[1] === 'string')) : {},
    library: { hidden: strings(lib.hidden), ...(Array.isArray(lib.only) ? { only: strings(lib.only) } : {}) },
    dialogs: { params: record(dlg.params), tabs: record(dlg.tabs), pageTabs: strings(dlg.pageTabs) },
    options: { hidden: strings(opt.hidden), ...('values' in opt ? { values: opt.values } : {}) },
    exercises: { hidden: strings(ex.hidden) },
  };
}

export function profileFromFile(bytes: Uint8Array): Profile | undefined {
  try {
    const v = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    return isObj(v) && v.format === PROFILE_FORMAT ? readProfile(v) : undefined;
  } catch {
    return undefined;
  }
}

/** SHA-256 da senha, em hexadecimal. */
export async function hashPassword(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sf-perfil:${text}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
