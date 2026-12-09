/**
 * Conectores abertos (5.14 nº 7 a 10) e ligações incompatíveis (nº 13).
 * Pinos de mesmo nome no símbolo são o mesmo conector do modelo (D89):
 * basta um deles ligado. Conector com terminação (5.6) está fechado.
 */
import type { ConnectorType } from '@sf/symbols';
import type { PlacedConnector } from '../scene.ts';
import { connectorName, lineName, listing, objectName } from './names.ts';
import type { Check, CheckCode, CheckMessage } from './types.ts';

const OPEN: Partial<Record<ConnectorType, CheckCode>> = {
  pneumatic: 'open-pneumatic',
  hydraulic: 'open-hydraulic',
  electric: 'open-electric',
  digital: 'open-digital',
};

const TYPE_LABEL: Partial<Record<ConnectorType, string>> = {
  pneumatic: 'pneumático',
  hydraulic: 'hidráulico',
  electric: 'elétrico',
  digital: 'digital',
  mechanical: 'mecânico',
  rotational: 'rotativo',
  grafcet: 'GRAFCET',
};

export const openConnectors: Check = ({ scene }) => {
  const out: CheckMessage[] = [];
  for (const c of scene.components.values()) {
    if (c.graphic) continue;
    const pins = new Map<string, PlacedConnector[]>();
    for (const k of c.connectors) {
      if (!k.wired || !OPEN[k.type]) continue;
      const id = `${k.type} ${k.name}`;
      pins.set(id, [...(pins.get(id) ?? []), k]);
    }
    const open = new Map<CheckCode, string[]>();
    for (const list of pins.values()) {
      const k = list[0] as PlacedConnector;
      const closed = list.some((x) => x.termination || (scene.attached.get(`${c.ident}.${x.key}`)?.length ?? 0) > 0);
      const code = OPEN[k.type] as CheckCode;
      if (!closed) open.set(code, [...(open.get(code) ?? []), connectorName(c.object, k)]);
    }
    for (const [code, names] of open) {
      const name = objectName(c.object, c.ident);
      out.push({
        code,
        text: names.length > 1 ? `${name} tem os conectores ${listing(names)} abertos.` : `${name} tem o conector ${names[0]} aberto.`,
        objects: [c.ident],
      });
    }
  }
  // Derivação com uma linha só é uma ponta solta.
  for (const item of scene.items) {
    const code = item.kind === 'junction' && item.type ? OPEN[item.type] : undefined;
    if (item.kind !== 'junction' || !code || item.lines.length >= 2) continue;
    out.push({ code, text: `A derivação ${item.ident} tem ${item.lines.length ? 'uma linha só' : 'nenhuma linha'}: ponta aberta.`, objects: [item.ident, ...item.lines] });
  }
  return out;
};

/** Linha entre conectores de tipos diferentes (permitida só com a opção de 4.8 desligada). */
export const incompatibleConnections: Check = (ctx) => {
  const out: CheckMessage[] = [];
  for (const item of ctx.scene.items) {
    if (item.kind !== 'line') continue;
    const [a, b] = item.ends.map((k) => ctx.scene.ends.get(k)?.type);
    if (!a || !b || a === b) continue;
    out.push({
      code: 'incompatible-connection',
      text: `A ${lineName(ctx, item)} liga um conector ${TYPE_LABEL[a] ?? a} a um ${TYPE_LABEL[b] ?? b}.`,
      objects: [item.ident],
    });
  }
  return out;
};
