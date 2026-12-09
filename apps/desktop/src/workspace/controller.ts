/**
 * Área de trabalho (4.1): janelas laterais (biblioteca, projeto, visão
 * geral) e uma janela por página aberta, sobre o dockview. A interface
 * chama o controlador; o controlador mantém o dockview em dia.
 */
import { pageDescription } from '@sf/document';
import type { DockviewApi } from 'dockview-react';
import { Store } from '../app/store.ts';
import type { DocumentsController, OpenPage } from '../documents/documents.ts';

export type SidePanel = 'library' | 'project' | 'overview';

const SIDE: Record<SidePanel, { title: string; direction: 'left' | 'right' }> = {
  library: { title: 'Biblioteca', direction: 'left' },
  project: { title: 'Projeto', direction: 'right' },
  overview: { title: 'Visão geral', direction: 'right' },
};

/** Organizar as janelas de página (4.1): num grupo só, em abas (sobrepostas), em colunas ou em linhas. */
export type Arrangement = 'stack' | 'columns' | 'rows';

/** Largura inicial das janelas laterais, em pixels. */
const SIDE_WIDTH = 300;

/** Onde fica uma janela lateral (4.5): lado, largura e, se flutua, a caixa. Lembrado entre as sessões. */
export interface SidePlace {
  side: 'left' | 'right';
  width: number;
  float?: { x: number; y: number; width: number; height: number };
}

const PLACES_KEY = 'sfd.workspace.v1';

interface SavedPlaces {
  places: Record<SidePanel, SidePlace>;
  autoHide: Record<SidePanel, boolean>;
}

function loadPlaces(): SavedPlaces {
  const base: SavedPlaces = {
    places: { library: { side: 'left', width: SIDE_WIDTH }, project: { side: 'right', width: SIDE_WIDTH }, overview: { side: 'right', width: SIDE_WIDTH } },
    autoHide: { library: false, project: false, overview: false },
  };
  try {
    const raw = typeof localStorage === 'undefined' ? undefined : localStorage.getItem(PLACES_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<SavedPlaces>) : undefined;
    for (const id of Object.keys(SIDE) as SidePanel[]) {
      const p = v?.places?.[id];
      if (p && (p.side === 'left' || p.side === 'right') && Number.isFinite(p.width)) {
        const f = p.float;
        base.places[id] = { side: p.side, width: Math.max(160, Math.min(900, p.width)), ...(f && [f.x, f.y, f.width, f.height].every(Number.isFinite) ? { float: f } : {}) };
      }
      if (typeof v?.autoHide?.[id] === 'boolean') base.autoHide[id] = v.autoHide[id];
    }
  } catch {
    // Estragado: o padrão.
  }
  return base;
}
/** Componente do dockview das janelas de página. */
export const PAGE_PANEL = 'page';

export class WorkspaceController {
  readonly #documents: DocumentsController;
  #api?: DockviewApi;
  /** Janelas laterais visíveis: a biblioteca à esquerda por padrão (4.1). */
  readonly visible = new Store<Record<SidePanel, boolean>>({ library: true, project: false, overview: false });
  /** Muda quando o título de alguma janela muda (a lista de janelas). */
  readonly titles = new Store(0);
  readonly #saved = loadPlaces();
  /** Janelas laterais em ocultação automática (4.5): uma aba vertical na borda no lugar da janela. */
  readonly autoHide = new Store<Record<SidePanel, boolean>>(this.#saved.autoHide);
  /** Lado, largura e caixa flutuante de cada janela lateral. */
  readonly places = new Store<Record<SidePanel, SidePlace>>(this.#saved.places);
  /** Janelas que o programa fecha sem escondê-las (ocultar automaticamente, encaixar de novo). */
  readonly #closing = new Set<string>();

  constructor(documents: DocumentsController) {
    this.#documents = documents;
    documents.onOpen((page) => this.#openPage(page));
    // Página já aberta ativada por comando (árvore do projeto, saltar para o alvo): a aba vem à frente.
    documents.active.subscribe(() => {
      const id = documents.activeId;
      const panel = id === undefined ? undefined : this.#api?.getPanel(id);
      if (panel && this.#api?.activePanel !== panel) panel.api.setActive();
    });
  }

  attach(api: DockviewApi): void {
    this.#api = api;
    api.onDidRemovePanel((p) => {
      if (this.#closing.delete(p.id)) return;
      if (p.id in SIDE) this.visible.update({ [p.id]: false });
      else this.#documents.close(p.id);
    });
    api.onDidActivePanelChange(({ panel }) => {
      if (panel && !(panel.id in SIDE)) this.#documents.activate(panel.id);
    });
    api.onDidLayoutChange(() => this.#remember());
    this.#sync();
    for (const page of this.#documents.all()) this.#openPage(page);
  }

  /** Lado, largura e caixa das janelas laterais encaixadas ou flutuantes, gravados (4.5). */
  #remember(): void {
    const api = this.#api;
    if (!api) return;
    let floats: { views: string[]; box: Record<string, number> }[] = [];
    try {
      floats = (api.toJSON().floatingGroups ?? []).map((g) => ({ views: g.data?.views ?? [], box: g.position as unknown as Record<string, number> }));
    } catch {
      floats = [];
    }
    const next = { ...this.places.state };
    let changed = false;
    for (const id of Object.keys(SIDE) as SidePanel[]) {
      const panel = api.getPanel(id);
      if (!panel) continue;
      const f = floats.find((g) => g.views.includes(id));
      const rect = panel.group.element.getBoundingClientRect();
      const width = Math.round(panel.group.api.width);
      const place: SidePlace = f
        ? { side: next[id].side, width: next[id].width, float: { x: f.box.left ?? 40, y: f.box.top ?? 40, width: f.box.width ?? width, height: f.box.height ?? 400 } }
        : { side: rect.left + rect.width / 2 < window.innerWidth / 2 ? 'left' : 'right', width: width > 40 ? Math.min(width, Math.round(window.innerWidth * 0.4)) : next[id].width };
      if (JSON.stringify(place) !== JSON.stringify(next[id])) {
        next[id] = place;
        changed = true;
      }
    }
    if (changed) {
      this.places.set(next);
      this.#persist();
    }
  }

  #persist(): void {
    try {
      localStorage.setItem(PLACES_KEY, JSON.stringify({ places: this.places.state, autoHide: this.autoHide.state }));
    } catch {
      // Sem armazenamento: vale até fechar.
    }
  }

  /** Ocultação automática (4.5): liga recolhe a janela numa aba vertical; desliga a fixa de novo. */
  setAutoHide(panel: SidePanel, on: boolean): void {
    if (this.autoHide.state[panel] === on) return;
    this.#remember();
    this.autoHide.update({ [panel]: on });
    this.#persist();
    const open = this.#api?.getPanel(panel);
    if (on && open) {
      this.#closing.add(panel);
      open.api.close();
    }
    if (!on) this.#sync();
  }

  /** Desencaixa a janela lateral numa janela flutuante (também pelo arrasto da aba com Shift). */
  float(panel: SidePanel): void {
    const api = this.#api;
    const open = api?.getPanel(panel);
    if (!api || !open) return;
    const w = this.places.state[panel].width;
    api.addFloatingGroup(open, { x: 60, y: 40, width: w, height: Math.max(300, Math.round(window.innerHeight * 0.6)) });
  }

  /** Encaixa de novo no lado lembrado. */
  dock(panel: SidePanel): void {
    const place = this.places.state[panel];
    this.places.update({ [panel]: { side: place.side, width: place.width } });
    this.#persist();
    const open = this.#api?.getPanel(panel);
    if (open) {
      this.#closing.add(panel);
      open.api.close();
    }
    this.#sync();
  }

  isFloating(panel: SidePanel): boolean {
    const open = this.#api?.getPanel(panel);
    return open?.group.api.location.type === 'floating';
  }

  toggle(panel: SidePanel): void {
    this.visible.update({ [panel]: !this.visible.state[panel] });
    this.#sync();
  }

  /** A janela do projeto fica encaixada à direita quando há projeto aberto (4.1). */
  showProject(on: boolean): void {
    if (this.visible.state.project === on) return;
    this.visible.update({ project: on });
    this.#sync();
  }

  /** Mostra a janela da biblioteca (biblioteca nova ou aberta, 4.3). */
  showLibrary(on: boolean): void {
    if (this.visible.state.library === on) return;
    this.visible.update({ library: on });
    this.#sync();
  }

  /** Título da janela de documento, com o número dela quando a página tem mais de uma. */
  titleOf(page: OpenPage): string {
    return titleOf(page, this.#documents.windowsOf(page.editor).length > 1);
  }

  /** Traz a janela à frente (lista de janelas). */
  focusWindow(id: string): void {
    const panel = this.#api?.getPanel(id);
    if (panel) panel.api.setActive();
    else this.#documents.activate(id);
  }

  /**
   * Organizar (4.1). A área de trabalho encaixa as janelas em vez de
   * sobrepô-las: "sobrepostas" junta as janelas de página num grupo, em
   * abas; "vertical" põe cada uma numa coluna e "horizontal", numa linha,
   * todas do mesmo tamanho. As janelas laterais ficam onde estão.
   */
  arrange(mode: Arrangement): void {
    const api = this.#api;
    if (!api) return;
    const pages = api.panels.filter((p) => !(p.id in SIDE));
    const first = pages[0];
    if (!first) return;
    const active = api.activePanel;
    let prev = first;
    for (const p of pages.slice(1)) {
      if (mode === 'stack') {
        if (p.group !== first.group) p.api.moveTo({ group: first.group, position: 'center', skipSetActive: true });
      } else p.api.moveTo({ group: prev.group, position: mode === 'columns' ? 'right' : 'bottom', skipSetActive: true });
      prev = p;
    }
    if (mode !== 'stack') {
      const groups = [...new Set(pages.map((p) => p.group))];
      const total = groups.reduce((s, g) => s + (mode === 'columns' ? g.api.width : g.api.height), 0);
      for (const g of groups) g.api.setSize(mode === 'columns' ? { width: total / groups.length } : { height: total / groups.length });
    }
    active?.api.setActive();
  }

  /** Fecha a janela de documento (sem perguntar: quem chama já perguntou). */
  closeWindow(id: string): void {
    const panel = this.#api?.getPanel(id);
    if (panel) panel.api.close();
    else this.#documents.close(id);
  }

  #openPage(page: OpenPage): void {
    const api = this.#api;
    if (!api || api.getPanel(page.id)) return;
    const sibling = api.panels.find((p) => !(p.id in SIDE));
    const side = api.getPanel('library') ?? api.getPanel('project');
    // Nova janela da mesma página (4.1): ao lado da janela de origem, para as duas ficarem à vista.
    const source = page.copy ? this.#sourceOf(page) : undefined;
    const position = source
      ? { referencePanel: source, direction: 'right' as const }
      : sibling
        ? { referencePanel: sibling.id }
        : side
        ? { referencePanel: side.id, direction: side.id === 'library' ? ('right' as const) : ('left' as const) }
        : undefined;
    api.addPanel({ id: page.id, component: PAGE_PANEL, title: titleOf(page), params: { id: page.id }, ...(position ? { position } : {}) });
    for (const id of Object.keys(SIDE)) api.getPanel(id)?.api.setSize({ width: SIDE_WIDTH });
    // A descrição da página (5.12, 6.1) é o título da janela.
    let title = titleOf(page);
    // Com mais de uma janela da página, o título leva o número da janela (":2").
    const retitle = () => {
      const now = titleOf(page, this.#documents.windowsOf(page.editor).length > 1);
      if (now === title) return;
      title = now;
      api.getPanel(page.id)?.api.setTitle(now);
      this.titles.set((k) => k + 1);
    };
    const off = page.editor.subscribe(retitle);
    const offWindows = this.#documents.windows.subscribe(retitle);
    const stop = this.#documents.onClose((closed) => {
      if (closed !== page) return;
      off();
      offWindows();
      stop();
    });
  }

  /** Janela de origem de uma nova janela da página: a ativa, se é da mesma página, senão a primeira. */
  #sourceOf(page: OpenPage): string | undefined {
    const active = this.#documents.activeId;
    if (active !== undefined && active !== page.id && this.#documents.get(active)?.editor === page.editor && this.#api?.getPanel(active)) return active;
    return this.#documents.windowsOf(page.editor).find((p) => p !== page && this.#api?.getPanel(p.id))?.id;
  }

  #sync(): void {
    const api = this.#api;
    if (!api) return;
    for (const id of Object.keys(SIDE) as SidePanel[]) {
      const panel = api.getPanel(id);
      const hidden = this.autoHide.state[id];
      if (this.visible.state[id] && !hidden && !panel) {
        const place = this.places.state[id];
        if (place.float) {
          api.addPanel({ id, component: id, title: SIDE[id].title, floating: { x: place.float.x, y: place.float.y, width: place.float.width, height: place.float.height } });
          continue;
        }
        // No lado lembrado; projeto e visão geral, um sobre o outro quando estão do mesmo lado.
        const project = id === 'overview' && this.places.state.project.side === place.side ? api.getPanel('project') : undefined;
        const overview = id === 'project' && this.places.state.overview.side === place.side ? api.getPanel('overview') : undefined;
        const sameSide = project ?? overview;
        const position = sameSide && sameSide.group.api.location.type === 'grid' ? { referencePanel: sameSide.id, direction: project ? ('below' as const) : ('above' as const) } : { direction: place.side };
        api.addPanel({ id, component: id, title: SIDE[id].title, position, initialWidth: place.width });
      } else if ((!this.visible.state[id] || hidden) && panel) {
        if (hidden) this.#closing.add(id);
        panel.api.close();
      }
    }
  }
}

/** Título da janela de documento: a descrição da página ou o nome provisório; `numbered`, com o número da janela. */
function titleOf(page: OpenPage, numbered = false): string {
  const base = pageDescription(page.editor.state.page.properties) || page.title;
  return numbered ? `${base}:${page.copy ?? 1}` : base;
}
