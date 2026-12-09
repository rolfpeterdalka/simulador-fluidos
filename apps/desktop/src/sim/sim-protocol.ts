/** Mensagens entre a interface e o Web Worker de uma simulação (8.1, 8.4). */
import type { Chart, GrafcetFrame } from '@sf/grafcet';
import type { AssemblyReport, CircuitDesc } from '@sf/sim';

/** Onde fica no núcleo uma variável externa do GRAFCET (12.3). */
export type GrafcetBinding = { kind: 'output'; component: string; output: string } | { kind: 'param'; component: string; param: string; initial: number };

/** GRAFCET simulado junto do circuito (12.1, 12.6). */
export interface GrafcetSpec {
  /** Página da simulação (índice), para os avisos e o estado visto por ela. */
  page: number;
  chart: Chart;
  /** Modo controle: as ações escrevem no circuito; senão, observação. */
  control: boolean;
  /** Por variável externa (índice em `chart.externals`). */
  bindings: GrafcetBinding[];
  /** Pausar quando uma ação de monitoramento falhar (12.8). */
  pauseOnFailure: boolean;
  /** Ações (ident) que pausam pela opção delas mesmas. */
  pauseOn: string[];
}

/** Como a simulação começa depois de construída (8.1): Iniciar, Pausar ou Passo único. */
export type StartMode = 'run' | 'pause' | 'step';

export type ToSimWorker =
  /** `grafcet`: um por página com GRAFCET (12.1); `sync`: sincronizar com a tela (8.3, 4.8). */
  | { type: 'create'; wasmUrl: string; desc: CircuitDesc; start: StartMode; slowMotion: number; sync: boolean; grafcet?: GrafcetSpec[] }
  /** Iniciar ou retomar em tempo real. */
  | { type: 'run' }
  | { type: 'pause' }
  /** Um passo curto e pausa. */
  | { type: 'step' }
  /** Em tempo real até a próxima mudança de estado, e pausa. */
  | { type: 'untilChange' }
  /** Avançar (Modelo proposto): sem esperar o relógio, até pausar ou mudar de estado. */
  | { type: 'forward' }
  /** Redefinir: estado inicial e continua executando. */
  | { type: 'reset' }
  /** Retroceder (Modelo proposto): estado inicial e pausa. */
  | { type: 'rewind' }
  /** Fator de câmera lenta f (8.3): um segundo simulado leva f segundos. */
  | { type: 'slowMotion'; factor: number }
  /** Parâmetro em SI; vale no próximo evento (8.4). */
  | { type: 'param'; component: string; param: string; value: number }
  /** Sonda rápida dos osciloscópios (9.4): intervalo em s, ou null para desligar. */
  | { type: 'probe'; interval: number | null }
  | { type: 'stop' };

/** Linhas novas do registro: `count` linhas de `width` valores (tempo e saídas observadas). */
export interface SampleBlock {
  data: Float64Array;
  count: number;
  width: number;
  restart?: boolean;
}

/** Etapas da construção do modelo (8.1, indicação de progresso). */
export type BuildStage = 'loading' | 'assembling' | 'initial';

export type FromSimWorker =
  /** Etapa da construção em curso. */
  | { type: 'progress'; stage: BuildStage }
  | { type: 'created'; report: AssemblyReport }
  /** A construção falhou (8.2): a simulação não começa. */
  | { type: 'failed'; message: string }
  /**
   * Quadro do instante atual (`Simulation.frame`), o ritmo (porcentagem do
   * tempo real, 8.3), as amostras novas das saídas observadas (9.3) e as
   * da sonda rápida (9.4); `restart`: a simulação voltou ao início e o
   * registro recomeça.
   */
  | { type: 'frame'; frame: Float64Array; running: boolean; realtime?: number; samples?: SampleBlock; probe?: SampleBlock; grafcet?: GrafcetFrame[] }
  /** Ações do GRAFCET da página que falharam no monitoramento (12.8), pelo ident do elemento. */
  | { type: 'grafcetFailed'; page: number; actions: string[] }
  /** Avisos do núcleo durante a simulação (8.8). */
  | { type: 'warnings'; list: string[] }
  /** Falha numérica: a simulação pausou (8.8). */
  | { type: 'error'; message: string };
