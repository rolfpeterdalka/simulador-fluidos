/**
 * Tipos trocados com o núcleo. Espelham core/assembly/src/description.rs e
 * build.rs (JSON em camelCase). Valores sempre em SI.
 */

/** Circuito pronto para simular: páginas reunidas, rótulos resolvidos, parâmetros em SI (8.2). */
export interface CircuitDesc {
  components: ComponentDesc[];
  /** Pares de pontas ligadas: "componente.conector" ou um nome livre (derivação, potencial). */
  connections?: [string, string][];
  observe?: ObserveDesc[];
  /** Saídas da sonda rápida dos osciloscópios (9.4), gravadas só com ela ligada. */
  probe?: ObserveDesc[];
  options?: Partial<SimOptions>;
}

export interface ComponentDesc {
  id: string;
  /** Classe do catálogo. */
  class: string;
  /** Parâmetros pelo ident do Anexo A, em SI. */
  params?: Record<string, number>;
  /** Escolhas que mudam a estrutura do modelo. */
  options?: Record<string, string>;
  /** Configuração dos editores (5.7), no formato de cada classe (válvulas: D47). */
  config?: unknown;
}

/** Domínio de um conector de fluxo do modelo. */
export type PortDomain = 'pneumatic' | 'hydraulic' | 'electric' | 'mechanical' | 'rotational' | 'thermal' | 'position' | 'signal';

/** Descrição estática de um componente configurado (`Core.describe`). */
export interface ComponentSpec {
  /** Conectores com fluxo (nó físico). */
  ports: { name: string; domain: PortDomain }[];
  /** Conectores de sinal: entradas e saídas digitais e ligações por rótulo. */
  signals: { name: string; dir: 'in' | 'out' }[];
  /** Parâmetros declarados pelo modelo, com o padrão em SI. */
  params: { name: string; default: number }[];
  outputs: string[];
}

export interface ObserveDesc {
  component: string;
  output: string;
}

export interface SimOptions {
  /** Intervalo de saída em s (0,1 ms a 100 ms). */
  outputInterval: number;
  autoStep: boolean;
  /** Tolerância relativa 1e-8 (modo de verificação dos testes, 18.4). */
  verification: boolean;
  singleStep: number;
  atmosphericPressure: number;
  ambientTemperature: number;
  bulkModulus: number;
  /** Semente inteira dos sorteios da partida (T_var, 17.1); sem ela, `Core.create` sorteia uma. */
  seed: number;
}

export interface ComponentInfo {
  id: string;
  class: string;
  /** Índice global do primeiro parâmetro. */
  paramBase: number;
  params: string[];
  outputs: string[];
  /** Conectores com fluxo e de sinal, na ordem do quadro (`Simulation.frame`). */
  ports: string[];
  signals: string[];
}

export interface AssemblyReport {
  warnings: string[];
  components: ComponentInfo[];
  /** "t" e "componente.saída", na ordem das colunas das amostras. */
  columns: string[];
  /** Colunas da sonda rápida (9.4): "t" e "componente.saída". */
  probeColumns: string[];
  /** Conectores livres (3.4). */
  openPorts: string[];
  nodes: number;
  variables: number;
}

export type StopReason = 'reached' | 'stateChanged';

/** Bloco de amostras: `count` linhas de `width` valores (tempo e saídas). */
export interface Samples {
  /** Índice absoluto da primeira linha. */
  first: number;
  width: number;
  count: number;
  data: Float64Array;
}
