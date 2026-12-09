/**
 * Variáveis que o servidor OPC UA publica numa simulação (13.1, D162):
 * dos componentes com identificação do usuário (as automáticas, "?…",
 * ficam de fora), os parâmetros de simulação e as grandezas calculadas da
 * classe. Valores, unidades e faixas no modelo do programa (SI; pressões
 * absolutas); escrita só nos parâmetros ajustáveis na simulação.
 */
import { getClass } from '@sf/catalog';
import type { CircuitObject } from '@sf/document';
import type { PageEditor } from '@sf/editor';
import { quantityOf, siUnitOf } from '@sf/units';
import { simTypeOf } from './convert.ts';
import type { OpcVariable } from './types.ts';

export type VarSource = { kind: 'param'; page: number; ident: string; param: string } | { kind: 'output'; page: number; ident: string; output: string };

export interface ServerVar extends OpcVariable {
  source: VarSource;
}

export interface NodeIdOptions {
  numericIds: boolean;
  detailedIds: boolean;
}

/** Primeiro número das variáveis no modo numérico (as pastas ficam numa faixa própria, no processo principal). */
export const FIRST_NUMBER = 1000;

/** Identificação dada pelo usuário; as automáticas ("?3") não contam (3.4). */
export function userDesignation(o: CircuitObject | undefined): string | undefined {
  const v = o && 'dki' in o ? o.dki?.designation?.value.trim() : undefined;
  return v && !v.startsWith('?') ? v : undefined;
}

const siUnit = (unit: string | undefined): string | undefined => {
  if (!unit) return undefined;
  const q = quantityOf(unit);
  return q ? siUnitOf(q) : unit;
};

/** Nome seguro para o caminho textual do nó. */
const part = (s: string) => s.replace(/[.;\s]+/g, '_');

/** Variáveis da simulação; `value` dá o valor inicial (SI) de cada uma. */
export function serverVariables(pages: readonly PageEditor[], project: string, opts: NodeIdOptions, value: (s: VarSource) => number): ServerVar[] {
  const out: ServerVar[] = [];
  const seen = new Map<string, number>();
  pages.forEach((editor, page) => {
    for (const [ident, item] of editor.state.scene.components) {
      const o = item.object;
      const d = userDesignation(o);
      const cls = o.objectRef ? getClass(o.objectRef) : undefined;
      if (!d || !cls) continue;
      // A mesma identificação em páginas diferentes: a pasta leva o número da página.
      const n = (seen.get(d) ?? 0) + 1;
      seen.set(d, n);
      const folder = n === 1 ? d : `${d} (página ${page + 1})`;
      const names = new Set<string>();
      const add = (name: string, v: Omit<ServerVar, 'nodeId' | 'folders' | 'name' | 'value'>) => {
        if (names.has(name)) return;
        names.add(name);
        const path = [...(opts.detailedIds && !opts.numericIds ? [project] : []), folder, name].map(part).join('.');
        const nodeId = opts.numericIds ? `i=${FIRST_NUMBER + out.length}` : `s=${path}`;
        out.push({ nodeId, folders: [project, folder], name, value: value(v.source), ...v });
      };
      for (const p of cls.parameters) {
        const type = simTypeOf(p.type);
        if (!type || !p.simParam || p.editOnly) continue;
        const unit = p.si ? siUnitOf(p.si.quantity) : p.unit;
        const low = p.si ? p.si.min : p.min !== undefined ? Number(p.min) : undefined;
        const high = p.si ? p.si.max : p.max !== undefined ? Number(p.max) : undefined;
        add(p.ident, {
          type,
          writable: p.slider || p.externalInput,
          source: { kind: 'param', page, ident, param: p.ident },
          ...(unit ? { unit } : {}),
          ...(type === 'Double' && low !== undefined && high !== undefined && Number.isFinite(low) && Number.isFinite(high) && low < high ? { low, high } : {}),
          ...(p.label ? { description: p.label } : {}),
        });
      }
      for (const q of cls.outputs ?? []) {
        const unit = siUnit(q.unit);
        add(q.ident, { type: 'Double', writable: false, source: { kind: 'output', page, ident, output: q.ident }, ...(unit ? { unit } : {}), ...(q.label ? { description: q.label } : {}) });
      }
    }
  });
  return out;
}

const csvCell = (s: string) => (/[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Lista de nós (13.1) em CSV com ponto e vírgula, com o NodeId completo. */
export function nodeListCsv(vars: readonly ServerVar[], namespace: number): string {
  const rows = [['NodeId', 'Componente', 'Variável', 'Tipo', 'Unidade', 'Mínimo', 'Máximo', 'Acesso', 'Descrição']];
  for (const v of vars)
    rows.push([`ns=${namespace};${v.nodeId}`, v.folders.at(-1) ?? '', v.name, v.type, v.unit ?? '', v.low !== undefined ? String(v.low) : '', v.high !== undefined ? String(v.high) : '', v.writable ? 'leitura e escrita' : 'leitura', v.description ?? '']);
  return `${rows.map((r) => r.map(csvCell).join(';')).join('\r\n')}\r\n`;
}
