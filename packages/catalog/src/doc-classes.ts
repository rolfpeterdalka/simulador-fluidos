/**
 * Classes próprias de documentação técnica (6.4 a 6.9, D143): não estão no
 * Anexo A nem no núcleo. Servem ao CAD elétrico (interrupções e potenciais,
 * bornes, cabos) e ficam fora da simulação, salvo o que a tradução junta
 * (interrupções de mesmo tipo e identificação, os dois lados do borne).
 */
import type { ClassInfo, EnumerationInfo, ParameterInfo } from './types.ts';

/** Grupo das classes de documentação. */
export const DOC_GROUP = 'Cad';

export const INTERRUPTION = 'Cad.Interruption';
export const TERMINAL = 'Cad.Terminal';
export const CABLE = 'Cad.Cable';

const param = (ident: string, label: string, type: string, def: string, extra: Partial<ParameterInfo> = {}): ParameterInfo => ({
  ident,
  label,
  type,
  default: def,
  simParam: false,
  slider: false,
  externalInput: false,
  advanced: false,
  editOnly: false,
  otherNotes: [],
  ...extra,
});

const cls = (id: string, title: string, connectors: string[], parameters: ParameterInfo[]): ClassInfo => ({
  id,
  group: DOC_GROUP,
  title,
  domains: ['other'],
  domainsRaw: [],
  profiles: [],
  symbols: [],
  connectors: connectors.map((ident, i) => ({ ident, label: String(i + 1) })),
  parameters,
  outputs: [],
  failureModes: [],
  failureParameters: [],
  sounds: [],
  notes: [],
  variant: 0,
});

const enumeration = (name: string, members: [string, string][]): EnumerationInfo => {
  const list = members.map(([id, label], i) => ({ name: id, value: String(i), label }));
  return { name, members: list, raw: list.map((m) => `${m.name} = ${m.value}`).join('; ') };
};

/** Valores gravados pelo nome; o rótulo é o mostrado nos diálogos. */
export const DOC_ENUMERATIONS: readonly EnumerationInfo[] = [
  enumeration('CadInterruptionKind', [
    ['pneumatic', 'Pneumático'],
    ['hydraulic', 'Hidráulico'],
    ['electric', 'Elétrico (potencial)'],
    ['digital', 'Digital'],
    ['grafcet', 'GRAFCET'],
  ]),
  enumeration('CadInterruptionLook', [
    ['arrow', 'Seta'],
    ['circle', 'Círculo'],
    ['bar', 'Traço'],
  ]),
  enumeration('CadTerminalDirection', [
    ['none', 'Sem direção'],
    ['in', 'Interna (para o armário)'],
    ['out', 'Externa (para o campo)'],
  ]),
];


export const DOC_CLASSES: readonly ClassInfo[] = [
  cls('Cad.Interruption', 'Interrupção ou potencial', ['A'], [
    param('kind', 'Tipo', 'CadInterruptionKind', 'electric'),
    param('look', 'Representação', 'CadInterruptionLook', 'arrow'),
    param('showPair', 'Mostrar posição do par', 'Boolean', 'true'),
  ]),
  cls('Cad.Terminal', 'Borne', ['1', '2'], [
    param('strip', 'Régua de bornes', 'String', 'X1'),
    param('position', 'Posição na régua', 'Integer', '1', { min: '1', max: '9999' }),
    param('level', 'Nível', 'Integer', '1', { min: '1', max: '9' }),
    param('showLevel', 'Exibir nível', 'Boolean', 'false'),
    param('direction', 'Direção', 'CadTerminalDirection', 'none'),
    param('showDirection', 'Mostrar direção', 'Boolean', 'false'),
    // Alvos escolhidos quando a fiação não é inequívoca ("ident.conector" da página).
    param('external', 'Alvo externo', 'String', '', { advanced: true }),
    param('internal', 'Alvo interno', 'String', '', { advanced: true }),
  ]),
  cls('Cad.Cable', 'Cabo', [], [
    param('dx', 'Comprimento horizontal', 'Real', '40', { editOnly: true }),
    param('dy', 'Comprimento vertical', 'Real', '0', { editOnly: true }),
    param('harness', 'Chicote (só gráfico)', 'Boolean', 'false'),
    param('cable', 'Cabo do projeto', 'String', '', { advanced: true }),
    param('wires', 'Atribuição dos fios', 'String', '', { editOnly: true }),
  ]),
];

/** Classe de documentação (fora do núcleo). */
export const isDocClass = (id: string | undefined): boolean => !!id && id.startsWith(`${DOC_GROUP}.`);
