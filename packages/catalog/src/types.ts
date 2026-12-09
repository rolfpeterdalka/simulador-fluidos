/**
 * Esquema de catalog/classes.json.
 *
 * O arquivo é gerado por tools/extract-catalog a partir do Anexo A e nunca é
 * editado à mão. Para mudar um padrão ou uma faixa, corrija o Anexo A (ou a
 * regra do extrator) e gere de novo com `npm run catalog`.
 */

/** Domínios físicos normalizados. */
export type Domain =
  | 'pneumatic'
  | 'hydraulic'
  | 'electric'
  | 'digital'
  | 'mechanical'
  | 'grafcet'
  | 'other';

export interface CatalogFile {
  format: 1;
  /** Nome do arquivo de origem e versão declarada nele. */
  source: string;
  sourceVersion: string;
  enumerations: EnumerationInfo[];
  classes: ClassInfo[];
}

export interface EnumerationInfo {
  name: string;
  members: EnumMember[];
  /** Texto original, para enumerações descritivas (ex.: FluidicMuscleType). */
  raw: string;
}

export interface EnumMember {
  name: string;
  value: string;
  /** Rótulo mostrado (enumerações próprias); sem ele, o nome legível. */
  label?: string;
}

export interface ClassInfo {
  /** Identificador gravado em `object-ref` (19.3), ex.: `Pneu.Supply.AirSupply`. */
  id: string;
  /** Grupo do Anexo A: ET, Hyd, Pneu, Digital, Automotive, Mech, Grafcet, Animations. */
  group: string;
  /** Nome exibido (indicativo, pode ser reescrito). */
  title: string;
  englishName?: string;
  domains: Domain[];
  domainsRaw: string[];
  /** Perfis em que a classe aparece (ex.: "mecatrônica básica"). */
  profiles: string[];
  symbols: SymbolRef[];
  connectors: ConnectorInfo[];
  parameters: ParameterInfo[];
  outputs: OutputInfo[];
  failureModes: FailureModeInfo[];
  failureParameters: FailureParameterInfo[];
  sounds: SoundInfo[];
  /** Linhas da entrada que o extrator não reconheceu (devem ficar vazias). */
  notes: string[];
  /** 0 = primeira entrada com este id; 1, 2... = variantes (outros símbolos ou padrões). */
  variant: number;
  /**
   * O id contém "…" no lugar de um código de produto (regra 4 de 0.2). Ao ler
   * arquivos, a classe é reconhecida pelas partes visíveis do id.
   */
  maskedId?: boolean;
}

export interface SymbolRef {
  name: string;
  folder: string;
}

export interface ConnectorInfo {
  /** Nome do conector no modelo (19.3 `connector ident`). */
  ident: string;
  /** Número do conector no símbolo (`con-ref`). */
  label: string;
}

export interface ParameterInfo {
  ident: string;
  label: string;
  /** Real, Integer, Boolean, String ou o nome de uma enumeração. */
  type: string;
  /** Unidade de tela (padrão de exibição). */
  unit?: string;
  /** Unidade do modelo (a gravada nos arquivos, 4.9). */
  modelUnit?: string;
  /** Valores na unidade de tela, como no Anexo A. */
  default: string;
  min?: string;
  max?: string;
  simParam: boolean;
  slider: boolean;
  externalInput: boolean;
  advanced: boolean;
  editOnly: boolean;
  /** Nome da variável no modelo, quando o Anexo A informa. */
  varName?: string;
  otherNotes: string[];
  /** Valores convertidos para SI, quando a unidade é conhecida. */
  si?: SiValues;
}

export interface SiValues {
  quantity: string;
  default?: number;
  min?: number;
  max?: number;
}

export interface OutputInfo {
  ident: string;
  label: string;
  unit?: string;
  /** Posição na lista de grandezas do diagrama de estados (9.3). */
  diagram?: number;
}

export interface FailureModeInfo {
  index: number;
  label: string;
}

export interface FailureParameterInfo {
  ident: string;
  label: string;
  unit?: string;
  default: string;
  min?: string;
  max?: string;
  /** Valores em SI, quando há unidade conhecida. */
  si?: SiValues;
}

export interface SoundInfo {
  /** Variável cuja mudança dispara o som, ou "animation" quando vem das regras de animação. */
  trigger: string;
  /** Nomes de arquivo da fonte: indicam só a categoria do som (8.7). */
  files: string[];
}
