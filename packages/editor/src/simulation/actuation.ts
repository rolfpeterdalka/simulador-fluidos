/**
 * O que um clique faz num componente durante a simulação (8.5). Modelo
 * proposto, pela classe:
 * - válvula configurável com acionamento manual (5.7): `handL` ou `handR`,
 *   pelo lado do símbolo clicado (ou o único lado com acionamento manual);
 *   "push" é pulsante, "detent" tem trava;
 * - classe com o booleano `actuated` (botões, chaves, contatos, bobinas):
 *   pulsante, ou com trava nas de detente e nos botões de emergência;
 * - seletor (`pos` inteiro): avança para a próxima posição;
 * - disjuntores e diferenciais: o clique pulsa a alavanca (`lever`, só no
 *   modelo), que abre o fechado e religa o aberto; a chave em série tem
 *   quatro posições (`pos`, só no modelo); a tomada alterna `pluggedIn` (D120);
 * - cronômetro: botão de iniciar e parar à esquerda, de zerar à direita;
 *   sensor de batida: pulsa `knocked`; bancada de teste: alterna `isOn`;
 *   E/S universal de entrada: alterna `mode`; softstarter: `actuated` com trava (D121);
 *   chave hexadecimal: avança `byte` de 0 a F (D122);
 * - automotivos (D135): seletores pela faixa de `pos` do Anexo A (o
 *   limpador nomeia 0, J, 1 e 2; a chave configurável tem `n_out`
 *   posições); o carro abre a janela com motor, modo de direção e pedais;
 * - esteiras: `mouseDown` pulsante põe ou tira a peça (D136);
 * - classe com parâmetros de controle deslizante do Anexo A (todos reais,
 *   com faixa): a janela de ajuste com eles.
 */
import { getClass } from '@sf/catalog';
import type { ComponentObject } from '@sf/document';
import { editorConfigOf } from '../editor-config.ts';
import { apply, contains, invert, type Point } from '../geometry.ts';
import { isConfigurableValve, readValve } from '../properties/valve.ts';
import type { ComponentItem, Scene, SceneItem } from '../scene.ts';

export type Actuation =
  /** Acionado enquanto o botão do mouse estiver pressionado (Shift fixa; Ctrl segura até soltar a tecla). */
  | { kind: 'momentary'; param: string }
  /** Alterna a cada clique. */
  | { kind: 'latching'; param: string }
  /** Avança para a próxima posição, de `first` (padrão 1) a `first + positions − 1`; `labels` nomeia as posições no menu. */
  | { kind: 'selector'; param: string; positions: number; first?: number; labels?: string[] }
  /** Janela de ajuste com controles deslizantes. */
  | { kind: 'sliders'; params: string[] }
  /** Painel do osciloscópio (9.4). */
  | { kind: 'scope' };

/** Osciloscópio: o clique na simulação abre o painel (9.4). */
export const OSCILLOSCOPE_CLASS = 'ET.Sensor.Oscilloscope';

/** Com trava: detente (não "NoDetent"), emergência e chave intermediária de instalação. */
const LATCHING = /(?<!No)Detent|MushroomHead|CrossoverSwitch|SoftstarterSupply/;

/** Disjuntores e diferenciais com alavanca (parâmetro `lever` só no modelo, D120). */
const LEVER = /^ET.Switch.(CircuitBreakerSimple|CircuitBreakerSimpleThreePhase|NeutralConductorIsolator|MotorCircuitBreaker|MotorCircuitBreaker02|RCD_2Lines|RCD_4Lines)$/;
/** Cronômetro: a metade esquerda inicia e para, a direita zera. */
const STOPWATCH = 'ET.Sensor.Stopwatch';
const KNOCK_SENSOR = 'ET.Sensor.KnockSensor';
const TEST_BENCH = 'ET.Actuator.EngineTestBench';
/** E/S universal de entrada: o clique alterna `mode` (0 ou 1). */
const UNIVERSAL_INPUT = 'ET.IO.MultiIO_In';
/** Chave hexadecimal: o clique avança o valor de 0 a F (D122). */
const HEX_SWITCH = 'Digital.Electric_IO.HEX_switch';
/** Chave em série: quatro posições (`pos` só no modelo, D120). */
const SERIES_SWITCH = 'ET.Switch.SeriesSwitch';
/** 3/2 desviadora e válvula de partida: o clique alterna a posição `posNo` (1 ou 2, D123, D124). */
const DIVERTER = /^Pneu.(DirectionalValveNC.ThreeTwo0[12]|Supply.StartupValve)$/;
/** Ventosas: o clique apoia ou levanta (`attached` só no modelo, 14.12, D57). */
const SUCTION_CUP = /^Pneu.Vacuum.VacuumSuctionCup(FS4)?$/;
/** Disco do terminal de válvulas: `posNoWanted` = 1 pede o acionamento (D123). */
const TERMINAL_DISK = /^Pneu.….…_[JM]$/;
/** Módulos passo a passo: `posNoWanted` 1 liga e 2 repõe a memória à mão (D128). */
const STEP_MODULE = /^Pneu.ValveGroup.…[AB]_(01|FS4)$/;
/** Sensor de baixa pressão: o clique põe ou tira o objeto diante do jato (`object` só no modelo, D127). */
const RING_SENSOR = 'Pneu.Sensor.RingSensor';
/** Alavancas da hidráulica móbil: posições de −100 a 100 % por controle deslizante (D132). */
const MOBILE_LEVERS: Record<string, string[]> = {
  'Hyd.Proportional.DirectionalValve63WithHandLever': ['xStep'],
  'Hyd.Proportional.MobileValveBlockLS': ['xStepLeft', 'xStepRight'],
  'Hyd.PressureValve.PilotValvesJoystick': ['adjustmentLeft', 'adjustmentRight'],
  'Hyd.Supply.SteeringUnit_1': ['xStep'],
  'Hyd.Supply.SteeringUnit_2': ['xStep'],
};

/** Carro: motor (0 ou 1), modo de direção (−1, 0, 1) e pedais (D135). */
const CAR = 'Automotive.Animations.Car';
const CAR_CONTROLS = ['startEngine', 'driveMode', 'acceleratorPedal', 'brakePedal'];
const WIPER_SWITCH = 'Automotive.Switch.WiperSwitch';
const CONFIGURABLE_SWITCH = 'Automotive.Switch.SwitchConfigurable';
/** Esteiras: o clique põe ou tira a peça (D136). */
const CONVEYOR = /^Animations\.ConveyorModule\d?$/;

/** Acumulador com bloco de segurança: `x` escolhe descarga para T, P aberto ou tudo fechado (D134). */
const SHUTOFF_BLOCK = /^Hyd\.Supply\.AccumulatorWithShutoffBlock/;

export type Side = 'left' | 'right';

/** Acionamento do componente; `side` é o lado do símbolo clicado. */
export function actuationOf(o: ComponentObject, side?: Side): Actuation | undefined {
  const cls = o.objectRef ? getClass(o.objectRef) : undefined;
  if (!cls) return undefined;
  if (cls.id === OSCILLOSCOPE_CLASS) return { kind: 'scope' };
  if (isConfigurableValve(cls.id)) {
    const cfg = readValve(cls.id, editorConfigOf(o));
    const manual = { left: cfg.left?.manual, right: cfg.right?.manual };
    if (manual.left || manual.right) {
      const pick: Side = side && manual[side] ? side : manual.left ? 'left' : 'right';
      return { kind: manual[pick] === 'detent' ? 'latching' : 'momentary', param: pick === 'left' ? 'handL' : 'handR' };
    }
  }
  const params = cls.parameters;
  if (cls.id === CAR) return { kind: 'sliders', params: CAR_CONTROLS };
  if (CONVEYOR.test(cls.id)) return { kind: 'momentary', param: 'mouseDown' };
  if (cls.id === WIPER_SWITCH) return { kind: 'selector', param: 'pos', positions: 4, first: 1, labels: ['0', 'J', '1', '2'] };
  if (cls.id === CONFIGURABLE_SWITCH) return configurableSwitch(o);
  const levers = MOBILE_LEVERS[cls.id];
  if (levers) return { kind: 'sliders', params: levers };
  if (LEVER.test(cls.id)) return { kind: 'momentary', param: 'lever' };
  if (cls.id === STOPWATCH) return { kind: 'momentary', param: side === 'right' ? 'resetWatchMan' : 'startOrStopWatchMan' };
  if (cls.id === KNOCK_SENSOR) return { kind: 'momentary', param: 'knocked' };
  if (cls.id === TEST_BENCH) return { kind: 'latching', param: 'isOn' };
  if (cls.id === UNIVERSAL_INPUT) return { kind: 'latching', param: 'mode' };
  if (cls.id === SERIES_SWITCH) return { kind: 'selector', param: 'pos', positions: 4 };
  if (SUCTION_CUP.test(cls.id)) return { kind: 'latching', param: 'attached' };
  if (SHUTOFF_BLOCK.test(cls.id)) return { kind: 'selector', param: 'x', positions: 3, labels: ['Descarga', 'Aberto', 'Fechado'] };
  if (DIVERTER.test(cls.id)) return { kind: 'selector', param: 'posNo', positions: 2 };
  if (STEP_MODULE.test(cls.id)) return { kind: 'selector', param: 'posNoWanted', positions: 3, first: 0, labels: ['Sem pedido', 'Ligar', 'Repor'] };
  if (cls.id === RING_SENSOR) return { kind: 'latching', param: 'object' };
  if (TERMINAL_DISK.test(cls.id)) return { kind: 'selector', param: 'posNoWanted', positions: 2, first: 0, labels: ['Sem pedido', 'Acionar'] };
  if (cls.id === HEX_SWITCH) return { kind: 'selector', param: 'byte', positions: 16, first: 0, labels: [...'0123456789ABCDEF'] };
  if (params.some((p) => p.ident === 'pluggedIn' && p.type === 'Boolean')) return { kind: 'latching', param: 'pluggedIn' };
  if (params.some((p) => p.ident === 'actuated' && p.type === 'Boolean')) return { kind: LATCHING.test(cls.id) ? 'latching' : 'momentary', param: 'actuated' };
  const pos = params.find((p) => p.ident === 'pos' && p.type === 'Integer');
  if (pos) {
    // Faixa do Anexo A; sem ela, o número de camadas de posição.
    const [lo, hi] = [Number(pos.min), Number(pos.max)];
    if (pos.min !== undefined && pos.max !== undefined && hi > lo) return { kind: 'selector', param: 'pos', positions: hi - lo + 1, ...(lo !== 1 ? { first: lo } : {}) };
    return { kind: 'selector', param: 'pos', positions: Math.max(2, params.filter((p) => /^pos\d+-layer$/.test(p.ident)).length) };
  }
  const sliders = params.filter((p) => p.slider && p.type === 'Real').map((p) => p.ident);
  return sliders.length ? { kind: 'sliders', params: sliders } : undefined;
}

/** Chave configurável: `n_out` posições, numeradas de 0 com `switch_position_numbering_starts_with_zero`. */
function configurableSwitch(o: ComponentObject): Actuation {
  const value = (ident: string) => o.parameters.find((p) => p.ident === ident)?.value.trim();
  const n = Math.min(6, Math.max(1, Math.round(Number(value('n_out') ?? 2) || 2)));
  const zero = value('switch_position_numbering_starts_with_zero') === 'true';
  return { kind: 'selector', param: 'pos', positions: n, first: 1, labels: Array.from({ length: n }, (_, k) => String(zero ? k : k + 1)) };
}

/** Componente de cima sob o ponto da página, também dentro de grupos; sem elementos gráficos. */
export function simulatedAt(scene: Scene, p: Point, margin = 0): ComponentItem | undefined {
  const find = (items: readonly SceneItem[]): ComponentItem | undefined => {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i] as SceneItem;
      if (it.kind === 'group') {
        const inner = find(it.children);
        if (inner) return inner;
      } else if (it.kind === 'component' && !it.graphic && it.object.objectRef && contains(it.bounds, p, margin)) return it;
    }
    return undefined;
  };
  return find(scene.items);
}

/** Lado do símbolo (antes de girar e espelhar) em que está o ponto da página. */
export function sideAt(item: ComponentItem, p: Point): Side {
  return apply(invert(item.matrix), p).x < item.symbol.width / 2 ? 'left' : 'right';
}
