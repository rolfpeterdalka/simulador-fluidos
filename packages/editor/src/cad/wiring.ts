/**
 * Fiação dos bornes (6.6): alvos externo (lado do conector 1) e interno
 * (lado do conector 2) seguindo as linhas da página e atravessando
 * derivações; pontes entre bornes (no máximo uma derivação no caminho).
 * Pontes não contam como fiação: a busca de alvos não passa por elas.
 */
import { INTERRUPTION, TERMINAL } from '@sf/catalog';
import { objectOf } from '../lines/plan.ts';
import type { LineItem, Scene } from '../scene.ts';
import type { TerminalBridge } from '@sf/document';

export interface TerminalTarget {
  /** "ident.chave" do conector alcançado. */
  key: string;
  /** Identificação e conector ("K1:13"), ou o potencial ("L1"). */
  label: string;
}

const lineOf = (scene: Scene, id: string) => {
  const i = scene.byIdent.get(id);
  return i?.kind === 'line' ? i : undefined;
};

const isJunction = (scene: Scene, owner: string) => scene.byIdent.get(owner)?.kind === 'junction';

/** Conectores de componentes alcançados a partir de uma extremidade, sem passar por pontes nem por outros bornes. */
export function reachable(scene: Scene, start: string): TerminalTarget[] {
  const out = new Map<string, TerminalTarget>();
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length) {
    const key = queue.shift() as string;
    for (const id of scene.attached.get(key) ?? []) {
      const line = lineOf(scene, id);
      if (!line || line.object.bridge) continue;
      const other = line.ends[0] === key ? line.ends[1] : line.ends[0];
      if (seen.has(other)) continue;
      seen.add(other);
      const owner = objectOf(other);
      if (isJunction(scene, owner)) {
        queue.push(other);
        continue;
      }
      const c = scene.components.get(owner);
      if (!c || c.object.objectRef === TERMINAL) continue;
      const designation = c.object.dki?.designation?.value ?? owner;
      const name = c.connectors.find((k) => `${owner}.${k.key}` === other)?.name ?? other.slice(owner.length + 1);
      out.set(other, { key: other, label: c.object.objectRef === INTERRUPTION ? designation : `${designation}:${name}` });
    }
  }
  return [...out.values()];
}

export function terminalTargets(scene: Scene, ident: string): { external: TerminalTarget[]; internal: TerminalTarget[] } {
  return { external: reachable(scene, `${ident}.1`), internal: reachable(scene, `${ident}.2`) };
}

export interface BridgeInfo {
  line: string;
  bridge: TerminalBridge;
  /** Bornes ligados pela ponte. */
  terminals: string[];
}

/** Bornes na extremidade da ponte: o próprio, ou os de outras linhas da derivação (uma só). */
function terminalsAt(scene: Scene, line: LineItem, key: string): string[] {
  const owner = objectOf(key);
  if (scene.components.get(owner)?.object.objectRef === TERMINAL) return [owner];
  if (!isJunction(scene, owner)) return [];
  const out: string[] = [];
  for (const id of scene.attached.get(key) ?? []) {
    const l = lineOf(scene, id);
    if (!l || l === line) continue;
    const other = objectOf(l.ends[0] === key ? l.ends[1] : l.ends[0]);
    if (scene.components.get(other)?.object.objectRef === TERMINAL) out.push(other);
  }
  return out;
}

/** Pontes da página (linhas marcadas) e os bornes que cada uma liga. */
export function terminalBridges(scene: Scene): BridgeInfo[] {
  const out: BridgeInfo[] = [];
  for (const item of scene.items) {
    if (item.kind !== 'line' || !item.object.bridge) continue;
    const terminals = [...new Set([...terminalsAt(scene, item, item.ends[0]), ...terminalsAt(scene, item, item.ends[1])])];
    out.push({ line: item.ident, bridge: item.object.bridge, terminals });
  }
  return out;
}
