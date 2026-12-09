/**
 * Árvores mostradas na janela da biblioteca (4.3). A padrão tem pastas por
 * tecnologia e família, escolhidas pelo início do identificador da classe
 * (a primeira regra que casa vale, então as mais específicas vêm antes); a
 * do usuário segue a árvore do arquivo ou da pasta de símbolos.
 */
import { allEntries, DOC_CLASSES } from '@sf/catalog';
import type { CircuitPage, TreeFolder } from '@sf/document';
import { DIAGRAM_CLASS, type InsertSource } from '@sf/editor';
import { itemTitle, sourceOfPage } from './libraries.ts';

const FOLDERS: [prefix: string, path: string[]][] = [
  ['Pneu.Supply.', ['Pneumática', 'Alimentação']],
  ['Pneu.Vacuum.', ['Pneumática', 'Vácuo']],
  ['Pneu.Actuator.', ['Pneumática', 'Atuadores']],
  ['Pneu.DirectionalValve.', ['Pneumática', 'Válvulas', 'Direcionais configuráveis']],
  ['Pneu.DirectionalValveNC.', ['Pneumática', 'Válvulas', 'Direcionais normalmente fechadas']],
  ['Pneu.ShutoffValve.', ['Pneumática', 'Válvulas', 'Bloqueio']],
  ['Pneu.FlowValve.', ['Pneumática', 'Válvulas', 'Fluxo']],
  ['Pneu.PressureValve.', ['Pneumática', 'Válvulas', 'Pressão']],
  ['Pneu.Proportional.', ['Pneumática', 'Válvulas', 'Proporcionais']],
  ['Pneu.ValveGroup.', ['Pneumática', 'Grupos de válvulas']],
  ['Pneu.Sensor.', ['Pneumática', 'Sensores e medição']],
  ['Pneu.', ['Pneumática', 'Outros']],
  ['Hyd.Supply.', ['Hidráulica', 'Alimentação']],
  ['Hyd.Actuator.', ['Hidráulica', 'Atuadores']],
  ['Hyd.DirectionalValve', ['Hidráulica', 'Válvulas', 'Direcionais configuráveis']],
  ['Hyd.ShutoffValve.', ['Hidráulica', 'Válvulas', 'Bloqueio']],
  ['Hyd.FlowValve.', ['Hidráulica', 'Válvulas', 'Fluxo']],
  ['Hyd.PressureValve.', ['Hidráulica', 'Válvulas', 'Pressão']],
  ['Hyd.Proportional.', ['Hidráulica', 'Válvulas', 'Proporcionais']],
  ['Hyd.Sensor.', ['Hidráulica', 'Sensores e medição']],
  ['Hyd.', ['Hidráulica', 'Outros']],
  ['ET.Source.', ['Elétrica', 'Fontes']],
  ['ET.Basic.', ['Elétrica', 'Componentes básicos']],
  ['ET.Switch.', ['Elétrica', 'Chaves e contatos']],
  ['ET.Relay.', ['Elétrica', 'Relés']],
  ['ET.Sensor.', ['Elétrica', 'Sensores e medição']],
  ['ET.Actuator.', ['Elétrica', 'Atuadores e máquinas']],
  ['ET.Protection.', ['Elétrica', 'Proteção']],
  ['ET.PLC.', ['Elétrica', 'CLP']],
  ['ET.Semiconductor.', ['Eletrônica', 'Semicondutores']],
  ['ET.Controller.', ['Eletrônica', 'Controladores']],
  ['ET.Blocks.', ['Eletrônica', 'Blocos de regulação']],
  ['ET.', ['Elétrica', 'Outros']],
  ['Digital.Electric_IO.', ['Digital', 'Componentes com sinais elétricos']],
  ['Digital.Logo.', ['Digital', 'Módulo lógico']],
  ['Digital.', ['Digital', 'Outros']],
  ['Grafcet.', ['GRAFCET']],
  ['Mech.', ['Mecânica']],
  ['Automotive.', ['Automotiva']],
  ['Animations.', ['Animações']],
  [DIAGRAM_CLASS, ['Diagramas']],
  ['Cad.', ['Documentação']],
];

/** Caminho de pastas de uma classe na biblioteca padrão. */
export function folderOf(classId: string): string[] {
  return FOLDERS.find(([prefix]) => classId.startsWith(prefix))?.[1] ?? ['Outros'];
}

/** Classe da biblioteca padrão. */
export interface ClassItem {
  classId: string;
  title: string;
}

export interface LibraryItem {
  /** Chave única na biblioteca: a classe, ou o caminho do símbolo. */
  key: string;
  /** Texto sob o símbolo. */
  title: string;
  /** Texto a mais que a busca considera (o identificador da classe). */
  search: string;
  source: InsertSource;
  /** Classe da biblioteca padrão: a miniatura vem do símbolo dela. */
  classId?: string;
  /** Símbolo de biblioteca do usuário: a página embutida e o caminho na árvore. */
  page?: CircuitPage;
  path?: number[];
}

export interface LibraryFolder {
  name: string;
  /** Caminho completo, para chave estável na árvore. */
  path: string;
  folders: LibraryFolder[];
  items: LibraryItem[];
  /** Caminho na árvore da biblioteca do usuário (vazio na raiz). */
  treePath?: number[];
}

const classItem = (c: ClassItem): LibraryItem => ({ key: c.classId, title: c.title, search: c.classId, source: { classId: c.classId }, classId: c.classId });

/** Monta a árvore de pastas da biblioteca padrão, na ordem das regras e dos títulos. */
export function buildTree(classes: readonly ClassItem[]): LibraryFolder {
  const items = classes.map(classItem);
  const root: LibraryFolder = { name: '', path: '', folders: [], items: [] };
  // Ordem de cada pasta (e de cada pasta intermediária): a da primeira regra que a usa.
  const order = new Map<string, number>();
  FOLDERS.forEach(([, path], i) => {
    for (let k = 1; k <= path.length; k++) {
      const p = path.slice(0, k).join('/');
      if (!order.has(p)) order.set(p, i);
    }
  });
  for (const item of items) {
    let node = root;
    for (const name of folderOf(item.classId as string)) {
      const path = node.path ? `${node.path}/${name}` : name;
      let next = node.folders.find((f) => f.name === name);
      if (!next) {
        next = { name, path, folders: [], items: [] };
        node.folders.push(next);
      }
      node = next;
    }
    node.items.push(item);
  }
  const sort = (f: LibraryFolder) => {
    f.folders.sort((a, b) => (order.get(a.path) ?? 999) - (order.get(b.path) ?? 999) || a.name.localeCompare(b.name, 'pt'));
    f.items.sort((a, b) => a.title.localeCompare(b.title, 'pt'));
    f.folders.forEach(sort);
  };
  sort(root);
  return root;
}

/** Biblioteca padrão: as classes que o núcleo tem, o diagrama de estados (9.3) e as de documentação (D143), que não são do Anexo A. */
export function standardTree(available: ReadonlySet<string>): LibraryFolder {
  const seen = new Set<string>();
  const items: ClassItem[] = [];
  for (const e of allEntries()) {
    if (!available.has(e.id) || seen.has(e.id)) continue;
    seen.add(e.id);
    items.push({ classId: e.id, title: e.title });
  }
  items.push({ classId: DIAGRAM_CLASS, title: 'Diagrama de estados' });
  for (const c of DOC_CLASSES) items.push({ classId: c.id, title: c.title });
  return buildTree(items);
}

/** Árvore de uma biblioteca do usuário, na ordem do arquivo; `id` torna as chaves únicas entre as abas. */
export function userTree(id: string, folder: TreeFolder, treePath: number[] = []): LibraryFolder {
  const out: LibraryFolder = { name: folder.name, path: `${id}:${treePath.join('/')}`, folders: [], items: [], treePath };
  folder.items.forEach((item, i) => {
    const path = [...treePath, i];
    if (item.kind === 'folder') out.folders.push(userTree(id, item, path));
    else out.items.push({ key: `${id}:${path.join('/')}`, title: itemTitle(item), search: '', source: sourceOfPage(item.page), page: item.page, path });
  });
  return out;
}

/** Só os ramos com itens que passam no filtro (busca, 4.3). */
export function filterTree(folder: LibraryFolder, keep: (i: LibraryItem) => boolean): LibraryFolder | undefined {
  const folders = folder.folders.map((f) => filterTree(f, keep)).filter((f): f is LibraryFolder => f !== undefined);
  const items = folder.items.filter(keep);
  return folders.length || items.length ? { ...folder, folders, items } : undefined;
}

/** Caminhos de todas as pastas (expandir tudo). */
export function allPaths(folder: LibraryFolder, out: string[] = []): string[] {
  for (const f of folder.folders) {
    out.push(f.path);
    allPaths(f, out);
  }
  return out;
}

/** Todos os itens da subárvore, em ordem alfabética (mostrar todos os símbolos). */
export function allItems(folder: LibraryFolder): LibraryItem[] {
  const out: LibraryItem[] = [];
  const visit = (f: LibraryFolder) => {
    out.push(...f.items);
    f.folders.forEach(visit);
  };
  visit(folder);
  return out.sort((a, b) => a.title.localeCompare(b.title, 'pt', { numeric: true }));
}
