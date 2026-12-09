/**
 * Variáveis de componente nas expressões do GRAFCET (12.3): `identificação.
 * variável`, com a identificação dada pelo usuário (sem "?"). A variável é
 * uma saída do modelo (só leitura: posição, velocidade, pressão...) ou um
 * parâmetro (lido pelo valor atual; escrito no modo controle só se for
 * ajustável em simulação: controle deslizante, parâmetro de simulação sem
 * "só edição" ou entrada externa, 8.5). Apelidos: a identificação sozinha,
 * ou `.state`, é o acionamento dos componentes que se acionam com o mouse
 * (botões e chaves, válvulas com acionamento manual, seletores, 8.5); `pos`
 * da válvula direcional é a posição contada a partir de 1 (saída `posNo`).
 * A unidade entre colchetes converte o valor SI (12.3). O parâmetro também
 * responde pelo nome da variável no modelo (19.5).
 */
import { fluidContextOf, getClass } from '@sf/catalog';
import { modelValues } from '@sf/circuit';
import type { External, Resolver } from '@sf/grafcet';
import { fromSI } from '@sf/units';
import { userDesignation } from '../check/names.ts';
import { isConfigurableValve } from '../properties/valve.ts';
import type { ComponentItem, Scene } from '../scene.ts';
import { actuationOf } from '../simulation/actuation.ts';
import { GRAFCET_PREFIX } from './chart.ts';

/** Onde fica uma variável externa no núcleo. */
export type ExternalBinding =
  | { kind: 'output'; component: string; output: string }
  /** Parâmetro: o valor atual parte de `initial` (SI) e acompanha as escritas. */
  | { kind: 'param'; component: string; param: string; initial: number };

export interface ComponentVariables {
  resolver: Resolver;
  /** Por chave de `External`. */
  bindings: Map<string, ExternalBinding>;
}

/** Ajustável em simulação (8.5, 12.1). */
export function adjustable(p: { slider: boolean; simParam: boolean; editOnly: boolean; externalInput: boolean }): boolean {
  return p.slider || p.externalInput || (p.simParam && !p.editOnly);
}

export function componentVariables(scene: Scene): ComponentVariables {
  const bindings = new Map<string, ExternalBinding>();
  const byDesignation = new Map<string, ComponentItem>();
  for (const c of scene.components.values()) {
    if (c.graphic || !c.object.objectRef || c.object.objectRef.startsWith(GRAFCET_PREFIX)) continue;
    const d = userDesignation(c.object);
    if (d && !byDesignation.has(d)) byDesignation.set(d, c);
  }

  const resolver: Resolver = (name, unit, write) => {
    let item = byDesignation.get(name);
    let variable = 'state';
    if (!item) {
      const k = name.lastIndexOf('.');
      if (k <= 0) return undefined;
      item = byDesignation.get(name.slice(0, k));
      variable = name.slice(k + 1);
      if (!item) return undefined;
    }
    const o = item.object;
    const ident = item.ident;
    const cls = getClass(o.objectRef as string);
    if (!cls) return { error: `${name}: classe sem modelo` };
    const context = fluidContextOf(cls.domains);
    const scale = (quantity?: string): { a: number; b: number } | string => {
      if (!unit) return { a: 1, b: 0 };
      try {
        const b = fromSI(0, unit, context, quantity);
        return { a: fromSI(1, unit, context, quantity) - b, b };
      } catch {
        return `unidade desconhecida: ${unit}`;
      }
    };
    const param = (p: string, bool = false, actuation = false): ReturnType<Resolver> => {
      const info = cls.parameters.find((x) => x.ident === p);
      const s = scale(info?.si?.quantity);
      if (typeof s === 'string') return { error: s };
      const key = `p:${ident}:${p}`;
      const initial = modelValues(ident, o).params[p] ?? info?.si?.default ?? Number(info?.default ?? 0);
      bindings.set(key, { kind: 'param', component: ident, param: p, initial: Number.isFinite(initial) ? initial : 0 });
      const external: External = { key, readable: true, writable: actuation || !info || adjustable(info), ...(bool ? { bool: true } : {}) };
      return { external, ...s };
    };
    const output = (out: string): ReturnType<Resolver> => {
      if (write) return { error: `${name} é calculada pela simulação e não pode ser escrita` };
      const s = scale();
      if (typeof s === 'string') return { error: s };
      const key = `o:${ident}:${out}`;
      bindings.set(key, { kind: 'output', component: ident, output: out });
      return { external: { key, readable: true, writable: false }, ...s };
    };

    if (variable === 'state') {
      const act = actuationOf(o);
      if (!act || act.kind === 'sliders' || act.kind === 'scope') return { error: `${name}: o componente não tem acionamento (use identificação.variável)` };
      return param(act.param, act.kind !== 'selector', true);
    }
    if (variable === 'pos' && isConfigurableValve(cls.id)) return output('posNo');
    if (cls.outputs.some((x) => x.ident === variable)) return output(variable);
    // O parâmetro pelo ident ou pelo nome da variável no modelo (`x_max` é o `xMax` do cilindro, 19.5).
    const info = cls.parameters.find((x) => x.ident === variable) ?? cls.parameters.find((x) => x.varName === variable);
    if (info) {
      if (write && !adjustable(info)) return { error: `${name} não é ajustável em simulação` };
      return param(info.ident, info.type === 'Boolean');
    }
    return { error: `${name}: ${cls.title} não tem a variável ${variable}` };
  };
  return { resolver, bindings };
}

/** CLP-GRAFCET e E/S do GRAFCET sem alimentação (D121). */
const PLC_CLASS = /^ET.PLC.Grafcet(PLC_|IO_)/;

/** O CLP-GRAFCET da página (12.7): o primeiro, pela identificação interna. */
export function plcOf(scene: Scene): ComponentItem | undefined {
  return [...scene.components.values()].filter((c) => !c.graphic && PLC_CLASS.test(c.object.objectRef ?? '')).sort((a, b) => a.ident.localeCompare(b.ident, undefined, { numeric: true }))[0];
}

/**
 * Variáveis do GRAFCET ligado a um CLP-GRAFCET (12.7), simulado isolado: só
 * as entradas `I0…` (saídas `in0…` do modelo, só leitura) e as saídas `Q0…`
 * (parâmetros `out0…`, Modelo proposto D108), também pelos nomes
 * alternativos `LabelIn…` e `LabelOut…`. Canal analógico: o valor é a
 * tensão; digital, 0 ou 1.
 */
export function plcVariables(plc: ComponentItem): ComponentVariables {
  const bindings = new Map<string, ExternalBinding>();
  const o = plc.object;
  const ident = plc.ident;
  const channels = Number(/_(\d+)I/.exec(o.objectRef ?? '')?.[1] ?? 8);
  const text = (p: string) => (o.parameters.find((x) => x.ident === p)?.value ?? '').trim();
  const on = (p: string) => /^(true|1)$/i.test(text(p));
  const names = new Map<string, { input: boolean; k: number }>();
  for (let k = 0; k < channels; k++) {
    names.set(`I${k}`, { input: true, k });
    names.set(`Q${k}`, { input: false, k });
  }
  for (let k = 0; k < channels; k++) {
    const i = text(`LabelIn${k}`);
    const q = text(`LabelOut${k}`);
    if (i && !names.has(i)) names.set(i, { input: true, k });
    if (q && !names.has(q)) names.set(q, { input: false, k });
  }
  const resolver: Resolver = (name, unit, write) => {
    const ch = names.get(name);
    if (!ch) return undefined;
    if (unit) return { error: 'unidade só em variável de componente' };
    if (ch.input) {
      if (write) return { error: `${name} é uma entrada do CLP e não pode ser escrita` };
      const key = `o:${ident}:in${ch.k}`;
      bindings.set(key, { kind: 'output', component: ident, output: `in${ch.k}` });
      return { external: { key, readable: true, writable: false, ...(on(`AnalogIn${ch.k}`) ? {} : { bool: true }) } };
    }
    const key = `p:${ident}:out${ch.k}`;
    bindings.set(key, { kind: 'param', component: ident, param: `out${ch.k}`, initial: 0 });
    return { external: { key, readable: true, writable: true, ...(on(`AnalogOut${ch.k}`) ? {} : { bool: true }) } };
  };
  return { resolver, bindings };
}
