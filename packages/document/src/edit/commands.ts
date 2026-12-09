/**
 * Operações de edição de página. Cada uma é uma receita do Immer (muta o
 * rascunho) e é usada com EditHistory.apply:
 *
 *   history.apply('Mover', (p) => moveObjects(p, ['O3'], 6, 0));
 *
 * Novas operações entram aqui, uma função por operação.
 */
import type { Draft } from 'immer';
import { type PageInfo, setPageInfo } from '../model/attributes.ts';
import { bindingIndex, connectIdent, endpointObject, findObject, identOf, walkObjects } from '../model/objects.ts';
import type {
  Bounds,
  CircuitObject,
  CircuitPage,
  ConnectObject,
  ConnectorBinding,
  DiagramObject,
  DiagramTrace,
  GroupObject,
  InstrumentObject,
  JunctionObject,
  LineLook,
  LineObject,
  Placement,
  Point,
  TextBoxObject,
  TerminalBridge,
  UserAttribute,
} from '../model/types.ts';
import type { XmlElement } from '../xml/tree.ts';

type PageDraft = Draft<CircuitPage>;
type ObjectDraft = Draft<CircuitObject>;

function withModel(page: PageDraft, ident: string) {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (!o || (o.kind !== 'component' && o.kind !== 'line')) throw new Error(`objeto ${ident} não tem modelo`);
  return o;
}

/** Objeto com documentação: componente, linha com modelo ou objeto macro (5.9, D97). */
function withDoc(page: PageDraft, ident: string) {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind === 'group' && o.macro) {
    o.userData ??= [];
    return o as Draft<GroupObject> & { userData: Draft<UserAttribute>[] };
  }
  return withModel(page, ident);
}

export function addObject(page: PageDraft, object: CircuitObject): void {
  page.objects.push(object as ObjectDraft);
}

/**
 * Remove objetos (também dentro de grupos), as ligações presas a eles, as
 * linhas com modelo dessas ligações, as entradas nas configurações de falha
 * as pontas de instrumentos virtuais presas a eles e as curvas deles nos
 * diagramas de estados.
 */
export function removeObjects(page: PageDraft, idents: readonly string[]): void {
  const gone = new Set(idents);
  const removedConnects: ConnectObject[] = [];
  const prune = (list: ObjectDraft[]): ObjectDraft[] =>
    list.filter((o) => {
      if (o.kind === 'group') o.children = prune(o.children);
      const id = identOf(o as CircuitObject);
      if (id !== undefined && gone.has(id)) return false;
      if (o.kind === 'connect' && (gone.has(endpointObject(o.con1)) || gone.has(endpointObject(o.con2)))) {
        removedConnects.push(o as ConnectObject);
        return false;
      }
      return true;
    });
  page.objects = prune(page.objects);
  const lines = new Set(removedConnects.map((c) => c.lineRef).filter((r): r is string => r !== undefined));
  if (lines.size) page.objects = page.objects.filter((o) => !(o.kind === 'line' && lines.has(o.ident)));
  for (const f of page.failureConfigurations) f.components = f.components.filter((c) => !gone.has(c.ident));
  for (const o of page.objects) {
    if (o.kind === 'diagram' && o.traces.some((t) => gone.has(t.object))) o.traces = o.traces.filter((t) => !gone.has(t.object));
    if (o.kind !== 'instrument') continue;
    if (o.red && gone.has(endpointObject(o.red))) delete o.red;
    if (o.black && gone.has(endpointObject(o.black))) delete o.black;
  }
}

/** Desloca objetos posicionados (componentes, grupos com o conteúdo, textos, derivações, instrumentos). */
export function moveObjects(page: PageDraft, idents: readonly string[], dx: number, dy: number): void {
  const move = (o: ObjectDraft) => {
    if (o.kind === 'component' || o.kind === 'group' || o.kind === 'text-box' || o.kind === 'junction' || o.kind === 'instrument' || o.kind === 'diagram') {
      o.x1 += dx;
      o.y1 += dy;
    }
    if (o.kind === 'group') o.children.forEach(move);
  };
  for (const id of idents) {
    const o = findObject(page.objects as CircuitObject[], id) as ObjectDraft | undefined;
    if (o) move(o);
  }
}

/** Gira objetos em passos de 90° (rotação acumulada em 0..359). */
export function rotateObjects(page: PageDraft, idents: readonly string[], degrees: number): void {
  for (const id of idents) {
    const o = findObject(page.objects as CircuitObject[], id) as ObjectDraft | undefined;
    if (o && (o.kind === 'component' || o.kind === 'group' || o.kind === 'text-box')) {
      o.rotation = ((((o.rotation ?? 0) + degrees) % 360) + 360) % 360;
    }
  }
}

/**
 * Posição, tamanho, rotação e escala de um objeto posicionado (girar e
 * espelhar, 5.8). Rotação 0 e escala 1 ficam ausentes, como no arquivo.
 */
export function setPlacement(page: PageDraft, ident: string, placement: Partial<Bounds & Pick<Placement, 'rotation' | 'scaleX' | 'scaleY'>>): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (!o || (o.kind !== 'component' && o.kind !== 'group' && o.kind !== 'text-box')) throw new Error(`objeto ${ident} não tem posição`);
  Object.assign(o, placement);
  if (o.rotation === 0) delete o.rotation;
  if (o.scaleX === 1) delete o.scaleX;
  if (o.scaleY === 1) delete o.scaleY;
}

/** `<parameter>` sem unidade (inteiros, booleanos, enumerações, textos). */
export function setParameter(page: PageDraft, ident: string, paramIdent: string, value: string): void {
  const o = withModel(page, ident);
  const p = o.parameters.find((x) => x.ident === paramIdent);
  if (p) p.value = value;
  else o.parameters.push({ ident: paramIdent, value });
}

/** `<const>` real com unidade. */
export function setConst(page: PageDraft, ident: string, constIdent: string, value: string, unit: string): void {
  const o = withModel(page, ident);
  const c = o.consts.find((x) => x.ident === constIdent);
  if (c) {
    c.value = value;
    c.unit = unit;
  } else o.consts.push({ ident: constIdent, value, unit });
}

/** Identificação (3.6); `auto` diz se foi gerada automaticamente. */
export function setDesignation(page: PageDraft, ident: string, value: string, auto?: boolean): void {
  const o = withDoc(page, ident);
  o.dki ??= {};
  if (o.dki.designation) o.dki.designation.value = value;
  else o.dki.designation = { value };
  if (auto !== undefined) o.dki.designation.auto = auto;
}

/** Caixa de texto que exibe a identificação (5.12); ausente para de exibir. */
export function setDisplayRef(page: PageDraft, ident: string, ref: string | undefined): void {
  const o = withDoc(page, ident);
  if (ref !== undefined) {
    o.dki ??= {};
    o.dki.designation ??= { value: '' };
    o.dki.designation.displayRef = ref;
  } else if (o.dki?.designation) delete o.dki.designation.displayRef;
}

/** Descrição (5.12); vazia apaga. */
export function setDescription(page: PageDraft, ident: string, value: string): void {
  const o = withDoc(page, ident);
  if (value) {
    o.dki ??= {};
    o.dki.description = value;
  } else if (o.dki) delete o.dki.description;
}

/** Tipo ou código de catálogo do usuário (`<classification-data>`); vazio apaga. */
export function setClassificationType(page: PageDraft, ident: string, value: string): void {
  const o = withDoc(page, ident);
  if (value) o.classificationType = value;
  else delete o.classificationType;
}

/** Um atributo do usuário pelo nome; vazio apaga. */
export function setUserAttribute(page: PageDraft, ident: string, name: string, value: string): void {
  const o = withDoc(page, ident);
  const i = o.userData.findIndex((a) => a.name === name);
  if (!value) {
    if (i >= 0) o.userData.splice(i, 1);
  } else if (i >= 0) (o.userData[i] as Draft<UserAttribute>).value = value;
  else o.userData.push({ name, value });
}

/**
 * Troca os atributos do usuário, menos os que `keep` aceita (os de catálogo,
 * editados na própria aba). Atributos com o mesmo nome guardam o resto.
 */
export function setUserAttributes(page: PageDraft, ident: string, list: readonly { name: string; value: string }[], keep: (name: string) => boolean = () => false): void {
  const o = withDoc(page, ident);
  const before = new Map(o.userData.map((a) => [a.name, a]));
  const kept = o.userData.filter((a) => keep(a.name));
  const next = list.filter((a) => a.name.trim() && !keep(a.name)).map((a) => ({ ...(before.get(a.name) ?? {}), name: a.name, value: a.value }));
  o.userData = [...kept, ...next] as Draft<UserAttribute>[];
}

/** Aparece nas listas de peças (padrão sim). */
export function setPartsList(page: PageDraft, ident: string, shown: boolean): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind !== 'component' && !(o?.kind === 'group' && o.macro)) throw new Error(`componente ${ident} não encontrado`);
  if (shown) delete o.partsList;
  else o.partsList = false;
}

/**
 * Agrupa objetos da raiz da página (5.9) num grupo ou objeto macro, posto
 * no lugar do de cima deles; a ordem entre eles se mantém.
 */
export function groupObjects(page: PageDraft, idents: readonly string[], group: Omit<GroupObject, 'kind' | 'children' | 'extra'>): void {
  const set = new Set(idents);
  const children: ObjectDraft[] = [];
  const rest: ObjectDraft[] = [];
  let at = 0;
  for (const o of page.objects as ObjectDraft[]) {
    const id = identOf(o as CircuitObject);
    if (id !== undefined && set.has(id)) {
      children.push(o);
      at = rest.length;
    } else rest.push(o);
  }
  if (!children.length) throw new Error('nada para agrupar');
  rest.splice(at, 0, { ...group, kind: 'group', children, extra: [] } as ObjectDraft);
  page.objects = rest;
}

/** Desfaz um grupo ou objeto macro da raiz (5.9): os de dentro voltam no lugar dele. */
export function ungroup(page: PageDraft, ident: string): void {
  const i = page.objects.findIndex((o) => o.kind === 'group' && o.ident === ident);
  const g = page.objects[i];
  if (g?.kind !== 'group') throw new Error(`grupo ${ident} não encontrado na raiz da página`);
  page.objects.splice(i, 1, ...g.children);
}

/** Campos do diálogo do conector (5.6); um campo presente com `undefined` é apagado. */
export type ConnectorProps = {
  [K in 'designation' | 'showDesignation' | 'termination' | 'terminationAngle' | 'showValues' | 'label' | 'labelDx' | 'labelDy' | 'labelFrame' | 'labelLink']?: ConnectorBinding[K] | undefined;
};

/** Propriedades de um conector de componente (`key` como na cena, D89); cria a ligação se faltar. */
export function setConnectorProperties(page: PageDraft, ident: string, key: string, props: ConnectorProps): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind !== 'component') throw new Error(`componente ${ident} não encontrado`);
  let i = bindingIndex(o.connectors, key);
  if (i < 0) {
    const name = key.split('#')[0] as string;
    o.connectors.push({ ident: name, conRef: `StaticLayer.${name}` });
    i = o.connectors.length - 1;
  }
  const b = o.connectors[i] as Draft<ConnectorBinding>;
  for (const k of Object.keys(props) as (keyof ConnectorProps)[]) {
    const v = props[k];
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) delete b[k];
    else (b as Record<string, unknown>)[k] = v;
  }
}

/** Camada de desenho de um objeto posicionado. */
/** Símbolo embutido de um elemento gráfico (5.11, D98). */
export function setGraphic(page: PageDraft, ident: string, graphic: XmlElement): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind !== 'component' || o.objectRef) throw new Error(`objeto ${ident} não é um elemento gráfico`);
  o.graphic = graphic;
}

/** Ordem de desenho: negativa põe o objeto no plano de fundo, atrás dos símbolos (5.11). */
export function setZLocation(page: PageDraft, ident: string, z: number | undefined): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (!o || (o.kind !== 'component' && o.kind !== 'group' && o.kind !== 'text-box')) throw new Error(`objeto ${ident} não tem posição`);
  if (z === undefined) delete o.zLocation;
  else o.zLocation = z;
}

/** Conteúdo, ligação e tamanho de uma caixa de texto (5.11, 5.12). */
export function setTextBox(page: PageDraft, ident: string, changes: Partial<Pick<TextBoxObject, 'content' | 'isLink' | 'linkRefs' | 'width' | 'height'>>): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind !== 'text-box') throw new Error(`objeto ${ident} não é uma caixa de texto`);
  for (const [k, v] of Object.entries(changes)) {
    if (v === undefined) delete (o as Record<string, unknown>)[k];
    else (o as Record<string, unknown>)[k] = v;
  }
}

export function setLayer(page: PageDraft, ident: string, layer: string): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind !== 'component' && o?.kind !== 'group' && o?.kind !== 'text-box') throw new Error(`objeto ${ident} sem camada`);
  (o as Draft<Placement>).layerRef = layer;
}

/** O que uma ligação leva consigo quando é cortada ou unida (5.3, 5.5). */
export type ConnectKeep = Partial<Pick<ConnectObject, 'lineRef' | 'look' | 'layerRef' | 'bridge'>>;

/** Ligação entre duas extremidades ("O3.A", "J1.1"); `points` relativos a con1. */
export function addConnect(page: PageDraft, con1: string, con2: string, points: Point[] = [{ x: 0, y: 0 }], keep: ConnectKeep = {}): void {
  const c: ConnectObject = { kind: 'connect', ident: connectIdent(con1, con2), con1, con2, points, extra: [] };
  if (keep.lineRef) c.lineRef = keep.lineRef;
  if (keep.look && Object.keys(keep.look).length) c.look = { ...keep.look };
  if (keep.layerRef) c.layerRef = keep.layerRef;
  if (keep.bridge) c.bridge = { ...keep.bridge };
  page.objects.push(c);
}

function connectOf(page: PageDraft, ident: string) {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind !== 'connect') throw new Error(`ligação ${ident} não encontrada`);
  return o;
}

/** Aparência da ligação (5.5); atributos ausentes voltam ao padrão. */
export function setConnectLook(page: PageDraft, ident: string, look: LineLook): void {
  const o = connectOf(page, ident);
  const clean = Object.fromEntries(Object.entries(look).filter(([, v]) => v !== undefined && v !== false && v !== '')) as LineLook;
  if (Object.keys(clean).length) o.look = clean;
  else delete o.look;
}

/** Camada da ligação (5.5). */
/** Ponte entre bornes (6.6) na ligação, ou nenhuma. */
export function setConnectBridge(page: PageDraft, ident: string, bridge: TerminalBridge | undefined): void {
  const o = connectOf(page, ident);
  if (bridge) o.bridge = { ...bridge };
  else delete o.bridge;
}

export function setConnectLayer(page: PageDraft, ident: string, layer: string | undefined): void {
  const o = connectOf(page, ident);
  if (layer) o.layerRef = layer;
  else delete o.layerRef;
}

/**
 * Objeto `<line>` da ligação (5.5): o que ela já tem, ou um novo com
 * `ident`, posto logo antes dela. Guarda o modelo físico e a documentação.
 */
export function ensureLineObject(page: PageDraft, connect: string, ident: string): string {
  const c = connectOf(page, connect);
  if (c.lineRef && findObject(page.objects as CircuitObject[], c.lineRef)?.kind === 'line') return c.lineRef;
  const l: LineObject = { kind: 'line', ident, parameters: [], consts: [], outputs: [], connectors: [], states: [], userData: [], extraChildren: [], extra: [] };
  const at = page.objects.indexOf(c);
  page.objects.splice(at < 0 ? page.objects.length : at, 0, l);
  c.lineRef = ident;
  return ident;
}

/**
 * Modelo físico da linha (14.9, 15.10): classe e parâmetros novos; sem
 * classe, a linha é ideal. Trocar de classe apaga os parâmetros da outra.
 */
export function setLineModel(page: PageDraft, ident: string, classId: string | undefined): void {
  const o = withModel(page, ident);
  if (o.kind !== 'line') throw new Error(`${ident} não é uma linha`);
  if (o.objectRef === classId) return;
  if (classId) o.objectRef = classId;
  else delete o.objectRef;
  o.parameters = [];
  o.consts = [];
  o.states = [];
  o.outputs = [];
}

const emptyLine = (l: Draft<LineObject>) =>
  !l.objectRef && (!l.dki || Object.values(l.dki).every((v) => v === undefined)) && !l.classificationType && !l.userData.length && !l.parameters.length && !l.consts.length && !l.extraChildren.length && !l.extra.length;

/**
 * Tira os objetos `<line>` que nenhuma ligação usa mais, entre os de `refs`,
 * e os vazios (sem modelo nem documentação) das ligações `connects`.
 */
export function pruneLineObjects(page: PageDraft, refs: Iterable<string>, connects: Iterable<string> = []): void {
  const candidates = new Set(refs);
  for (const id of connects) {
    const c = findObject(page.objects as CircuitObject[], id) as ObjectDraft | undefined;
    if (c?.kind !== 'connect' || !c.lineRef) continue;
    const l = findObject(page.objects as CircuitObject[], c.lineRef) as ObjectDraft | undefined;
    if (l?.kind === 'line' && emptyLine(l)) {
      delete c.lineRef;
      candidates.add(l.ident);
    }
  }
  if (!candidates.size) return;
  const used = new Set<string>();
  for (const o of walkObjects(page.objects as CircuitObject[])) if (o.kind === 'connect' && o.lineRef) used.add(o.lineRef);
  page.objects = page.objects.filter((o) => !(o.kind === 'line' && candidates.has(o.ident) && !used.has(o.ident)));
}

/** Novo traçado de uma ligação; `points` relativos a con1, o primeiro é 0,0. */
export function setConnectPoints(page: PageDraft, ident: string, points: Point[]): void {
  connectOf(page, ident).points = points;
}

/** Derivação em T (5.3): extremidade "ident.1" das ligações. */
export function addJunction(page: PageDraft, ident: string, x1: number, y1: number, domain?: string): void {
  const j: JunctionObject = { kind: 'junction', ident, x1, y1, ...(domain ? { domain } : {}), extra: [] };
  page.objects.push(j);
}

/** Campos de um instrumento virtual (9.2); presente com undefined apaga o campo. */
export type InstrumentProps = { [K in 'quantity' | 'red' | 'black' | 'description' | 'showDescription' | 'showSymbol' | 'showUnit']?: InstrumentObject[K] | undefined };

export function setInstrument(page: PageDraft, ident: string, props: InstrumentProps): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind !== 'instrument') throw new Error(`objeto ${ident} não é instrumento virtual`);
  const fields = o as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) delete fields[k];
    else fields[k] = v;
  }
}

/** Campos de um diagrama de estados (9.3); presente com undefined apaga o campo. */
export type DiagramProps = {
  [K in 'width' | 'height' | 'start' | 'end' | 'autoFit' | 'autoScroll' | 'window' | 'columns' | 'logFile' | 'logStep' | 'color' | 'fill' | 'layerRef' | 'traces']?: DiagramObject[K] | undefined;
};

export function setDiagram(page: PageDraft, ident: string, props: DiagramProps): void {
  const o = findObject(page.objects as CircuitObject[], ident) as ObjectDraft | undefined;
  if (o?.kind !== 'diagram') throw new Error(`objeto ${ident} não é diagrama de estados`);
  const fields = o as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) {
    if (k === 'traces') o.traces = ((v as DiagramTrace[] | undefined) ?? []).map((t) => ({ ...t }));
    else if (v === undefined) delete fields[k];
    else fields[k] = v;
  }
}

/** Descrição, número e atributos da página (5.12, 6.1). */
export function setPageProperties(page: PageDraft, info: PageInfo): void {
  setPageInfo(page.properties, info);
}
