/**
 * Da página ao circuito (8.2, passos 1 e 3 a 6): os componentes com modelo
 * (também os de dentro de grupos e macros), com os parâmetros em SI; as
 * ligações desenhadas; as terminações dos conectores (silenciador, bujão,
 * 5.6) como componentes; as linhas com modelo físico (5.5, 14.9, 15.10) como
 * componentes entre as duas pontas; e os potenciais de mesma identificação
 * como um nó só (3.5, 16.1), também entre páginas. Ficam fora os elementos
 * gráficos, os símbolos sem classe e os textos. Com várias páginas, os
 * idents recebem o prefixo da página ("2/O5"). As curvas dos diagramas de
 * estados (9.3) viram as grandezas observadas, registradas a cada intervalo
 * de saída; as de componentes fora da simulação ficam de fora. A tensão de
 * cada osciloscópio (9.4) vai para a sonda rápida. Os conectores lógicos de
 * mesmo rótulo e mesmo tipo (3.5, 10.1) vão a um nó livre comum, também
 * entre páginas: bobina e contatos, solenoide e válvula, marca da régua e
 * chaves; o núcleo recusa duas origens no mesmo rótulo. O GRAFCET (12) não
 * entra no núcleo: os elementos dele e as linhas e derivações entre eles
 * ficam de fora (o motor do GRAFCET roda junto do laço da simulação).
 * As classes de documentação (D143) também ficam de fora, menos o que ligam:
 * interrupções de mesmo tipo e identificação são um nó só (6.4; a elétrica é
 * um potencial, o mesmo nó do potencial nomeado de mesmo nome) e os dois
 * lados de um borne (6.6) são o mesmo nó.
 */
import { getClass, INTERRUPTION, isDocClass, modelClassOf, TERMINAL } from '@sf/catalog';
import { type CircuitPage, type ComponentFailure, type ComponentObject, findObject, terminationClass, walkObjects } from '@sf/document';
import type { CircuitDesc, ComponentDesc, ObserveDesc, SimOptions } from '@sf/sim';
import { type Correction, failureValues, type ModelObject, modelValues } from './params.ts';

export interface PageInput {
  page: CircuitPage;
  /** Prefixo dos idents desta página quando há várias; padrão, a posição (1, 2, ...). */
  key?: string;
}

export interface TranslateOptions {
  /** Não corrigir parâmetros fora da faixa (opção de 8.2, passo 6). */
  ignoreRange?: boolean;
  /** Tipo do conector de um componente (o do símbolo), para a classe da terminação e os rótulos. */
  connectorType?: (page: number, component: string, connector: string) => string | undefined;
  /** Ligações que o desenho faz sem linha, além dos rótulos: a régua encaixada no cilindro (10.3). */
  attachments?: (page: number) => readonly (readonly [string, string])[];
  options?: Partial<SimOptions>;
  /** Falhas da configuração ativa de cada página (11.2), pelo ident do componente ou da linha. */
  failures?: (page: number) => readonly ComponentFailure[] | undefined;
  /** Tipo (domínio) de uma linha de ligação: a classe da linha ideal com falha (FAULT_LINE_CLASS). */
  lineType?: (page: number, connect: string) => string | undefined;
  /**
   * Tratar as linhas de ligação como ideais (4.8, 14.9): a linha desenhada
   * com modelo vira ligação direta e as classes de linha com `model-type`
   * ficam no modelo 0, a não ser que tenham falha configurada (11.1).
   */
  idealLines?: (page: number) => boolean;
  /**
   * Configuração de editor (5.7) para o componente que não tem a sua gravada:
   * a mesma que o símbolo desenha (a válvula configurável recém-inserida).
   */
  defaultConfig?: (classId: string) => unknown;
}

/** Classes de linha com o modelo ideal 0 (14.9, 15.10). */
const LINE_MODEL_CLASSES: ReadonlySet<string> = new Set(['Pneu.Supply.LongLine', 'Hyd.Supply.StraightPipe', 'Hyd.Supply.StraightPipeSimple']);

/**
 * Classe de uma linha ideal com falha configurada (11.1): ela vira um
 * componente entre as pontas, quase ideal enquanto intacta.
 */
export const FAULT_LINE_CLASS: Readonly<Record<string, string>> = {
  pneumatic: 'Pneu.Supply.LongLine',
  hydraulic: 'Hyd.Supply.StraightPipe',
  electric: 'ET.Basic.Wire',
};

/** Componente do fio com falha de uma ligação ideal (11.1): id sem pontos, porque o ident da ligação tem os das pontas ("O1.A_O2.A"). */
export const faultWire = (connect: string): string => `~${connect.replace(/\./g, '~')}`;

/** Chave de um objeto com falha em `Translation.faulty` (a página é só dígitos). */
export const faultKey = (page: number, ident: string): string => `${page}:${ident}`;

/** De onde veio cada componente da descrição. */
export interface Origin {
  page: number;
  /** Objeto da página: o componente, a linha ou o componente da terminação. */
  ident: string;
}

export interface Translation {
  desc: CircuitDesc;
  corrections: Correction[];
  /** Parâmetros gravados que não se puderam ler ("O3.p_max"). */
  invalid: string[];
  origin: Map<string, Origin>;
  /** Prefixo dos idents de cada página ("" com uma página só). */
  prefixes: string[];
  /** Objetos com falha (`faultKey`) e o componente do núcleo de cada um (11.3). */
  faulty: Map<string, string>;
}

/** Classes do GRAFCET (12): fora do núcleo. */
export const isGrafcetClass = (classId: string | undefined): boolean => !!classId?.startsWith('Grafcet.');

/** Pontas de ligação do GRAFCET: conectores dos elementos e as derivações ligadas a eles. */
function grafcetEnds(page: CircuitPage): (end: string) => boolean {
  const elements = new Set<string>();
  const junctions = new Set<string>();
  const connects: [string, string][] = [];
  for (const o of walkObjects(page.objects)) {
    if (o.kind === 'component' && isGrafcetClass(o.objectRef)) elements.add(o.ident);
    else if (o.kind === 'junction') junctions.add(o.ident);
    else if (o.kind === 'connect') connects.push([o.con1, o.con2]);
  }
  const owner = (end: string) => end.slice(0, Math.max(0, end.indexOf('.')));
  const marked = new Set<string>();
  const is = (end: string) => elements.has(owner(end)) || marked.has(end);
  for (let changed = elements.size > 0; changed; ) {
    changed = false;
    for (const [a, b] of connects) {
      for (const [x, y] of [[a, b], [b, a]] as const) {
        if (is(x) && !marked.has(y) && junctions.has(owner(y))) {
          marked.add(y);
          changed = true;
        }
      }
    }
  }
  return is;
}

/** Osciloscópio (9.4): a saída dele vai para a sonda rápida. */
export const OSCILLOSCOPE = 'ET.Sensor.Oscilloscope';

/** Classes de potencial ligadas pelo nome do terminal (3.5, 16.1). */
const NAMED_POTENTIALS: Readonly<Record<string, string>> = { 'ET.Source.LineOrPotential': 'terminal_no' };

/** Nó livre de uma interrupção não elétrica (6.4), pelo tipo e pela identificação. */
export const interruptionNode = (kind: string, name: string): string => `interrupcao:${kind}:${name}`;

/** Nome livre do nó de um potencial nomeado. */
export const potentialNode = (name: string): string => `potencial:${name}`;

/** Tipos de conector lógico, ligados por rótulo (19.4). */
export const LABEL_TYPES: ReadonlySet<string> = new Set(['electric-label', 'mechanical-label', 'prop-electric-label', 'rotational-label']);

/** Régua de distância (10.3): os rótulos das marcas S1 a S6 são os parâmetros label1 a label6. */
export const DISTANCE_RULE = 'Mech.FS3.DistanceRule';

/**
 * Codificadores de deslocamento (10.3, D126): o rótulo X (mecânico, como o de uma chave) lê a posição
 * da régua cuja marca tem o mesmo texto. Na simulação, X vai a um nó de posição próprio do rótulo,
 * ligado ao M da régua, e não ao nó das saídas de marca.
 */
export const ENCODERS: ReadonlySet<string> = new Set(['ET.Sensor.PositionSensor', 'ET.Sensor.PositionTransmitter']);

/** Nó de posição de um rótulo lido por codificador. */
export const positionNode = (text: string): string => `posição:${normalizeLabel(text)}`;

/** Rótulo comparado sem espaços nas pontas e sem diferenciar maiúsculas. */
export const normalizeLabel = (text: string): string => text.trim().toLowerCase();

/** Nó livre de um rótulo: conectores do mesmo tipo e mesmo rótulo se ligam por ele. */
export const labelNode = (type: string, text: string): string => `rótulo:${type}:${normalizeLabel(text)}`;

/** Rótulos dos conectores lógicos de um componente: conector do modelo e texto. */
export function componentLabels(o: ComponentObject): { connector: string; text: string }[] {
  if (o.objectRef === DISTANCE_RULE) {
    return [1, 2, 3, 4, 5, 6].map((k) => ({ connector: `S${k}`, text: textParam(o, `label${k}`)?.trim() ?? '' })).filter((l) => l.text);
  }
  return o.connectors.filter((b) => b.label?.trim()).map((b) => ({ connector: b.ident, text: (b.label as string).trim() }));
}

/** Tipo provável de um conector sem o símbolo: pelo grupo da classe. */
function guessType(o: ComponentObject): string | undefined {
  if (o.objectRef?.startsWith('Hyd.')) return 'hydraulic';
  if (o.objectRef?.startsWith('Pneu.')) return 'pneumatic';
  return undefined;
}

function textParam(o: ComponentObject, ident: string): string | undefined {
  return o.parameters.find((p) => p.ident === ident)?.value ?? getClass(o.objectRef ?? '')?.parameters.find((p) => p.ident === ident)?.default;
}

/** Ligações que um objeto de documentação faz na simulação (D143). */
function documentationLinks(o: ComponentObject, id: (ident: string) => string): [string, string][] {
  if (o.objectRef === TERMINAL) return [[id(`${o.ident}.1`), id(`${o.ident}.2`)]];
  if (o.objectRef !== INTERRUPTION) return [];
  const name = o.dki?.designation?.value?.trim();
  const kind = textParam(o, 'kind') ?? 'electric';
  // O GRAFCET não entra no núcleo; o motor dele junta as interrupções GRAFCET.
  if (!name || kind === 'grafcet') return [];
  return [[id(`${o.ident}.A`), kind === 'electric' ? potentialNode(name) : interruptionNode(kind, name)]];
}

export function translate(inputs: readonly PageInput[], opts: TranslateOptions = {}): Translation {
  const components: ComponentDesc[] = [];
  const connections: [string, string][] = [];
  const observe: ObserveDesc[] = [];
  const observed = new Set<string>();
  const probe: ObserveDesc[] = [];
  const corrections: Correction[] = [];
  const invalid: string[] = [];
  const origin = new Map<string, Origin>();
  const faulty = new Map<string, string>();
  const multi = inputs.length > 1;
  const prefixes = inputs.map(({ key }, index) => (multi ? `${key ?? index + 1}/` : ''));
  // Marcas de régua e rótulos lidos por codificadores: ligados depois de ver todas as páginas.
  const marks: { rule: string; text: string }[] = [];
  const encoded = new Set<string>();

  inputs.forEach(({ page }, index) => {
    const prefix = prefixes[index] as string;
    const id = (ident: string) => prefix + ident;
    const traces: { object: string; output: string }[] = [];
    const failed = new Map((opts.failures?.(index) ?? []).map((f) => [f.ident, f]));
    const grafcet = grafcetEnds(page);
    const ideal = opts.idealLines?.(index) === true;
    const add = (ident: string, o: ModelObject, from = ident, fault = failed.get(from)) => {
      const v = modelValues(ident, o, opts.ignoreRange);
      if (ideal && !fault && LINE_MODEL_CLASSES.has(o.objectRef as string)) v.params['model-type'] = 0;
      // Nome próprio de classe mascarada: o núcleo a registra pelo id do catálogo (D129).
      const model = modelClassOf(o.objectRef as string);
      if (model.variant > 0 && v.options.variant === undefined) v.options.variant = String(model.variant);
      const c: ComponentDesc = { id: id(ident), class: model.classId };
      if (fault) {
        const f = failureValues(from, o.objectRef, fault);
        Object.assign(v.params, f.params);
        invalid.push(...f.invalid);
        if (Object.keys(f.params).length) faulty.set(faultKey(index, fault.ident), c.id);
      }
      if (Object.keys(v.params).length) c.params = v.params;
      if (Object.keys(v.options).length) c.options = v.options;
      const config = v.config ?? opts.defaultConfig?.(o.objectRef as string);
      if (config !== undefined) c.config = config;
      components.push(c);
      corrections.push(...v.corrections);
      invalid.push(...v.invalid);
      origin.set(c.id, { page: index, ident: from });
    };

    for (const o of walkObjects(page.objects)) {
      if (o.kind === 'component') {
        if (!o.objectRef || o.graphic || isGrafcetClass(o.objectRef)) continue;
        if (isDocClass(o.objectRef)) {
          connections.push(...documentationLinks(o, id));
          continue;
        }
        add(o.ident, o);
        if (o.objectRef === OSCILLOSCOPE) probe.push({ component: id(o.ident), output: 'v' });
        for (const b of o.connectors) {
          if (!b.termination) continue;
          const cls = terminationClass(opts.connectorType?.(index, o.ident, b.ident) ?? guessType(o), b.termination);
          if (!cls) continue;
          const t = id(`${o.ident}~${b.ident}`);
          components.push({ id: t, class: cls });
          connections.push([id(`${o.ident}.${b.ident}`), `${t}.A`]);
          origin.set(t, { page: index, ident: o.ident });
        }
        const named = NAMED_POTENTIALS[o.objectRef];
        const name = named ? textParam(o, named)?.trim() : undefined;
        if (name) connections.push([id(`${o.ident}.A`), potentialNode(name)]);
        for (const l of componentLabels(o)) {
          if (o.objectRef === DISTANCE_RULE) marks.push({ rule: id(o.ident), text: normalizeLabel(l.text) });
          if (ENCODERS.has(o.objectRef) && l.connector === 'X') {
            encoded.add(normalizeLabel(l.text));
            connections.push([id(`${o.ident}.X`), positionNode(l.text)]);
            continue;
          }
          // Sem o símbolo, todos os rótulos valem como de um tipo só.
          const type = opts.connectorType ? opts.connectorType(index, o.ident, l.connector) : 'label';
          if (type === 'label' || (type && LABEL_TYPES.has(type))) connections.push([id(`${o.ident}.${l.connector}`), labelNode(type, l.text)]);
        }
      } else if (o.kind === 'connect') {
        if (grafcet(o.con1) || grafcet(o.con2)) continue;
        const line = o.lineRef ? findObject(page.objects, o.lineRef) : undefined;
        const fault = (o.ident ? failed.get(o.ident) : undefined) ?? (line?.kind === 'line' ? failed.get(line.ident) : undefined);
        // Linha ideal com falha: a classe do domínio entre as pontas (11.1).
        const faultClass = fault && o.ident && !(line?.kind === 'line' && line.objectRef) ? FAULT_LINE_CLASS[opts.lineType?.(index, o.ident) ?? ''] : undefined;
        if (line?.kind === 'line' && line.objectRef && !(ideal && !fault)) {
          add(line.ident, line, o.ident ?? line.ident, fault);
          connections.push([id(o.con1), `${id(line.ident)}.A`], [`${id(line.ident)}.B`, id(o.con2)]);
        } else if (faultClass && o.ident) {
          const wire = faultWire(o.ident);
          add(wire, { objectRef: faultClass, parameters: [], consts: [] }, o.ident, fault);
          connections.push([id(o.con1), `${id(wire)}.A`], [`${id(wire)}.B`, id(o.con2)]);
        } else connections.push([id(o.con1), id(o.con2)]);
      } else if (o.kind === 'diagram') traces.push(...o.traces);
    }
    for (const [a, b] of opts.attachments?.(index) ?? []) connections.push([id(a), id(b)]);
    for (const t of traces) {
      const component = id(t.object);
      const key = `${component}.${t.output}`;
      if (origin.get(component)?.ident !== t.object || observed.has(key)) continue;
      observed.add(key);
      observe.push({ component, output: t.output });
    }
  });

  for (const m of marks) if (encoded.has(m.text)) connections.push([`${m.rule}.M`, positionNode(m.text)]);

  const desc: CircuitDesc = { components, connections, ...(observe.length ? { observe } : {}), ...(probe.length ? { probe } : {}), ...(opts.options ? { options: opts.options } : {}) };
  return { desc, corrections, invalid, origin, prefixes, faulty };
}
