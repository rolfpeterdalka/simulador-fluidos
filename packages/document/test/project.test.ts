import { describe, expect, it } from 'vitest';
import {
  assignFileNames,
  createPage,
  createProject,
  findGroup,
  grafcetProperties,
  groupValues,
  insertItem,
  itemAt,
  loadTree,
  moveItem,
  moveStep,
  pageCount,
  pageNumber,
  pathOf,
  propertyGroup,
  renumberPages,
  resolveProperties,
  saveTree,
  setInheritableGroup,
  setPageInfo,
  simulationProperties,
  environmentProperties,
  treeFolder,
  treePage,
  type TreeFolder,
  type TreePage,
} from '../src/index.ts';

function page(description: string): TreePage {
  const p = createPage();
  setPageInfo(p.properties, { description });
  return treePage(p);
}

/** Projeto: [P1, Pasta A [P2, P3], P4]. */
function sample(): TreeFolder {
  const root = createProject('Teste').root;
  const a = treeFolder('Pasta A');
  a.items.push(page('Dois'), page('Três'));
  root.items.push(a, page('Quatro'));
  return root;
}

const names = (f: TreeFolder): string[] => f.items.map((i) => (i.kind === 'page' ? (i.page.properties.attrs.find(([k]) => k === 'name')?.[1] ?? '') : `[${i.name}]`));

describe('árvore do projeto (4.4)', () => {
  it('cria, acha e conta', () => {
    const root = sample();
    expect(pageCount(root)).toBe(4);
    const tres = itemAt(root, [1, 1]);
    expect(tres?.kind).toBe('page');
    expect(pathOf(root, tres as TreePage)).toEqual([1, 1]);
    expect(itemAt(root, [5])).toBeUndefined();
  });

  it('move arrastando e recusa pasta dentro dela mesma', () => {
    const root = sample();
    // "Quatro" para antes de "Dois", dentro da pasta.
    expect(moveItem(root, [2], [1], 0)).toEqual([1, 0]);
    expect(names(itemAt(root, [1]) as TreeFolder)).toEqual(['Quatro', 'Dois', 'Três']);
    // A pasta não entra em si mesma.
    expect(moveItem(root, [1], [1], 0)).toBeUndefined();
    // Na mesma pasta, para depois do vizinho.
    expect(moveItem(root, [0], [], 2)).toEqual([1]);
    expect(names(root)).toEqual(['[Pasta A]', 'Página 1']);
  });

  it('Ctrl + setas: sobe, desce, sai e entra na pasta', () => {
    const root = sample();
    expect(moveStep(root, [2], 'up')).toEqual([1]);
    expect(names(root)).toEqual(['Página 1', 'Quatro', '[Pasta A]']);
    expect(moveStep(root, [1], 'down')).toEqual([2]);
    // Entra no fim da pasta logo acima.
    expect(moveStep(root, [2], 'in')).toEqual([1, 2]);
    expect(names(itemAt(root, [1]) as TreeFolder)).toEqual(['Dois', 'Três', 'Quatro']);
    // Sai da pasta e fica logo depois dela.
    expect(moveStep(root, [1, 0], 'out')).toEqual([2]);
    expect(names(root)).toEqual(['Página 1', '[Pasta A]', 'Dois']);
    expect(moveStep(root, [0], 'up')).toBeUndefined();
    expect(moveStep(root, [0], 'in')).toBeUndefined();
  });

  it('renumera com prefixo, sufixo e zeros, com ou sem as subpastas', () => {
    const root = sample();
    const all = renumberPages(root, { prefix: 'P', start: 9, suffix: '-a', digits: 2, onlyThisNode: false });
    expect(all.map((r) => r.number)).toEqual(['P09-a', 'P10-a', 'P11-a', 'P12-a']);
    const own = renumberPages(root, { prefix: '', start: 1, suffix: '', digits: 1, onlyThisNode: true });
    expect(own.map((r) => r.number)).toEqual(['1', '2']);
    expect(own[1]?.page).toBe(itemAt(root, [2]));
  });

  it('dá nomes de arquivo únicos e grava e relê a árvore', () => {
    const tree = createProject('Teste');
    tree.root.items.push(page('Comando elétrico'), page('Comando elétrico'));
    const first = tree.root.items[0] as TreePage;
    first.name = 'existente.sfdc';
    insertItem(tree.root, [], treeFolder('Listas'));
    assignFileNames(tree.root);
    expect(tree.root.items.map((i) => i.name)).toEqual(['existente.sfdc', '2_Comando_eletrico.sfdc', '3_Comando_eletrico.sfdc', 'Listas']);
    const back = loadTree(saveTree(tree)).tree;
    expect(back.root.name).toBe('Teste');
    expect(pageCount(back.root)).toBe(3);
    expect(findGroup({ attrs: [], groups: back.root.properties }, 'designation-format-strings')).toBeDefined();
  });
});

describe('herança das propriedades (6.1, 19.2)', () => {
  const global = (name: string) => (name === 'simulation-properties' ? propertyGroup(name, { ...groupValues(name, undefined), 'slow-motion-factor': { value: '4' } }) : undefined);

  it('página que herda pega a pasta mais próxima com valores próprios, senão as opções globais', () => {
    const p = createPage();
    expect(simulationProperties(resolveProperties(p.properties, [], global)).slowMotionFactor).toBe(4);
    const folder: ReturnType<typeof propertyGroup>[] = [];
    setInheritableGroup(folder, 'simulation-properties', { ...groupValues('simulation-properties', undefined), 'slow-motion-factor': { value: '2' } });
    const project: ReturnType<typeof propertyGroup>[] = [];
    setInheritableGroup(project, 'simulation-properties', undefined);
    expect(simulationProperties(resolveProperties(p.properties, [folder, project], global)).slowMotionFactor).toBe(2);
    expect(simulationProperties(resolveProperties(p.properties, [project], global)).slowMotionFactor).toBe(4);
  });

  it('página com valores próprios não herda; o grupo guarda os valores ao voltar a herdar', () => {
    const p = createPage();
    setInheritableGroup(p.properties.groups, 'grafcet-properties', { ...groupValues('grafcet-properties', undefined), 'grafcet-mode': { value: '2' } });
    const resolved = resolveProperties(p.properties, [], (n) => (n === 'grafcet-properties' ? propertyGroup(n, { 'grafcet-mode': { value: '0' } }) : undefined));
    expect(grafcetProperties(resolved).mode).toBe(2);
    setInheritableGroup(p.properties.groups, 'grafcet-properties', undefined);
    expect(grafcetProperties(p.properties)).toMatchObject({ inherit: true, mode: 2 });
  });

  it('grupos físicos sem `inherit` (arquivos da referência) são próprios; os novos herdam', () => {
    const p = createPage();
    const env = findGroup(p.properties, 'physical-env-properties');
    expect(env?.attrs).toContainEqual(['inherit', 'true']);
    const hot = propertyGroup('physical-env-properties', { env_temp: { value: '40', unit: '°C' }, atmos_press: { value: '1000', unit: 'hPa' } });
    const env40 = (n: string) => (n === 'physical-env-properties' ? hot : undefined);
    expect(environmentProperties(resolveProperties(p.properties, [], env40)).temperature).toBeCloseTo(313.15);
    // Sem o atributo: valores da página, mesmo com opções globais.
    const own = createPage();
    const g = findGroup(own.properties, 'physical-env-properties');
    if (g) g.attrs = g.attrs.filter(([k]) => k !== 'inherit');
    expect(environmentProperties(resolveProperties(own.properties, [], env40)).temperature).toBeCloseTo(293.15);
  });

  it('o número da página continua o da página', () => {
    const p = createPage('7');
    expect(pageNumber(resolveProperties(p.properties, [], global))).toBe('7');
  });
});
